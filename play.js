const byId = id => document.getElementById(id)
const field = battlefield(byId('scene'))
const modal = byId('modal')
const types = Object.keys(RULES.towers)
const descriptions = {
  dart: 'Rapid fire', cannon: 'Splash damage', frost: 'Slows ships', storm: 'Chain lightning'
}
const shipNames = {red:'Scout', blue:'Fighter', yellow:'Speeder', green:'Gunship', boss:'Mothership'}
const repo = 'https://github.com/briedle-labs/puff-patrol'
let state = Game.newGame()
let selected = null
let choice = null
let hover = null
let speed = 1
let aiming = false
let audio
let muted = false
let toastTimer

function icon(type) {
  const original = Art[type]
  const copy = original.cloneNode()
  copy.getContext('2d').drawImage(original, 0, 0)
  copy.setAttribute('aria-hidden', 'true')
  return copy
}

function note(frequency, duration = 0.09, pitch = 1.6, delay = 0) {
  if (!audio || muted) return
  const now = audio.currentTime + delay
  const tone = audio.createOscillator()
  const volume = audio.createGain()
  tone.type = 'triangle'
  tone.frequency.setValueAtTime(frequency, now)
  tone.frequency.exponentialRampToValueAtTime(frequency * pitch, now + duration)
  volume.gain.setValueAtTime(0.095, now)
  volume.gain.exponentialRampToValueAtTime(0.001, now + duration)
  tone.connect(volume).connect(audio.destination)
  tone.start(now)
  tone.stop(now + duration)
}
function chime(notes) {
  notes.forEach((hz,i) => note(hz,.22,1.04,i*.085))
}

function enableAudio() {
  if (!muted && window.AudioContext) {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume()
  }
}
document.addEventListener('pointerdown', enableAudio)

function toast(message) {
  clearTimeout(toastTimer)
  byId('toast').textContent = message
  toastTimer = setTimeout(() => byId('toast').textContent = '', 1950)
}

function showFleet() {
  const preview = state.phase === 'ready'
  const incoming = byId('incoming')
  incoming.hidden = !preview
  if (preview && incoming.dataset.wave !== String(state.wave)) {
    const wave = Game.wavePlan(state.wave + 1)
    incoming.dataset.wave = state.wave
    if (wave.some(group => group.type === 'boss')) incoming.replaceChildren(icon('boss'))
    else incoming.replaceChildren(icon(wave[0].type), icon(wave[0].type))
  }
  const fleet = byId('fleet')
  fleet.hidden = selected !== null || choice !== null
  if (fleet.hidden) return
  const remaining = state.enemies.length + state.queue.length
  const key = preview ? 'next-' + state.wave : state.wave + '-' + remaining
  if (fleet.dataset.key === key) return
  fleet.dataset.key = key
  fleet.replaceChildren()
  const counts = new Map()
  const ships = preview ? Game.wavePlan(state.wave + 1) : [...state.enemies, ...state.queue]
  for (const ship of ships) {
    const count = preview ? ship.count : 1
    counts.set(ship.type, (counts.get(ship.type) || 0) + count)
  }
  for (const [type, count] of counts) {
    const group = document.createElement('span')
    group.title = shipNames[type] + ' × ' + count
    group.setAttribute('aria-label', group.title)
    group.append(icon(type), count)
    fleet.append(group)
  }
}

function updateHud() {
  showFleet()
  byId('gold').textContent = state.gold
  byId('lives').textContent = state.lives
  const number = state.wave + (state.phase === 'ready' ? 1 : 0)
  byId('wave').textContent = number + '/' + (number > RULES.waves.length ? '∞' : RULES.waves.length)
  for (const type of types) {
    byId(type).setAttribute('aria-disabled', RULES.towers[type].cost > state.gold)
  }
  if (state.phase === 'running') {
    const total = Game.wavePlan(state.wave).reduce((sum, group) => sum + group.count, 0)
    const left = state.enemies.length + state.queue.length
    byId('start').style.setProperty('--progress', (1 - left / total) * 100 + '%')
    byId('startText').textContent = left + ' left'
  }
  const ready = state.charge >= RULES.strike.charge
  byId('strike').style.setProperty('--power', state.charge / RULES.strike.charge * 100 + '%')
  if (!ready || state.phase !== 'running') {
    byId('charge').textContent = ready ? 'Ready' : state.charge + '/' + RULES.strike.charge
  }
  const swarm = byId('swarm')
  swarm.classList.toggle('bonus', state.phase === 'running' && Game.swarmBonus(state) > 0)
  if (state.phase === 'running') byId('swarmText').textContent = 'Best ×' + state.waveBest
  byId('strike').disabled = !ready || state.phase !== 'running'
  const upgrade = byId('buyLevel')
  if (upgrade) upgrade.disabled = state.gold < Game.stats(state.towers[selected]).upgrade
}

