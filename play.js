const byId = id => document.getElementById(id)
const field = battlefield(byId('scene'))
const modal = byId('modal')
const types = Object.keys(RULES.towers)
const descriptions = {
  dart: 'Rapid fire', cannon: 'Splash damage', frost: 'Slows ships', storm: 'Chain lightning'
}
const aims = {
  first:['First','Closest to exit'], last:['Last','Farthest from exit'], weakest:['Weakest','Lowest health']
}
const repo = 'https://github.com/briedle-labs/saucer-siege'
let progress
let saved
let state = siegeMode ? null : openGame()
const changes = []
let selected = null
let choice = null
let hover = null
let speed = 1
let audio
let muted = false
let toastTimer

function icon(type, shadow) {
  const image = Art[type]
  const copy = image.cloneNode()
  const g = copy.getContext('2d')
  if (shadow) {
    g.shadowColor = shadow === 'title' ? '#86d9ff66' : '#05091a70'
    g.shadowBlur = shadow === 'title' ? 16 : 6
    if (shadow === 'tower') g.shadowOffsetY = 8
  }
  g.drawImage(image,0,0)
  copy.setAttribute('aria-hidden','true')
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

function enableAudio(event) {
  if (event?.target?.closest?.('#sound')) return
  if (!muted && window.AudioContext) {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume()
  }
}
if (!siegeMode) document.addEventListener('pointerdown', enableAudio)

function toast(message) {
  clearTimeout(toastTimer)
  byId('toast').textContent = message
  if (message) toastTimer = setTimeout(() => byId('toast').textContent = '', 1950)
}

const fleetIcons = new Map()
let lastFleet

function textWhenChanged(element, value) {
  const text = String(value)
  const node = element.firstChild
  if (text && node?.nodeType === Node.TEXT_NODE && !node.nextSibling) {
    if (node.data !== text) node.data = text
  } else if (element.textContent !== text) element.textContent = text
}

function setMeter(element, fraction) {
  const meter = element.querySelector('.meter')
  const value = 'scaleX(' + Math.min(1,Math.max(0,Math.round(200*fraction)/200)) + ')'
  if (meter.style.transform !== value) meter.style.transform = value
}

function showFleet() {
  const preview = state.phase === 'ready'
  const incoming = byId('incoming')
  incoming.toggleAttribute('hidden', !preview)
  const label = (state.blitz?.id || state.sector) + '-' + state.wave
  if (preview && incoming.dataset.wave !== label) {
    const wave = Game.fleet(state,state.wave+1)
    const bosses = new Map(state.blitz ? [] : Game.bossPortals(state,state.wave+1))
    incoming.dataset.wave = label
    incoming.replaceChildren()
    for (const [i, path] of Game.sector(state).paths.entries()) {
      const group = document.createElement('span')
      group.style.top = (path[0][1] - 5) / 576 * 100 + '%'
      if (bosses.has(i)) group.append(icon(bosses.get(i)))
      else group.append(icon(wave[0].type), icon(wave[0].type))
      incoming.append(group)
    }
  }
  const fleet = byId('fleet')
  const hide = selected !== null || choice !== null
  fleet.toggleAttribute('hidden', hide)
  if (hide) return
  const remaining = state.enemies.length + state.queue.length
  const key = preview ? 'next-' + label : label + '-' + remaining + '-' + state.pops
  if (lastFleet === key) return
  lastFleet = key
  const counts = shipCounts(state)
  const all = Array.from(counts, ([type,number]) => shipNames[type] + ' × ' + number).join(', ')
  fleet.setAttribute('aria-label','Inspect fleet · ' + all)
  if (state.blitz && counts.size > 2) {
    const front = counts.keys().next().value
    const total = [...counts.values()].reduce((a,b) => a+b,0)
    counts.clear()
    counts.set(front,total)
  }
  for (const [type, group] of fleetIcons) {
    if (group.parentNode && !counts.has(type)) group.remove()
  }
  let slot = 0
  for (const [type, count] of counts) {
    if (!fleetIcons.has(type)) {
      const group = document.createElement('span')
      group.append(icon(type), document.createTextNode(''))
      fleetIcons.set(type,group)
    }
    const group = fleetIcons.get(type)
    const title = (state.blitz && counts.size === 1 ? 'Fleet' : shipNames[type]) + ' × ' + count
    if (group.title !== title) {
      group.title = title
      group.setAttribute('aria-label',title)
      group.lastChild.data = count
    }
    if (preview) {
      const current = fleet.children[slot++]
      if (current !== group) fleet.insertBefore(group,current || null)
    } else if (!group.parentNode) fleet.append(group)
  }
}

function updateHud() {
  showFleet()
  textWhenChanged(byId('gold'),state.gold)
  textWhenChanged(byId('lives'),state.lives)
  const number = state.wave + (state.phase === 'ready' ? 1 : 0)
  const wave = number + '/' + (number > RULES.waves.length ? '∞' : RULES.waves.length)
  textWhenChanged(byId('wave'),state.blitz ? state.blitz.score : wave)
  for (const type of types) {
    const disabled = String(RULES.towers[type].cost > state.gold)
    if (byId(type).getAttribute('aria-disabled') !== disabled) byId(type).setAttribute('aria-disabled',disabled)
  }
  if (state.phase === 'running') {
    const total = state.waveTotal
    const left = state.enemies.length + state.queue.length
    setMeter(byId('start'),1 - left / total)
    textWhenChanged(byId('startText'),left + ' left')
  }
  const ready = state.charge >= state.weapon.charge
  setMeter(byId('strike'),state.charge / state.weapon.charge)
  if (!ready || state.phase !== 'running') {
    textWhenChanged(byId('charge'),ready ? 'Ready' : state.charge + '/' + state.weapon.charge)
  }
  const swarm = byId('swarm')
  swarm.classList.toggle('bonus', state.phase === 'running' && Game.swarmBonus(state) > 0)
  if (state.phase === 'running' && !state.blitz) textWhenChanged(byId('swarmText'),'Best ×' + state.waveBest)
  const disabled = !ready || state.phase !== 'running'
  if (byId('strike').disabled !== disabled) byId('strike').disabled = disabled
  const upgrade = byId('buyLevel')
  if (upgrade) {
    const locked = state.gold < Game.stats(state.towers[selected],state).upgrade
    if (upgrade.disabled !== locked) upgrade.disabled = locked
  }
}

function price(value) {
  const label = document.createElement('span')
  label.className = 'price'
  label.append(icon('coin'), value)
  return label
}

function changeTower(pad, action) {
  const before = { pad, tower:state.towers[pad] && { ...state.towers[pad] }, gold:state.gold }
  if (!action()) return false
  toast('')
  if (state.phase === 'ready') {
    changes.push(before)
    saved = progress.save(state)
  }
  return true
}

function undoTower() {
  if (state.phase !== 'ready' || !changes.length) return
  const previous = changes.pop()
  toast('')
  state.towers[previous.pad] = previous.tower
  state.gold = previous.gold
  saved = progress.save(state)
  stopDrag()
  field.reset()
  note(490,.13,.68)
  clearSelection()
}

function aimPicker(tower) {
  const group = document.createElement('div')
  group.className = 'aims'
  group.setAttribute('role','group')
  group.setAttribute('aria-label','Target priority')
  const current = () => tower.target || 'first'
  for (const key of Game.priorities) {
    const [name, brief] = aims[key]
    const button = document.createElement('button')
    const label = document.createElement('b')
    const detail = document.createElement('small')
    button.id = 'aim_' + key
    label.textContent = name
    detail.textContent = brief
    button.append(label, ' ', detail)
    button.setAttribute('aria-pressed', key === current())
    button.onclick = () => {
      if (key !== current()) {
        if (!changeTower(selected, () => Game.aim(state, selected, key))) return
        note(520)
        for (const option of group.children) option.setAttribute('aria-pressed', option === button)
        byId('undo').hidden = !changes.length
      }
      toast(name + ' · ' + brief)
    }
    group.append(button)
  }
  return group
}

function showTower(tower) {
  const stats = Game.stats(tower, state)
  const next = stats.upgrade && Game.stats({...tower, level: tower.level + 1}, state)
  byId('shopTitle').textContent = stats.name + ' · Lv ' + tower.level
  const panel = byId('upgrade')
  panel.innerHTML = '<div class="portrait"></div><div class="stats"><p></p><p></p></div>'
  if (tower.path) prepareTurret(tower.type,tower.path)
  panel.firstChild.append(icon(tower.path || tower.type,'tower'))
  const lines = panel.querySelectorAll('p')
  lines[0].textContent = 'Damage ' + stats.damage + (next ? ' → ' + next.damage : '')
  lines[1].textContent = 'Range ' + stats.range + (next ? ' → ' + next.range : '')
  const buy = document.createElement('button')
  buy.className = 'primary'
  if (next) {
    buy.id = 'buyLevel'
    buy.append('Upgrade', price(stats.upgrade))
    buy.onclick = () => {
      if (!changeTower(selected, () => Game.upgrade(state, selected))) return
      note(610, 0.16)
      toast('Level ' + tower.level + ' ' + stats.name + '!')
      refresh()
    }
  } else if (tower.level === 3 && Game.unlocked(state,RULES.upgrades.evolveAfter)) {
    buy.id = 'evolve'
    buy.append('Evolve', price(RULES.upgrades.evolveCost))
    buy.onclick = evolutionMenu
  } else {
    buy.disabled = true
    const unlock = tower.level === 3 ? RULES.upgrades.evolveAfter : RULES.upgrades.masterAfter
    buy.textContent = tower.level === 5 || state.blitz ? 'Max level' : 'After wave ' + unlock
  }
  const sell = document.createElement('button')
  sell.append('Sell', price(stats.sell))
  sell.onclick = () => {
    changeTower(selected, () => Game.sell(state, selected))
    note(460, 0.12, 0.6)
    clearSelection()
  }
  panel.append(aimPicker(tower), buy, sell)
}

function swarmGoal() {
  return 'Swarm · ' + RULES.swarm.target + ' in one shot, no leaks for +' + RULES.swarm.bonus + ' credits'
}

function refresh() {
  requestDraw()
  byId('strike').title = Game.strikePower(state) + ' damage · Drag to aim, or tap to hit the lead group (Q)'
  byId('tech').hidden = !Game.offer(state)
  byId('undo').hidden = !changes.length
  const tower = state.towers[selected]
  byId('shop').hidden = !!tower
  byId('upgrade').hidden = !tower
  byId('cancel').hidden = !tower && !choice && selected === null
  byId('shopTitle').textContent = selected === null ? 'Towers' : 'Build here'
  if (tower) showTower(tower)
  else byId('upgrade').replaceChildren()
  for (const type of types) byId(type).setAttribute('aria-pressed', choice === type)
  const traits = { ...descriptions }
  if (state.tech.includes('split')) {
    traits.dart = 'Multi-shot'
    traits.storm = 'Longer chain'
  }
  if (state.tech.includes('winter')) {
    traits.cannon = 'Blast + slow'
    traits.frost = 'Group chill'
  }
  for (const type of types) byId(type).querySelector('.desc').textContent = traits[type]
  state.towers.forEach((t, i) => {
    const name = t ? Game.stats(t,state).name + ', level ' + t.level : 'Empty'
    const pad = byId('pad' + i)
    pad.setAttribute('aria-label', name + ' site ' + (i + 1))
    pad.toggleAttribute('data-built',!!t)
  })
  const ready = state.phase === 'ready'
  byId('start').disabled = !ready
  byId('swarm').disabled = !ready
  if (ready) byId('swarmText').textContent = 'Swarm'
  byId('swarm').title = ready ? swarmGoal() + ' (S)' : 'Most ships destroyed by one shot this wave'
  byId('startText').textContent = ready ? 'Start wave' : 'In progress'
  let hint = state.sector === 'vega' ? 'Drag a tower to a +, or tap both to build.' : Game.sector(state).brief
  if (Remix.read(location.hash)) hint = 'Remix · ' + state.weapon.charge + ' kills per strike. Pause to return to your campaign.'
  if (tower) hint = tower.path ? pathTip(tower.path, Game.stats(tower,state)) : traits[tower.type] + ' · Tap the tower again to close.'
  else if (choice) hint = traits[choice] + ' · Pick a + to place your ' + RULES.towers[choice].name + '.'
  else if (selected !== null) hint = 'Choose a tower for the highlighted spot.'
  else if (!ready) hint = state.swarm ? swarmGoal() : 'Drag a charged strike to aim, or tap to hit the leader.'
  else if (state.wave) {
    const bonus = Game.swarmBonus(state)
    hint = 'Best shot ×' + state.waveBest + ' · ' +
      (!state.waveDamage ? 'Perfect shields' : state.waveDamage + ' shields lost')
    if (bonus) hint += ' · Swarm bonus +' + bonus
    else if (!state.blitz) hint = advice() || hint
  } else if (state.towers.some(Boolean)) hint = swarmGoal()
  if (state.blitz) {
    prepareBlitzControls(ready)
    if (selected === null && !choice) hint = blitzHint()
  }
  openingHint(hint,ready,tower)
  updateHud()
}

function clearSelection() {
  selected = choice = null
  refresh()
}
function build(pad, type) {
  if (!changeTower(pad, () => Game.build(state, pad, type))) return
  note(300, 0.15, 2.5)
  const [x, y] = Game.sector(state).pads[pad]
  field.animate([{kind:'build',x,y}], state)
  clearSelection()
}
function choose(type) {
  toast('')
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
  toast('')
  if (choice && !state.towers[index]) return build(index, choice)
  choice = null
  selected = selected === index ? null : index
  note(390)
  refresh()
}

function setup() {
  quickMaps()
  showSector()
  byId('map').onclick = () => state.blitz ? pauseBlitz() : chooseSector()
  byId('fleet').onclick = inspectFleet
  byId('blitz').onclick = () => blitzLobby()
  byId('invite').onclick = () => state.blitz ? inviteFriend() : shareGame()
  let skyFrame
  window.addEventListener('resize', () => {
    stopDrag()
    resizing = true
    requestDraw()
    cancelAnimationFrame(skyFrame)
    skyFrame = requestAnimationFrame(() => paintSky(byId('sky'),state.sector))
  })
  byId('logo').append(icon('red','title'))
  document.querySelector('link[rel=icon]').href = Art.red.toDataURL()
  for (const el of document.querySelectorAll('[data-art]')) el.append(icon(el.dataset.art))
  types.forEach((type, i) => {
    const button = document.createElement('button')
    button.className = 'card'
    button.id = type
    button.innerHTML = '<span class="portrait"></span><span class="details"><span class="name"></span><span class="desc"></span></span><kbd aria-hidden="true"></kbd>'
    button.querySelector('.portrait').append(icon(type,'tower'))
    button.querySelector('.name').textContent = RULES.towers[type].name
    button.querySelector('.desc').textContent = descriptions[type]
    button.querySelector('.details').append(price(RULES.towers[type].cost))
    button.querySelector('kbd').textContent = i + 1
    dragFrom(button, type, () => choose(type))
    byId('shop').append(button)
  })
  byId('scene').onclick = clearSelection
  byId('cancel').onclick = clearSelection
  byId('start').onclick = () => launchWave(false)
  byId('swarm').onclick = () => state.blitz ? blitzLobby(state.blitz) : launchWave(true)
  byId('undo').onclick = undoTower
  byId('tech').onclick = chooseTech
  function launchWave(swarm) {
    if (!state.towers.some(Boolean)) {
      if (types.some(type => RULES.towers[type].cost <= state.gold)) return toast('Build a tower on a + first')
      const actions = [['Restart game', restart], ['Go back', resume]]
      if (changes.length) actions.unshift(['Undo sale', () => { resume(); undoTower() }])
      return popup('Out of credits', '<p>You sold your last tower and cannot afford a replacement.</p>', actions)
    }
    if (!Game.start(state, swarm)) return
    changes.length = 0
    if (state.blitz) {
      chime([330,495,660,990])
      toast('Blitz · Keep the chain going!')
      return clearSelection()
    }
    const boss = Game.fleet(state,state.wave).find(g => RULES.enemies[g.type].barrier)
    toast(boss ? shipNames[boss.type] + ' incoming!' : (swarm ? 'Swarm ' : 'Wave ') + state.wave)
    chime(boss ? [196,147,98] : [392,523])
    clearSelection()
  }
  enableStrike()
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
  if (state.blitz) blitzLobby(state.blitz)
  // The editor asks download.js whether it can save a file, and that script loads last.
  else if (location.hash === '#make') document.addEventListener('DOMContentLoaded', () => workshop())
  else if (saved) toast('Welcome back · Wave ' + (state.wave+1) + ' ready')
}

function popup(title, content, buttons) {
  stopDrag()
  last = null
  modal.className = ''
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
    modal.classList.add('result')
    const badge = document.createElement('div')
    badge.className = 'badge'
    if (state.phase === 'won') badge.append(icon('coin'), icon('heart'), icon('coin'))
    else badge.append(icon('boss'))
    byId('content').prepend(badge)
  }
  byId('close').hidden = ended()
  modal.showModal()
  byId('actions').firstChild.focus({preventScroll:true})
  modal.scrollTop = 0
}
function ended() {
  return state.phase === 'lost' || state.phase === 'won'
}
function resume() {
  modal.close()
}
function restart() {
  if (state.blitz) return replayBlitz()
  newSector(state.sector)
}
function continueRun() {
  if (!Game.continueEndless(state)) return
  saved = progress.checkpoint(state)
  resume()
  clearSelection()
  toast('Endless mode · Wave ' + (state.wave + 1))
}
function pause() {
  if (state.blitz) return pauseBlitz()
  const actions = [['Resume', resume]]
  if (Game.offer(state)) actions.push(['Choose alien tech', chooseTech])
  if (Remix.read(location.hash)) actions.push(['Back to campaign', () => switchGame('')])
  actions.push(['Restart game', restart])
  let status = 'Restarting clears this run.'
  if (saved) status = 'Saved on this device. Reload to plan wave ' +
    (state.wave + (state.phase === 'ready' ? 1 : 0)) + ' again.'
  else if (state.wave || state.towers.some(Boolean)) status = 'Saving is unavailable here. Keep this tab open.'
  popup('Game paused', '<p>' + status + '</p>', actions)
  modal.classList.add('paused')
  if (state.wave <= RULES.waves.length) showGoals(state, false)
  showLoadout()
}
byId('pause').onclick = pause
byId('help').onclick = () => state.blitz ? pauseBlitz() : howToPlay()
byId('remix').onclick = () => workshop()
modal.oncancel = e => { if (ended()) e.preventDefault() }
modal.onclose = requestDraw
if (!siegeMode) document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.phase === 'running' && !modal.open) pause()
})
if (!siegeMode) document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
  if (ended() && !modal.open) return
  enableAudio()
  if (modal.open) {
    if (modal.classList.contains('evolution') && /^[12]$/.test(event.key)) {
      byId('paths').children[Number(event.key)-1]?.click()
      return
    }
    if (modal.classList.contains('draft') && /^[1-3]$/.test(event.key)) {
      byId('research').children[Number(event.key)-1]?.click()
      return
    }
    if (event.code === 'Space' && byId('modalTitle').textContent === 'Game paused') {
      event.preventDefault()
      resume()
    }
    return
  }
  if (event.code === 'KeyF') inspectFleet()
  if (event.code === 'KeyZ') undoTower()
  if (event.code === 'KeyS') byId('swarm').click()
  if (event.code === 'KeyM') byId('map').click()
  if (event.code === 'KeyB' && !state.blitz) blitzLobby()
  if (event.code === 'KeyQ' && !drag) byId('strike').click()
  if (event.key === 'Escape') { stopDrag(); clearSelection() }
  if (/^[1-4]$/.test(event.key)) choose(types[Number(event.key) - 1])
  if (event.code === 'Space') {
    event.preventDefault()
    if (state.phase === 'running') pause()
    else byId('start').click()
  }
})

