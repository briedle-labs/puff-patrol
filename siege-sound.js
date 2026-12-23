const SiegeSound = (() => {
  const muteKey = 'xeno-watch:siege-muted'
  const musicKey = 'xeno-watch:siege-music'
  const sixteenth = 60 / 104 / 4
  const bar = sixteenth * 16
  const lookahead = .35
  const volume = .55

  const A = 45, Bb = 46, C = 48, F = 41, G = 43
  const song = [[A, 'minor'], [F, 'major'], [C, 'major'], [G, 'major']]
  const tension = [[A, 'minor'], [Bb, 'major']]
  const pluckSteps = [[0, 2], [6, 1], [], [10, 2], [4, 0], [12, 1], [8, 2], []]
  const hertz = note => 440 * 2 ** ((note - 69) / 12)
  const triad = ([root, scale]) => [root, root + (scale === 'minor' ? 3 : 4), root + 7]

  // gap is the shortest time between two shots of the same family.
  const guns = {
    tracer: { gap: .1, noise: [2600, 900, .035, .05] },
    precise: { gap: .14, noise: [5200, 700, .1, .055], tone: ['triangle', 760, 120, .12, .035] },
    rail: { gap: .2, noise: [7000, 1400, .16, .04], tone: ['sawtooth', 1300, 90, .24, .03] },
    lob: { gap: .2, noise: [700, 90, .24, .06], tone: ['sine', 130, 42, .24, .042] },
    rocket: { gap: .2, noise: [1500, 160, .32, .046], tone: ['sine', 96, 38, .26, .036] },
    fire: { gap: .24, noise: [420, 1500, .26, .1] },
    spray: { gap: .22, noise: [3400, 1500, .14, .035], tone: ['sine', 240, 420, .1, .02] },
    acid: { gap: .2, noise: [1100, 300, .13, .04], tone: ['sine', 190, 520, .13, .032] },
    frost: { gap: .2, noise: [6500, 9000, .08, .022], tone: ['triangle', 2100, 1500, .15, .018] },
    bolt: { gap: .18, noise: [3800, 5200, .1, .045], tone: ['square', 170, 70, .1, .014] }
  }
  const anyShot = .04

  function mood(run, strike) {
    const { game: { phase, enemies, charge }, paused } = run
    const boss = enemies.find(enemy => enemy.phases !== undefined)
    return {
      phase, paused, boss: !!boss, barrier: enemies.some(enemy => enemy.barrier > 0),
      ships: enemies.length, charged: phase === 'running' && !!strike && charge >= strike.charge
    }
  }

  function layers({ phase, boss, ships, charged }) {
    const fighting = phase === 'running'
    return {
      pad: true, pluck: phase === 'ready', bass: fighting && !boss, pulse: fighting && boss,
      light: fighting && ships >= 4, full: fighting && ships >= 12, arp: fighting && charged
    }
  }

  const cutoff = ({ paused, barrier }) => paused ? 420 : barrier ? 620 : 9000

  function open(storage, makeAudio = () => new (window.AudioContext || window.webkitAudioContext)()) {
    const recall = key => { try { return storage.getItem(key) } catch { return null } }
    const keep = (key, value) => { try { storage.setItem(key, value) } catch {} }
    let muted = recall(muteKey) === '1'
    let music = recall(musicKey) !== '0'
    let audio = null
    let effects, score, noise, band
    let lastShot = -1
    let stirred = -Infinity
    const lastOf = {}

    function build() {
      audio = makeAudio()
      const press = audio.createDynamicsCompressor()
      press.threshold.value = -16
      press.ratio.value = 5
      press.attack.value = .004
      press.release.value = .16
      press.connect(audio.destination)
      effects = audio.createGain()
      effects.connect(press)
      score = audio.createGain()
      score.gain.value = music ? volume : 0
      score.connect(press)
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      band = null
    }

    // iOS leaves a context "interrupted" after a call or a locked screen, so resume from anything but running.
    function wake() {
      if (muted) return
      if (!audio) {
        try { build() } catch { return }
      }
      if (audio.state === 'running' || globalThis.document?.hidden) return
      stirred = performance.now()
      audio.resume()?.catch?.(() => {})
    }

    // Resuming takes a moment. The tap that wakes the sound still gets its own, but nothing piles up while suspended.
    const awake = () => !!audio && !muted && (audio.state === 'running' || performance.now() - stirred < 200)

    function fade(level, at, gain, seconds) {
      level.setValueAtTime(gain, at)
      level.exponentialRampToValueAtTime(.0008, at + seconds)
    }

    function sweep(kind, from, to, seconds, gain, delay = 0) {
      if (!awake()) return
      const at = audio.currentTime + delay
      const wave = audio.createOscillator(), level = audio.createGain()
      wave.type = kind
      wave.frequency.setValueAtTime(from, at)
      wave.frequency.exponentialRampToValueAtTime(to, at + seconds)
      fade(level.gain, at, gain, seconds)
      wave.connect(level).connect(effects)
      wave.start(at)
      wave.stop(at + seconds)
    }

    function hiss(from, to, seconds, gain, delay = 0, swell = false) {
      if (!awake()) return
      const at = audio.currentTime + delay
      const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), level = audio.createGain()
      source.buffer = noise
      source.loop = true
      filter.type = 'bandpass'
      filter.Q.value = .8
      filter.frequency.setValueAtTime(from, at)
      filter.frequency.exponentialRampToValueAtTime(to, at + seconds)
      if (swell) {
        level.gain.setValueAtTime(.001, at)
        level.gain.exponentialRampToValueAtTime(gain, at + seconds * .8)
        level.gain.linearRampToValueAtTime(0, at + seconds)
      } else fade(level.gain, at, gain, seconds)
      source.connect(filter).connect(level).connect(effects)
      source.start(at, Math.random() * .8)
      source.stop(at + seconds)
    }

    const tone = (hz, seconds = .1, bend = 1.5, delay = 0) => sweep('triangle', hz, hz * bend, seconds, .09, delay)
    const chime = (...notes) => notes.forEach((hz, i) => tone(hz, .22, 1.04, i * .085))

    function shot(family) {
      if (!awake()) return false
      const now = audio.currentTime
      const { gap, noise: burst, tone: note } = guns[family]
      if (now - lastShot < anyShot || now - (lastOf[family] ?? -1) < gap) return false
      lastShot = lastOf[family] = now
      hiss(...burst)
      if (note) sweep(...note)
      return true
    }

    const cues = {
      kill(step) {
        if (!awake() || audio.currentTime - (lastOf.kill ?? -1) < .045) return
        lastOf.kill = audio.currentTime
        tone([392, 440, 523, 587, 659, 784][step % 6], .1, 1.25)
      },
      horn() {
        for (const [hz, gain] of [[55, .1], [82.5, .06], [110.6, .045]]) sweep('sawtooth', hz, hz * .94, 1.3, gain)
        hiss(160, 70, 1.1, .1)
      },
      whoosh: () => hiss(300, 3400, .5, .16, 0, true),
      blast(size = 1) {
        hiss(900, 60, .4 + .4 * size, .24 * size)
        sweep('sine', 150, 34, .35 + .3 * size, .2 * size)
      },
      bossDown() {
        for (const [i, delay] of [0, .16, .34, .5].entries()) {
          hiss(1200 - i * 180, 80, .3, .12, delay)
          sweep('sine', 180 - i * 20, 45, .3, .1, delay)
        }
        hiss(700, 50, .9, .24, .72)
        sweep('sine', 120, 30, .8, .2, .72)
      },
      aiming: () => [0, .14, .28].forEach(delay => sweep('square', 940, 900, .07, .022, delay)),
      pin() {
        sweep('sawtooth', 320, 70, .3, .07)
        hiss(1800, 300, .2, .06)
      },
      free: () => chime(587, 880),
      nuke() {
        hiss(5000, 50, .5, .3)
        hiss(260, 40, 2.6, .32, .1)
        sweep('sine', 110, 24, 2.2, .3)
        sweep('triangle', 62, 30, 1.6, .16, .25)
      },
      rift() {
        sweep('sine', 180, 620, .22, .05)
        hiss(2600, 700, .22, .04)
      }
    }

    // One conductor schedules whole sixteenths ahead of the clock, so game speed and slow frames never bend the tempo.
    function assemble() {
      const filter = audio.createBiquadFilter(), body = audio.createGain(), bend = audio.createConstantSource()
      filter.type = 'lowpass'
      filter.frequency.value = 9000
      filter.Q.value = .7
      bend.offset.value = 0
      bend.start()
      filter.connect(body).connect(score)
      const parts = {}
      for (const name of Object.keys(layers({}))) {
        parts[name] = { on: false, gain: audio.createGain() }
        parts[name].gain.gain.value = 0
        parts[name].gain.connect(filter)
      }
      band = { filter, body, bend, parts, step: 0, next: audio.currentTime + .08, cutoff: 9000, ended: null, boss: false }
    }

    function voice(part, kind, hz, at, seconds, gain, attack = .008) {
      const wave = audio.createOscillator(), level = audio.createGain(), { bend } = band
      wave.type = kind
      wave.frequency.value = hz
      bend.connect(wave.detune)
      level.gain.setValueAtTime(0, at)
      level.gain.linearRampToValueAtTime(gain, at + attack)
      level.gain.exponentialRampToValueAtTime(.0005, at + seconds)
      wave.connect(level).connect(part.gain)
      wave.onended = () => bend.disconnect(wave.detune)
      wave.start(at)
      wave.stop(at + seconds)
      return wave
    }

    function drum(part, at, from, to, seconds, gain, type) {
      const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), level = audio.createGain()
      source.buffer = noise
      filter.type = type
      filter.frequency.setValueAtTime(from, at)
      filter.frequency.exponentialRampToValueAtTime(to, at + seconds)
      fade(level.gain, at, gain, seconds)
      source.connect(filter).connect(level).connect(part.gain)
      source.start(at, Math.random() * .8, seconds)
    }

    function kick(part, at, gain) {
      voice(part, 'sine', 92, at, .2, gain, .003).frequency.exponentialRampToValueAtTime(40, at + .12)
    }

    function play(step, at) {
      const { parts, boss } = band
      const measure = Math.floor(step / 16), beat = step % 16
      const chord = boss ? tension[measure % 2] : song[measure % 4]
      const notes = triad(chord)
      const heard = name => parts[name].on
      if (beat === 0) {
        for (const note of [notes[0] + 12, notes[1] + 12, notes[2] + 12]) {
          for (const drift of [.998, 1.003]) voice(parts.pad, 'triangle', hertz(note) * drift, at, bar * 1.25, .024, bar * .35)
        }
      }
      if (heard('pluck')) {
        const [when, tone] = pluckSteps[measure % 8]
        if (when === beat) voice(parts.pluck, 'triangle', hertz(notes[tone] + 24), at, .9, .05)
        if (when !== undefined && (when + 3) % 16 === beat) voice(parts.pluck, 'triangle', hertz(notes[(tone + 1) % 3] + 24), at, .7, .026)
      }
      if (heard('bass') && [0, 6, 8, 14].includes(beat)) voice(parts.bass, 'triangle', hertz(notes[beat === 14 ? 2 : 0]), at, .34, .12)
      if (heard('pulse') && beat % 2 === 0) {
        voice(parts.pulse, 'sawtooth', hertz(beat % 8 === 6 ? Bb - 12 : A - 12), at, .2, beat % 8 ? .06 : .085)
        voice(parts.pulse, 'triangle', hertz(beat % 8 === 6 ? Bb : A), at, .2, .07)
      }
      if (heard('light')) {
        if (beat % 8 === 0) kick(parts.light, at, .14)
        if (beat % 4 === 2) drum(parts.light, at, 7000, 8500, .04, .022, 'highpass')
      }
      if (heard('full')) {
        if (beat % 8 === 4) {
          kick(parts.full, at, .1)
          drum(parts.full, at, 1900, 900, .13, .05, 'bandpass')
        }
        if (beat % 2 === 1) drum(parts.full, at, 8000, 9000, .025, .011, 'highpass')
      }
      if (heard('arp')) voice(parts.arp, 'sine', hertz(notes[[0, 1, 2, 1][step % 4]] + (step % 8 < 4 ? 24 : 36)), at, .16, .02)
    }

    function conclude(phase) {
      const { body, bend, parts } = band
      const now = audio.currentTime
      band.ended = phase
      band.filter.frequency.cancelScheduledValues(now)
      band.filter.frequency.setTargetAtTime(9000, now, .08)
      body.gain.setTargetAtTime(1, now, .05)
      for (const [name, part] of Object.entries(parts)) {
        part.gain.gain.cancelScheduledValues(now)
        if (phase === 'won' || name !== 'pad') part.gain.gain.setTargetAtTime(0, now, phase === 'won' ? .12 : .5)
      }
      if (phase === 'won') {
        const finale = { gain: audio.createGain() }
        finale.gain.connect(band.filter)
        for (const [i, note] of [C - 12, C, G + 12, C + 12, C + 16, C + 24].entries()) {
          voice(finale, 'triangle', hertz(note), now + .5 + i * .06, 5, .045, .12)
        }
      } else {
        bend.offset.setValueAtTime(0, now)
        bend.offset.linearRampToValueAtTime(-1500, now + 1.8)
        body.gain.cancelScheduledValues(now)
        body.gain.setValueAtTime(1, now)
        body.gain.linearRampToValueAtTime(0, now + 2)
      }
    }

    function silence() {
      if (!band) return
      const { body, bend } = band
      const now = audio.currentTime
      body.gain.cancelScheduledValues(now)
      body.gain.setTargetAtTime(0, now, .08)
      bend.stop(now + 1)
      const old = body
      setTimeout(() => old.disconnect(), 1200)
      band = null
    }

    function conduct(state) {
      if (!awake() || audio.state !== 'running') return
      if (!music) return silence()
      const finished = state.phase === 'won' || state.phase === 'lost'
      if (band?.ended && !finished) silence()
      if (!band) {
        if (finished) return
        assemble()
      }
      if (finished) {
        if (!band.ended) conclude(state.phase)
        return
      }
      const now = audio.currentTime
      const target = cutoff(state)
      if (target !== band.cutoff) {
        const { frequency } = band.filter
        frequency.cancelScheduledValues(now)
        frequency.setTargetAtTime(target, now, target < band.cutoff ? .12 : .02)
        band.body.gain.setTargetAtTime(state.paused ? .5 : 1, now, .1)
        band.cutoff = target
      }
      if (band.next < now) band.next = now + .02
      while (band.next < now + lookahead) {
        if (band.step % 16 === 0) {
          const wanted = layers(state)
          band.boss = state.phase === 'running' && state.boss
          for (const [name, part] of Object.entries(band.parts)) {
            if (part.on === wanted[name]) continue
            part.on = wanted[name]
            part.gain.gain.setTargetAtTime(part.on ? 1 : 0, band.next, part.on ? .35 : .2)
          }
        }
        play(band.step++, band.next)
        band.next += sixteenth
      }
    }

    function toggle() {
      muted = !muted
      keep(muteKey, muted ? '1' : '0')
      if (muted) audio?.suspend()?.catch?.(() => {})
      else wake()
    }

    function toggleMusic() {
      music = !music
      keep(musicKey, music ? '1' : '0')
      if (!audio) return
      score.gain.setTargetAtTime(music ? volume : 0, audio.currentTime, .05)
      if (!music) silence()
    }

    if (typeof document !== 'undefined') {
      for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
        document.addEventListener(type, wake, { capture: true, passive: true })
      }
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) audio?.suspend()?.catch?.(() => {})
        else if (audio) wake()
      })
    }

    return {
      wake, tone, chime, shot, conduct, toggle, toggleMusic, ...cues,
      get muted() { return muted }, get music() { return music }
    }
  }

  return { open, mood, layers, cutoff, families: Object.keys(guns) }
})()

if (typeof module !== 'undefined') module.exports = SiegeSound