function price(value) {
  const label = document.createElement('span')
  label.className = 'price'
  label.append(icon('coin'), value)
  return label
}

function showTower(tower) {
  const stats = Game.stats(tower)
  const next = stats.upgrade && Game.stats({type: tower.type, level: tower.level + 1})
  byId('shopTitle').textContent = RULES.towers[tower.type].name + ' · Lv ' + tower.level
  const panel = byId('upgrade')
  panel.innerHTML = '<div class="portrait"></div><p></p><p></p>'
  panel.firstChild.append(icon(tower.type))
  const lines = panel.querySelectorAll('p')
  lines[0].textContent = 'Damage ' + stats.damage + (next ? ' → ' + next.damage : '')
  lines[1].textContent = 'Range ' + stats.range + (next ? ' → ' + next.range : '')
  const buy = document.createElement('button')
  buy.className = 'primary'
  if (next) {
    buy.id = 'buyLevel'
    buy.append('Upgrade', price(stats.upgrade))
    buy.onclick = () => {
      if (!Game.upgrade(state, selected)) return
      note(610, 0.16)
      toast('Level ' + tower.level + ' ' + RULES.towers[tower.type].name + '!')
      refresh()
    }
  } else {
    buy.disabled = true
    buy.textContent = 'Max level'
  }
  const sell = document.createElement('button')
  sell.append('Sell', price(stats.sell))
  sell.onclick = () => {
    Game.sell(state, selected)
    note(460, 0.12, 0.6)
    clearSelection()
  }
  panel.append(buy, sell)
}

function swarmGoal() {
  return 'Swarm · ' + RULES.swarm.target + ' in one shot, no leaks for +' + RULES.swarm.bonus + ' credits'
}

function refresh() {
  requestDraw()
  const tower = state.towers[selected]
  byId('shop').hidden = !!tower
  byId('upgrade').hidden = !tower
  byId('cancel').hidden = !tower && !choice && selected === null
  byId('shopTitle').textContent = selected === null ? 'Towers' : 'Build here'
  if (tower) showTower(tower)
  else byId('upgrade').replaceChildren()
  for (const type of types) byId(type).setAttribute('aria-pressed', choice === type)
  state.towers.forEach((t, i) => {
    const name = t ? RULES.towers[t.type].name + ', level ' + t.level : 'Empty'
    byId('pad' + i).setAttribute('aria-label', name + ' site ' + (i + 1))
  })
  const ready = state.phase === 'ready'
  byId('start').disabled = !ready
  byId('swarm').disabled = !ready
  if (ready) byId('swarmText').textContent = 'Swarm'
  byId('swarm').title = ready ? swarmGoal() + ' (S)' : 'Most ships destroyed by one shot this wave'
  byId('startText').textContent = ready ? 'Start wave' : 'In progress'
  let hint = 'Drag a tower to a +, or tap both to build.'
  if (tower) hint = descriptions[tower.type] + ' · Tap the tower again to close.'
  else if (choice) hint = descriptions[choice] + ' · Pick a + to place your ' + RULES.towers[choice].name + '.'
  else if (selected !== null) hint = 'Choose a tower for the highlighted spot.'
  else if (!ready) hint = state.swarm ? swarmGoal() : 'Fire an orbital strike when ships bunch up at a bend.'
  else if (state.wave) {
    const bonus = Game.swarmBonus(state)
    hint = 'Best shot ×' + state.waveBest + ' · ' +
      (state.lives === state.entryLives ? 'Perfect shields' : (state.entryLives - state.lives) + ' shields lost')
    if (bonus) hint += ' · Swarm bonus +' + bonus
  } else if (state.towers.some(Boolean)) hint = swarmGoal()
  byId('hint').textContent = hint
  updateHud()
}

