const test = require('node:test')
const assert = require('node:assert/strict')
const Sound = require('./siege-sound.js')
const Forces = require('./forces.js')
const Siege = require('./siege.js')
const Art = require('./siege-art.js')

function fakeAudio(state = 'running') {
  const starts = []
  const param = () => new Proxy({ value: 0 }, { get: (target, key) => key in target ? target[key] : () => {} })
  const node = kind => {
    const made = { kind, connect: next => next, disconnect() {}, start: at => starts.push({ kind, at }), stop() {} }
    for (const key of ['gain', 'frequency', 'detune', 'offset', 'Q', 'threshold', 'ratio', 'attack', 'release']) made[key] = param()
    return made
  }
  const audio = {
    state, currentTime: 0, sampleRate: 100, destination: {}, starts, resumed: 0, suspended: 0,
    resume() { this.resumed++; this.state = 'running' },
    suspend() { this.suspended++; this.state = 'suspended' },
    createBuffer: (_, length) => ({ getChannelData: () => new Float32Array(length) })
  }
  for (const kind of ['Oscillator', 'Gain', 'BufferSource', 'BiquadFilter', 'DynamicsCompressor', 'ConstantSource']) {
    audio['create' + kind] = () => node(kind)
  }
  return audio
}

function storage(entries = {}) {
  const map = new Map(Object.entries(entries))
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }
}

function player(state, saved = storage()) {
  const audio = fakeAudio(state)
  const sound = Sound.open(saved, () => audio)
  sound.wake()
  return { audio, sound, saved }
}

const quiet = { phase: 'ready', paused: false, boss: false, barrier: false, ships: 0, charged: false }

function listen(sound, audio, state, seconds) {
  const end = audio.currentTime + seconds
  while (audio.currentTime < end) {
    sound.conduct(state)
    audio.currentTime += 1 / 60
  }
}

test('every unit has a weapon sound and a way to break a hull', () => {
  for (const unit of Object.keys(Forces.units)) {
    assert.ok(Sound.families.includes(Art.weapon(unit)), unit)
    assert.ok(['bullet', 'fire', 'cold', 'blast'].includes(Art.ending(unit)), unit)
  }
  assert.equal(Art.ending('minigun'), 'bullet')
  assert.equal(Art.ending('flame'), 'fire')
  assert.equal(Art.ending('cryo'), 'cold')
  assert.equal(Art.ending('mortar'), 'blast')
})

test('a rallied Minigun cannot flood the speaker and families share one overall limit', () => {
  const { audio, sound } = player()
  let heard = 0
  for (let i = 0; i < 60; i++) {
    if (sound.shot('tracer')) heard++
    audio.currentTime += 1 / 60
  }
  assert.ok(heard >= 5 && heard <= 10, String(heard))
  audio.currentTime += 1
  assert.deepEqual(['tracer', 'rocket', 'frost'].map(family => sound.shot(family)), [true, false, false])
})

test('sound resumes from any state that is not running, and only while it is on', () => {
  for (const state of ['suspended', 'interrupted']) assert.equal(player(state).audio.resumed, 1, state)
  assert.equal(player('running').audio.resumed, 0)
  const { audio, sound } = player('suspended', storage({ 'xeno-watch:siege-muted': '1' }))
  assert.equal(audio.resumed, 0)
  sound.toggle()
  assert.equal(audio.resumed, 1)
})

test('sound off silences effects and music, and both switches are remembered apart', () => {
  const { audio, sound, saved } = player()
  sound.toggle()
  assert.equal(audio.suspended, 1)
  assert.equal(sound.shot('rail'), false)
  sound.horn()
  listen(sound, audio, quiet, 3)
  assert.equal(audio.starts.length, 0)
  sound.toggleMusic()
  const again = Sound.open(saved, fakeAudio)
  assert.deepEqual([again.muted, again.music], [true, false])
})

test('music off keeps weapon sounds', () => {
  const { audio, sound } = player()
  sound.toggleMusic()
  listen(sound, audio, quiet, 3)
  assert.equal(audio.starts.length, 0)
  assert.equal(sound.shot('lob'), true)
  assert.ok(audio.starts.length > 0)
})

test('music builds with the fight and turns tense for a boss', () => {
  const on = state => Object.entries(Sound.layers({ ...quiet, ...state })).filter(([, active]) => active).map(([name]) => name)
  assert.deepEqual(on({}), ['pad', 'pluck'])
  assert.deepEqual(on({ phase: 'running', ships: 3 }), ['pad', 'bass'])
  assert.deepEqual(on({ phase: 'running', ships: 4 }), ['pad', 'bass', 'light'])
  assert.deepEqual(on({ phase: 'running', ships: 12, charged: true }), ['pad', 'bass', 'light', 'full', 'arp'])
  assert.deepEqual(on({ phase: 'running', ships: 1, boss: true }), ['pad', 'pulse'])
  assert.ok(Sound.cutoff({ paused: true }) < Sound.cutoff({ barrier: true }))
  assert.ok(Sound.cutoff({ barrier: true }) < Sound.cutoff({}))
})

test('the mood reads a real campaign run', () => {
  const run = Siege.create('standard')
  assert.deepEqual(Sound.mood(run, null), quiet)
  Siege.order(run, { kind: 'start' })
  Siege.step(run)
  run.game.charge = 10
  run.game.enemies.push({ type: 'boss', phases: 0, barrier: 90 })
  assert.deepEqual(Sound.mood(run, { charge: 10 }), { phase: 'running', paused: false, boss: true, barrier: true, ships: 2, charged: true })
})

test('the tempo survives slow frames and the band stops after a result', () => {
  const { audio, sound } = player()
  const fight = { ...quiet, phase: 'running', ships: 4 }
  listen(sound, audio, fight, 5)
  audio.currentTime += 5
  audio.starts.length = 0
  listen(sound, audio, fight, 1)
  assert.ok(audio.starts.every(({ at }) => at >= 10), 'nothing piles up in the past')
  listen(sound, audio, { ...quiet, phase: 'won' }, .1)
  audio.starts.length = 0
  listen(sound, audio, { ...quiet, phase: 'won' }, 5)
  assert.equal(audio.starts.length, 0)
  listen(sound, audio, quiet, 3)
  assert.ok(audio.starts.length > 0, 'a new campaign starts the loop again')
})
