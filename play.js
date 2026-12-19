const byId = id => document.getElementById(id)
const field = battlefield(byId('scene'))
const modal = byId('modal')
const types = Object.keys(RULES.towers)
const descriptions = {
  dart: 'Rapid fire', cannon: 'Splash damage', frost: 'Slows balloons', storm: 'Chain lightning'
}
const repo = 'https://github.com/briedle-labs/puff-patrol'
let state = Game.newGame()
let selected = null
let choice = null
let hover = null
let speed = 1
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

function note(frequency, duration = 0.09, pitch = 1.6) {
  if (!audio || muted) return
  const now = audio.currentTime
  const tone = audio.createOscillator()
  const volume = audio.createGain()
  tone.type = 'triangle'
  tone.frequency.setValueAtTime(frequency, now)
  tone.frequency.exponentialRampToValueAtTime(frequency * pitch, now + duration)
  volume.gain.setValueAtTime(0.095, now)
  volume.gain.exponentialRampToValueAtTime(0.001, now + duration)
  tone.connect(volume).connect(audio.destination)
  tone.start()
  tone.stop(now + duration)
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

function updateHud() {
  byId('gold').textContent = state.gold
  byId('lives').textContent = state.lives
  byId('wave').textContent = Math.min(state.wave + (state.phase === 'ready' ? 1 : 0), RULES.waves.length)
    + '/' + RULES.waves.length
  for (const type of types) {
    byId(type).setAttribute('aria-disabled', RULES.towers[type].cost > state.gold)
  }
  if (state.phase === 'running') {
    const total = RULES.waves[state.wave - 1].reduce((sum, group) => sum + group.count, 0)
    const left = state.enemies.length + state.queue.length
    byId('start').style.setProperty('--progress', (1 - left / total) * 100 + '%')
    byId('startText').textContent = left + ' left'
  }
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

function refresh() {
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
  byId('startText').textContent = ready ? 'Start wave' : 'In progress'
  let hint = 'Pick a tower, then tap a + to build.'
  if (tower) hint = descriptions[tower.type] + ' · Tap the tower again to close.'
  else if (choice) hint = descriptions[choice] + ' · Pick a + to place your ' + RULES.towers[choice].name + '.'
  else if (selected !== null) hint = 'Choose a tower for the highlighted spot.'
  else if (!ready) hint = 'You can build and upgrade during a wave.'
  else if (state.wave === RULES.waves.length - 1) hint = 'Boss incoming! A single escape can cost all your hearts.'
  else if (state.wave) hint = 'Wave ' + state.wave + ' clear! ' + state.pops + ' balloons popped.'
  else if (state.towers.some(Boolean)) hint = 'Ready? Start the wave. Tap a tower to upgrade it.'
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
    toast('Need ' + (cost - state.gold) + ' more gold')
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

function setup() {
  paintSky(byId('sky'))
  window.addEventListener('resize', () => paintSky(byId('sky')))
  byId('logo').append(icon('blue'), icon('yellow'), icon('red'))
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
    button.onclick = () => choose(type)
    byId('shop').append(button)
  })
  RULES.pads.forEach(([x, y], i) => {
    const button = document.createElement('button')
    button.id = 'pad' + i
    button.style.left = x / 900 * 100 + '%'
    button.style.top = y / 576 * 100 + '%'
    button.onclick = () => selectPad(i)
    button.onpointerenter = e => { if (e.pointerType === 'mouse') hover = i }
    button.onpointerleave = () => hover = null
    button.onfocus = () => { if (button.matches(':focus-visible')) hover = i }
    button.onblur = () => hover = null
    byId('pads').append(button)
  })
  byId('scene').onclick = clearSelection
  byId('cancel').onclick = clearSelection
  byId('start').onclick = () => {
    if (!state.towers.some(Boolean)) {
      if (types.some(type => RULES.towers[type].cost <= state.gold)) return toast('Build a tower on a + first')
      return popup('Out of gold', '<p>You sold your last tower and cannot afford a replacement.</p>',
        [['Restart game', restart], ['Go back', resume]])
    }
    if (!Game.start(state)) return
    toast(state.wave === RULES.waves.length ? 'Final wave!' : 'Wave ' + state.wave)
    note(400, 0.2, 2)
    clearSelection()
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
function pause() {
  popup('Game paused', '<p>Your towers and gold are safe here. Restarting clears this run.</p>',
    [['Resume', resume], ['Restart game', restart]])
}
byId('pause').onclick = pause
byId('help').onclick = () => popup('How to play',
  '<p>Protect the castle for <b>' + RULES.waves.length + ' waves</b>. Balloons enter on the left. Each escape costs hearts.</p>' +
  '<p>Choose a tower and tap a <b>+</b>. Try Dart near the first bend. Press <b>Start wave</b> when ready.</p>' +
  '<p>Each pop earns gold. Tap a tower to upgrade or sell it. Use Cannon on groups, Frost to slow, and Storm to hit several targets.</p>' +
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
    '<p>Open <b>' + file + '</b> in a text editor. Find <b>const RULES</b>, set the starting gold to <b>500</b> and save. Reload your copy to play.</p>' +
    '<p>Or give the game to Codex or Claude Code and try this prompt.</p>' +
    '<p><b>“Add a rainbow balloon that splits into three red ones when popped. Introduce it on wave 5.”</b></p>',
    buttons)
}
modal.oncancel = e => { if (ended()) e.preventDefault() }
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
  if (event.key === 'Escape') clearSelection()
  if (/^[1-4]$/.test(event.key)) choose(types[Number(event.key) - 1])
  if (event.code === 'Space') {
    event.preventDefault()
    if (state.phase === 'running') pause()
    else byId('start').click()
  }
})

function step() {
  const events = Game.tick(state, 1 / 60)
  if (events.length) {
    field.animate(events, state)
    if (events.some(e => e.kind === 'leak')) note(230, 0.25, 0.25)
    else if (events.some(e => e.kind === 'pop')) note(570 + state.pops % 6 * 45)
    updateHud()
  }
  if (state.phase === 'ready') {
    note(530, 0.3, 2)
    toast('Wave ' + state.wave + ' clear!')
    refresh()
  } else if (ended()) {
    const won = state.phase === 'won'
    note(won ? 400 : 350, 0.65, won ? 3 : 0.2)
    popup(won ? 'Castle saved!' : 'Castle overrun',
      '<p>Wave <b>' + state.wave + '</b> · <b>' + state.pops + '</b> balloons popped · <b>' + state.lives + '</b> hearts left</p>' +
      (won ? '<p>The skies over Willow Bend are clear. Can you do it with fewer towers?</p>' :
        '<p>Try a Frost tower near a bend. Its slowdown gives your other towers more time to fire.</p>'),
      [['Play again', restart]])
  }
}

setup()
let last = performance.now()
let elapsed = 0
function frame(now) {
  const dt = Math.min(Math.max(0, now - last) / 1000, 0.1)
  last = now
  if (!modal.open) {
    if (state.phase === 'running') {
      elapsed += dt * speed
      while (elapsed >= 1 / 60 && state.phase === 'running') {
        elapsed -= 1 / 60
        step()
      }
    } else elapsed = 0
    field.draw(state, selected ?? hover, choice, dt)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