function clearSelection() {
  selected = choice = null
  refresh()
}
function build(pad, type) {
  if (!Game.build(state, pad, type)) return
  note(300, 0.15, 2.5)
  field.animate([{kind:'build',x:RULES.pads[pad][0],y:RULES.pads[pad][1]}], state)
  clearSelection()
}
function choose(type) {
  const cost = RULES.towers[type].cost
  if (cost > state.gold) {
    if (choice) clearSelection()
    toast('Need ' + (cost - state.gold) + ' more credits')
    return
  }
  if (selected !== null && !state.towers[selected]) return build(selected, type)
  selected = null
  choice = choice === type ? null : type
  note(450)
  refresh()
}
function selectPad(index) {
  if (choice && !state.towers[index]) return build(index, choice)
  choice = null
  selected = selected === index ? null : index
  note(390)
  refresh()
}

let drag = null
function stopDrag() {
  if (!drag) return
  drag.ghost.remove()
  drag = null
  hover = null
  requestDraw()
}

function enablePlacement(card, type) {
  let press, moved
  card.onclick = e => {
    if (!e.detail || !moved) choose(type)
  }
  card.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return
    moved = false
    if (RULES.towers[type].cost > state.gold) return
    press = e
    card.setPointerCapture(e.pointerId)
  }
  card.onpointermove = e => {
    if (press?.pointerId !== e.pointerId) return
    if (!moved) {
      if (Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) < 7) return
      moved = true
      const ghost = icon(type)
      ghost.id = 'ghost'
      document.body.append(ghost)
      drag = { type, ghost, pad: null }
    }
    if (!drag) return
    const rect = byId('board').getBoundingClientRect()
    const scale = rect.width / 900
    const x = e.clientX - rect.left, y = e.clientY - rect.top
    const pad = RULES.pads.findIndex(([px, py], i) => !state.towers[i] &&
      Math.hypot(px*scale - x, py*scale - y) <= Math.max(23, 47*scale))
    drag.pad = pad < 0 ? null : pad
    drag.ghost.hidden = drag.pad !== null
    drag.ghost.style.width = Math.max(50, 82*scale) + 'px'
    drag.ghost.style.left = e.clientX + 'px'
    drag.ghost.style.top = e.clientY + 'px'
    requestDraw()
  }
  card.onpointerup = e => {
    if (press?.pointerId !== e.pointerId) return
    if (drag?.pad != null && !modal.open) build(drag.pad, type)
    press = null
    stopDrag()
  }
  card.onlostpointercapture = card.onpointercancel = () => {
    press = null
    stopDrag()
  }
}

function hoverPad(index) {
  hover = index
  requestDraw()
}

function setup() {
  paintSky(byId('sky'))
  window.addEventListener('resize', () => paintSky(byId('sky')))
  byId('logo').append(icon('red'))
  document.querySelector('link[rel=icon]').href = Art.red.toDataURL()
  for (const el of document.querySelectorAll('[data-art]')) el.append(icon(el.dataset.art))
  types.forEach((type, i) => {
    const button = document.createElement('button')
    button.className = 'card'
    button.id = type
    button.innerHTML = '<span class="portrait"></span><span class="details"><span class="name"></span><span class="desc"></span></span><kbd aria-hidden="true"></kbd>'
    button.querySelector('.portrait').append(icon(type))
    button.querySelector('.name').textContent = RULES.towers[type].name
    button.querySelector('.desc').textContent = descriptions[type]
    button.querySelector('.details').append(price(RULES.towers[type].cost))
    button.querySelector('kbd').textContent = i + 1
    enablePlacement(button, type)
    byId('shop').append(button)
  })
  RULES.pads.forEach(([x, y], i) => {
    const button = document.createElement('button')
    button.id = 'pad' + i
    button.style.left = x / 900 * 100 + '%'
    button.style.top = y / 576 * 100 + '%'
    button.onclick = () => selectPad(i)
    button.onpointerenter = e => { if (e.pointerType === 'mouse') hoverPad(i) }
    button.onpointerleave = () => hoverPad(null)
    button.onfocus = () => { if (button.matches(':focus-visible')) hoverPad(i) }
    button.onblur = () => hoverPad(null)
    byId('pads').append(button)
  })
  byId('scene').onclick = clearSelection
  byId('cancel').onclick = clearSelection
  byId('start').onclick = () => launchWave(false)
  byId('swarm').onclick = () => launchWave(true)
  function launchWave(swarm) {
    if (!state.towers.some(Boolean)) {
      if (types.some(type => RULES.towers[type].cost <= state.gold)) return toast('Build a tower on a + first')
      return popup('Out of credits', '<p>You sold your last tower and cannot afford a replacement.</p>',
        [['Restart game', restart], ['Go back', resume]])
    }
    if (!Game.start(state, swarm)) return
    const boss = Game.wavePlan(state.wave).some(g => g.type === 'boss')
    toast(boss ? 'Mothership incoming!' : (swarm ? 'Swarm ' : 'Wave ') + state.wave)
    chime(boss ? [196,147,98] : [392,523])
    clearSelection()
  }
  const strike = byId('strike')
  strike.onpointerenter = () => aiming = true
  strike.onpointerleave = () => aiming = false
  strike.onclick = () => {
    const events = Game.strike(state)
    if (!events.length) return toast('Waiting for a target')
    field.animate(events, state)
    note(900, .48, .06)
    note(185, .62, .2)
    const hits = events.filter(e => e.kind === 'pop').length
    if (hits > 1) toast('Direct hit! ' + hits + ' ships down')
    updateHud()
  }
  byId('speed').onclick = () => {
    speed = speed === 3 ? 1 : speed + 1
    byId('speed').textContent = speed + '×'
    note(speed * 220)
  }
  byId('sound').onclick = () => {
    muted = !muted
    const button = byId('sound')
    button.classList.toggle('muted', muted)
    button.title = muted ? 'Enable sound' : 'Mute sound'
    button.setAttribute('aria-label', button.title)
    enableAudio()
    note(610)
  }
  refresh()
}