let reactionTime = 0

function barrierCue(events) {
  if (state.blitz || !events.some(e => e.kind === 'barrier')) return
  reactionTime = 2
  elapsed = 0
  chime([262,392,784])
}

let lastPopSound = -1
const popScale = [392,440,523,587,659,784]

function step() {
  const charging = state.charge < state.weapon.charge
  const events = Game.tick(state, 1 / 60)
  if (events.length) {
    field.animate(events, state)
    barrierCue(events)
    if (events.some(e => e.kind === 'leak')) note(230, 0.25, 0.25)
    else if (events.some(e => e.kind === 'combo')) chime([523,784,1047])
    else if (charging && state.charge === state.weapon.charge) chime([659,988])
    else if (audio && !muted && audio.currentTime - lastPopSound > .045 && events.some(e => e.kind === 'pop')) {
      note(popScale[state.pops % popScale.length],.11,1.25)
      lastPopSound = audio.currentTime
    }
  }
  if (state.phase === 'ready') {
    stopDrag()
    saved = progress.checkpoint(state)
    if (state.wave > RULES.waves.length) progress.record(state.sector,0,state.wave)
    if (state.wave === RULES.upgrades.evolveAfter || state.wave === RULES.upgrades.masterAfter) {
      clearSelection()
      celebrateUnlock()
      return
    }
    chime([523,659,784])
    toast(Game.swarmBonus(state) ? 'Perfect swarm! +' + Game.swarmBonus(state) : 'Wave ' + state.wave + ' clear!')
    refresh()
    if (Game.offer(state)?.wave === state.wave) chooseTech()
  } else if (ended()) {
    updateHud()
    const won = state.phase === 'won'
    if (state.blitz) {
      if (won) progress.bestBlitz(state.blitz.id,state.blitz.score)
    } else {
      if (won) progress.record(state.sector, objectives(state).filter(g => g.done).length, state.wave)
      if (won || state.wave > RULES.waves.length) progress.clear()
    }
    chime(won ? [392,523,659,784,1047] : [294,247,196,147])
    const main = document.querySelector('main')
    main.inert = true
    stopDrag()
    const finished = state
    setTimeout(() => {
      if (state !== finished) return
      main.inert = false
      results(won)
    }, won && !reducedMotion.matches ? 1150 : 180)
  }
  return events.some(e => e.kind === 'leak' || e.kind === 'pop' || e.kind === 'barrier')
}

