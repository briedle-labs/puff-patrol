const byId = id => document.getElementById(id)
const field = battlefield(byId('scene'))
const modal = byId('modal')
const types = Object.keys(RULES.towers)
const descriptions = {
  dart: 'Rapid fire', cannon: 'Splash damage', frost: 'Slows ships', storm: 'Chain lightning'
}
const shipNames = {red:'Scout', blue:'Fighter', yellow:'Speeder', green:'Gunship',
  carrier:'Carrier', drone:'Drone', boss:'Mothership'}
const repo = 'https://github.com/briedle-labs/puff-patrol'
let progress
let saved
let state = openGame()
const changes = []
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
  if (message) toastTimer = setTimeout(() => byId('toast').textContent = '', 1950)
}

function showFleet() {
  const preview = state.phase === 'ready'
  const incoming = byId('incoming')
  incoming.hidden = !preview
  const label = (state.blitz?.id || state.sector) + '-' + state.wave
  if (preview && incoming.dataset.wave !== label) {
    const wave = Game.fleet(state,state.wave+1)
    incoming.dataset.wave = label
    incoming.replaceChildren()
    for (const [i, path] of Game.sector(state).paths.entries()) {
      const group = document.createElement('span')
      group.style.top = (path[0][1] - 5) / 576 * 100 + '%'
      if (!i && !state.blitz && wave.some(g => g.type === 'boss')) group.append(icon('boss'))
      else group.append(icon(wave[0].type), icon(wave[0].type))
      incoming.append(group)
    }
  }
  const fleet = byId('fleet')
  fleet.hidden = selected !== null || choice !== null
  if (fleet.hidden) return
  const remaining = state.enemies.length + state.queue.length
  const key = preview ? 'next-' + label : label + '-' + remaining + '-' + state.pops
  if (fleet.dataset.key === key) return
  fleet.dataset.key = key
  fleet.replaceChildren()
  const counts = new Map()
  const ships = preview ? Game.fleet(state,state.wave+1) : [...state.enemies, ...state.queue]
  for (const ship of ships) {
    const count = preview ? ship.count : 1
    counts.set(ship.type, (counts.get(ship.type) || 0) + count)
  }
  if (state.blitz && counts.size > 2) {
    const front = counts.keys().next().value
    const total = [...counts.values()].reduce((a,b) => a+b,0)
    counts.clear()
    counts.set(front,total)
  }
  for (const [type, count] of counts) {
    const group = document.createElement('span')
    group.title = (state.blitz && counts.size === 1 ? 'Fleet' : shipNames[type]) + ' × ' + count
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
  byId('wave').textContent = state.blitz ? state.blitz.score : number + '/' + (number > RULES.waves.length ? '∞' : RULES.waves.length)
  for (const type of types) {
    byId(type).setAttribute('aria-disabled', RULES.towers[type].cost > state.gold)
  }
  if (state.phase === 'running') {
    const total = state.waveTotal
    const left = state.enemies.length + state.queue.length
    byId('start').style.setProperty('--progress', (1 - left / total) * 100 + '%')
    byId('startText').textContent = left + ' left'
  }
  const ready = state.charge >= state.weapon.charge
  byId('strike').style.setProperty('--power', state.charge / state.weapon.charge * 100 + '%')
  if (!ready || state.phase !== 'running') {
    byId('charge').textContent = ready ? 'Ready' : state.charge + '/' + state.weapon.charge
  }
  const swarm = byId('swarm')
  swarm.classList.toggle('bonus', state.phase === 'running' && Game.swarmBonus(state) > 0)
  if (state.phase === 'running' && !state.blitz) byId('swarmText').textContent = 'Best ×' + state.waveBest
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

function showTower(tower) {
  const stats = Game.stats(tower, state)
  const next = stats.upgrade && Game.stats({type: tower.type, level: tower.level + 1}, state)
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
      if (!changeTower(selected, () => Game.upgrade(state, selected))) return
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
    changeTower(selected, () => Game.sell(state, selected))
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
    const name = t ? RULES.towers[t.type].name + ', level ' + t.level : 'Empty'
    byId('pad' + i).setAttribute('aria-label', name + ' site ' + (i + 1))
  })
  const ready = state.phase === 'ready'
  byId('start').disabled = !ready
  byId('swarm').disabled = !ready
  if (ready) byId('swarmText').textContent = 'Swarm'
  byId('swarm').title = ready ? swarmGoal() + ' (S)' : 'Most ships destroyed by one shot this wave'
  byId('startText').textContent = ready ? 'Start wave' : 'In progress'
  let hint = state.sector === 'vega' ? 'Drag a tower to a +, or tap both to build.' : Game.sector(state).brief
  if (Remix.read(location.hash)) hint = 'Remix · ' + state.weapon.charge + ' kills per strike. Pause to return to your campaign.'
  if (tower) hint = traits[tower.type] + ' · Tap the tower again to close.'
  else if (choice) hint = traits[choice] + ' · Pick a + to place your ' + RULES.towers[choice].name + '.'
  else if (selected !== null) hint = 'Choose a tower for the highlighted spot.'
  else if (!ready) hint = state.swarm ? swarmGoal() : 'Drag a charged strike to aim, or tap to hit the leader.'
  else if (state.wave) {
    const bonus = Game.swarmBonus(state)
    hint = 'Best shot ×' + state.waveBest + ' · ' +
      (!state.waveDamage ? 'Perfect shields' : state.waveDamage + ' shields lost')
    if (bonus) hint += ' · Swarm bonus +' + bonus
  } else if (state.towers.some(Boolean)) hint = swarmGoal()
  if (state.blitz) {
    prepareBlitzControls(ready)
    if (selected === null && !choice) hint = blitzHint()
  }
  byId('tip').hidden = !byId('tech').hidden
  byId('tip').textContent = hint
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
  showSector()
  byId('map').onclick = () => state.blitz ? pauseBlitz() : chooseSector()
  byId('blitz').onclick = () => blitzLobby()
  byId('invite').onclick = () => inviteFriend()
  window.addEventListener('resize', () => paintSky(byId('sky'), state.sector))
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
    const boss = Game.fleet(state,state.wave).some(g => g.type === 'boss')
    toast(boss ? 'Mothership incoming!' : (swarm ? 'Swarm ' : 'Wave ') + state.wave)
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
byId('help').onclick = () => state.blitz ? pauseBlitz() : popup('How to play',
  '<p>Defend the base for <b>' + RULES.waves.length + ' waves</b>. Aliens enter through the pink portals on the left. Each ship that reaches the base drains its shields.</p>' +
  '<p>Tap the sector name under the board or press <b>M</b> to change maps. Pause to see the three star goals.</p>' +
  '<p>Drag a tower to a <b>+</b> to preview its range, or tap a tower and a site. Try Pulse near the first bend. Press <b>Start wave</b> when ready.</p>' +
  '<p>Destroy ships to earn credits. Tap a tower to upgrade or sell it. Between waves, <b>Undo (Z)</b> reverses a tower change for free. Use Cannon on groups, Cryo to slow, and Tesla to hit several targets.</p>' +
  '<p><b>Swarm (S)</b> sends the same fleet closer together. Destroy <b>' + RULES.swarm.target + '</b> ships with one attack and lose no shields that wave to earn <b>' + RULES.swarm.bonus + ' extra credits</b>. Try a Cannon near a bend.</p>' +
  '<p>Every <b>' + state.weapon.charge + ' tower kills</b> charge an orbital strike. Drag it onto a group to slow time and aim. Tap or press <b>Q</b> for the leader.</p>' +
  '<p>Choose free <b>alien tech</b> after waves ' + RULES.drafts.map(d => d.wave).join(', ') + '. Check your picks when paused.</p>' +
  '<p>At half health the Mothership raises a barrier. You get a free strike. Tap <b>Break barrier</b> to punch through it.</p>' +
  '<p><b>1 to 4</b> pick towers. <b>Space</b> starts a wave or pauses play. <b>Esc</b> cancels placement.</p>',
  [['Got it', resume]])
byId('remix').onclick = () => workshop()
modal.oncancel = e => { if (ended()) e.preventDefault() }
modal.onclose = requestDraw
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.phase === 'running' && !modal.open) pause()
})
document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
  if (ended() && !modal.open) return
  enableAudio()
  if (modal.open) {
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

function step() {
  const charging = state.charge < state.weapon.charge
  const events = Game.tick(state, 1 / 60)
  if (events.length) {
    field.animate(events, state)
    if (events.some(e => e.kind === 'leak')) note(230, 0.25, 0.25)
    else if (events.some(e => e.kind === 'combo')) chime([523,784,1047])
    else if (charging && state.charge === state.weapon.charge) chime([659,988])
    else if (events.some(e => e.kind === 'pop')) {
      const scale = [392,440,523,587,659,784]
      note(scale[state.pops % scale.length],.11,1.25)
    }
    if (events.some(e => e.kind === 'leak' || e.kind === 'pop' || e.kind === 'barrier')) updateHud()
  }
  if (state.phase === 'ready') {
    stopDrag()
    saved = progress.checkpoint(state)
    if (state.wave > RULES.waves.length) progress.record(state.sector,0,state.wave)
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
  if (won && next) actions.unshift(['Play ' + RULES.sectors[next].name, () => newSector(next)])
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
      elapsed += dt * (drag?.aim ? .22 : speed)
      while (elapsed >= 1 / 60 && state.phase === 'running') {
        elapsed -= 1 / 60
        step()
      }
    } else elapsed = 0
    if (state.phase === 'running' && state.charge >= state.weapon.charge) {
      const count = Game.strikeTargets(state, drag?.aim).length
      const label = count ? '×' + count : 'Ready'
      if (byId('charge').textContent !== label) byId('charge').textContent = label
    }
  }
  if (state.blitz && state.phase === 'running') drawChain()
  updateBattleLabels()
  field.draw(state, drag ? drag.pad : selected ?? hover, drag?.ghost ? drag.type : choice,
    modal.open ? 0 : dt, aiming || !!drag?.aim, drag?.aim)
  if (!modal.open && (state.phase === 'running' || field.busy())) requestDraw()
  else last = null
}

new ResizeObserver(() => {
  field.resize()
  requestDraw()
}).observe(byId('board'))
field.resize()
setup()