function popup(title, content, buttons) {
  stopDrag()
  last = null
  byId('modalTitle').textContent = title
  byId('content').innerHTML = content
  byId('actions').replaceChildren()
  buttons.forEach(([text, action], i) => {
    const link = typeof action === 'string'
    const button = document.createElement(link ? 'a' : 'button')
    button.textContent = text
    button.className = i ? 'button' : 'button primary'
    if (link) {
      button.href = action
      button.target = '_blank'
      button.rel = 'noopener'
    } else button.onclick = action
    byId('actions').append(button)
  })
  if (ended()) {
    const badge = document.createElement('div')
    badge.className = 'badge'
    if (state.phase === 'won') badge.append(icon('coin'), icon('heart'), icon('coin'))
    else badge.append(icon('boss'))
    byId('content').prepend(badge)
  }
  byId('close').hidden = ended()
  modal.showModal()
  byId('actions').firstChild.focus()
}
function ended() {
  return state.phase === 'lost' || state.phase === 'won'
}
function resume() {
  modal.close()
}
function restart() {
  resume()
  state = Game.newGame()
  field.reset()
  toast('')
  clearSelection()
}
function continueRun() {
  if (!Game.continueEndless(state)) return
  resume()
  clearSelection()
  toast('Endless mode · Wave ' + (state.wave + 1))
}
function pause() {
  popup('Game paused', '<p>Your towers and credits are safe here. Restarting clears this run.</p>',
    [['Resume', resume], ['Restart game', restart]])
}
byId('pause').onclick = pause
byId('help').onclick = () => popup('How to play',
  '<p>Defend the base for <b>' + RULES.waves.length + ' waves</b>. Aliens enter through the pink portal on the left. Each ship that reaches your base drains its shields.</p>' +
  '<p>Drag a tower to a <b>+</b> to preview its range, or tap a tower and a site. Try Pulse near the first bend. Press <b>Start wave</b> when ready.</p>' +
  '<p>Destroy ships to earn credits. Tap a tower to upgrade or sell it. Use Cannon on groups, Cryo to slow, and Tesla to hit several targets.</p>' +
  '<p><b>Swarm (S)</b> sends the same fleet closer together. Destroy <b>' + RULES.swarm.target + '</b> ships with one attack and lose no shields that wave to earn <b>' + RULES.swarm.bonus + ' extra credits</b>. Try a Cannon near a bend.</p>' +
  '<p>Every <b>' + RULES.strike.charge + ' tower kills</b> charge an orbital strike. Tap it or press <b>Q</b> to blast the front group. Wait for a bend to hit more ships.</p>' +
  '<p><b>1 to 4</b> pick towers. <b>Space</b> starts a wave or pauses play. <b>Esc</b> cancels placement.</p>',
  [['Got it', resume]])