function results(won) {
  if (state.blitz) return blitzResults(won)
  const endless = state.wave > RULES.waves.length
  const actions = [['Play again', restart]]
  if (!won && !endless) {
    actions.unshift(['Retry wave ' + state.wave, () => {
      const plan = progress.retry()
      if (plan) {
        saved = progress.checkpoint(plan)
        loadDefense(plan)
        toast('Wave ' + (plan.wave+1) + ' · Try a new defense')
      } else restart()
    }])
  }
  const next = sectorKeys[sectorKeys.indexOf(state.sector)+1]
  if (won && next) actions.unshift([(resumeWave(next) ? 'Resume ' : 'Play ') + RULES.sectors[next].name, () => newSector(next)])
  if (won) actions.push(['Continue in endless mode', continueRun])
  popup(won ? 'Sector secured!' : endless ? 'Endless run complete' : 'Base overrun',
    '<p>Wave <b>' + state.wave + '</b> · <b>' + state.pops + '</b> ships down · <b>' + state.lives + '</b> shields left</p>' +
    '<p>Best shot · <b>' + state.bestShot + '</b> in one attack</p>' +
    (won ? '<p>' + Game.sector(state).name + ' is safe! Keep your towers in endless mode or start fresh.</p>' :
      endless ? '<p>Best wave cleared in ' + Game.sector(state).name + ' · <b>' +
        progress.record(state.sector).cleared + '</b></p>' :
      '<p>Retry to undo this wave and spend its starting credits again. Try a Cryo tower near a bend to slow the fleet.</p>'),
    actions)
  if (won) showGoals(state,true)
}

let last = null
let elapsed = 0
let pendingFrame = false
let resizing = true
let lastCounters = 0
let countersChanged = false

function requestDraw() {
  if (pendingFrame) return
  pendingFrame = true
  requestAnimationFrame(frame)
}

function frame(now) {
  pendingFrame = false
  if (resizing) {
    field.resize()
    resizing = false
  }
  // Group changing counters. Leaks, a ready strike and player input still update immediately.
  let refreshNumbers = last === null || modal.open || now-lastCounters >= 100
  const dt = last === null ? 0 : Math.min(Math.max(0, now - last) / 1000, 0.1)
  last = now
  if (!modal.open) {
    if (state.phase === 'running') {
      const rate = reactionTime > 0 ? .1 : drag?.aim ? .22 : speed
      reactionTime = Math.max(0, reactionTime - dt)
      elapsed += dt * rate
      const previousLives = state.lives
      const wasReady = state.charge >= state.weapon.charge
      const previousBest = state.waveBest
      while (elapsed >= 1/60 && state.phase === 'running') {
        elapsed -= 1/60
        if (step()) countersChanged = true
      }
      refreshNumbers ||= previousLives !== state.lives || wasReady !== (state.charge >= state.weapon.charge)
        || previousBest !== state.waveBest || selected !== null || choice !== null
      if (countersChanged && state.phase === 'running' && refreshNumbers) {
        countersChanged = false
        updateHud()
      }
    } else {
      elapsed = 0
      reactionTime = 0
    }
  }
  if (refreshNumbers) lastCounters = now
  if (state.blitz && state.phase === 'running') drawChain()
  updateBattleLabels(refreshNumbers || aiming || state.phase !== 'running')
  field.draw(state, drag ? drag.pad : selected ?? hover, drag?.ghost ? drag.type : choice,
    modal.open ? 0 : dt, aiming || !!drag?.aim, drag?.aim)
  if (!modal.open && (state.phase === 'running' || field.busy())) requestDraw()
  else last = null
}

if (!siegeMode) {
  new ResizeObserver(() => {
    resizing = true
    requestDraw()
  }).observe(byId('board'))
  setup()
}