byId('remix').onclick = () => {
  const download = byId('download')
  const buttons = [['Download source ZIP', repo + '/archive/refs/heads/main.zip'], ['View code on GitHub', repo]]
  let file = download ? 'rules.js' : 'this HTML file'
  if (download && !download.hidden) {
    file = 'the downloaded HTML file'
    buttons.unshift(['Download game', () => {
      resume()
      download.click()
    }])
  }
  popup('Make it yours',
    '<p>Open <b>' + file + '</b> in a text editor. Find <b>const RULES</b>, set <b>gold</b> (starting credits) to <b>500</b> and save. Reload your copy to play.</p>' +
    '<p>Or give the game to Codex or Claude Code and try this prompt.</p>' +
    '<p><b>“Give me a choice of two tech upgrades after wave 3. Let me change them in RULES.”</b></p>',
    buttons)
}
modal.oncancel = e => { if (ended()) e.preventDefault() }
modal.onclose = requestDraw
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.phase === 'running' && !modal.open) pause()
})
document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
  enableAudio()
  if (modal.open) {
    if (event.code === 'Space' && byId('modalTitle').textContent === 'Game paused') {
      event.preventDefault()
      resume()
    }
    return
  }
  if (event.code === 'KeyS') byId('swarm').click()
  if (event.code === 'KeyQ') byId('strike').click()
  if (event.key === 'Escape') { stopDrag(); clearSelection() }
  if (/^[1-4]$/.test(event.key)) choose(types[Number(event.key) - 1])
  if (event.code === 'Space') {
    event.preventDefault()
    if (state.phase === 'running') pause()
    else byId('start').click()
  }
})

function step() {
  const charging = state.charge < RULES.strike.charge
  const events = Game.tick(state, 1 / 60)
  if (events.length) {
    field.animate(events, state)
    if (events.some(e => e.kind === 'leak')) note(230, 0.25, 0.25)
    else if (events.some(e => e.kind === 'combo')) chime([523,784,1047])
    else if (charging && state.charge === RULES.strike.charge) chime([659,988])
    else if (events.some(e => e.kind === 'pop')) {
      const scale = [392,440,523,587,659,784]
      note(scale[state.pops % scale.length],.11,1.25)
    }
    if (events.some(e => e.kind === 'leak' || e.kind === 'pop')) updateHud()
  }
  if (state.phase === 'ready') {
    chime([523,659,784])
    toast(Game.swarmBonus(state) ? 'Perfect swarm! +' + Game.swarmBonus(state) : 'Wave ' + state.wave + ' clear!')
    refresh()
  } else if (ended()) {
    const won = state.phase === 'won'
    chime(won ? [392,523,659,784,1047] : [294,247,196,147])
    const endless = state.wave > RULES.waves.length
    const actions = [['Play again', restart]]
    if (won) actions.push(['Continue in endless mode', continueRun])
    popup(won ? 'Sector secured!' : endless ? 'Endless run complete' : 'Base overrun',
      '<p>Wave <b>' + state.wave + '</b> · <b>' + state.pops + '</b> ships down · <b>' + state.lives + '</b> shields left</p>' +
      '<p>Best shot · <b>' + state.bestShot + '</b> in one attack</p>' +
      (won ? '<p>Vega Rift is safe! Keep your towers and shields in endless mode. Each new fleet has more armor.</p>' :
        '<p>Try a Cryo tower near a bend. Its slowdown gives your other towers more time to fire.</p>'),
      actions)
  }
}

let last = null
let elapsed = 0
let pendingFrame = false

function requestDraw() {
  if (pendingFrame) return
  pendingFrame = true
  requestAnimationFrame(frame)
}

function frame(now) {
  pendingFrame = false
  const dt = last === null ? 0 : Math.min(Math.max(0, now - last) / 1000, 0.1)
  last = now
  if (!modal.open) {
    if (state.phase === 'running') {
      elapsed += dt * speed
      while (elapsed >= 1 / 60 && state.phase === 'running') {
        elapsed -= 1 / 60
        step()
      }
    } else elapsed = 0
    if (state.phase === 'running' && state.charge >= RULES.strike.charge) {
      const count = Game.strikeTargets(state).length
      const label = count ? '×' + count : 'Ready'
      if (byId('charge').textContent !== label) byId('charge').textContent = label
    }
  }
  field.draw(state, drag ? drag.pad : selected ?? hover, drag?.type ?? choice, modal.open ? 0 : dt, aiming)
  if (!modal.open && (state.phase === 'running' || field.busy())) requestDraw()
  else last = null
}

new ResizeObserver(() => {
  field.resize()
  requestDraw()
}).observe(byId('board'))
field.resize()
setup()
