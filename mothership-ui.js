const byId = id => document.getElementById(id)
const stage = byId('stage')
const board = byId('board')
const canvas = byId('scene')
const field = battlefield(canvas, { emptyPads: false })
const pen = canvas.getContext('2d')

const TICK = 1 / Mothership.config.fps
const PADS = RULES.sectors[Mothership.config.sector].pads
const UFO_CFG = Mothership.config.ufo
const FLEET_TOTAL = Game.wavePlan(Mothership.config.wave, Mothership.config.sector)
  .reduce((sum, group) => sum + group.count, 0)
const TECH_MAP = Object.fromEntries(Mothership.techs.map(t => [t.id, t]))

const saucerSprite = surface(164, 100, c => {
  c.translate(82, 50)
  glow(c, 0, 8, 72, '#62f2ff55')
  mirrored(c, () => {
    shape(c, 'M28 -2L64 -17L76 -4L67 11L36 16Z', steel(c), ink, 3)
    shape(c, 'M44 -4L64 -11L68 -3L54 6Z', '#74f5ff', ink, 1.5)
    shape(c, 'M22 14L42 24L32 29L16 20Z', '#273a69', ink, 2.2)
  })
  oval(c, 0, 14, 54, 15, gradient(c, 4, 30, '#3e5388', '#151f42'), ink, 3)
  oval(c, 0, 7, 62, 16, gradient(c, -12, 22, '#f4fbff', '#8ea8d8', '#2c4170', '#141e3e'), ink, 3)
  oval(c, 0, 2, 46, 11, '#18264a', '#6bf4ff', 2.2)
  oval(c, 0, -10, 31, 22, gradient(c, -33, 8, '#e3ffff', '#5df4ff', '#7d56ff', '#1b2756'), ink, 3)
  oval(c, 0, -10, 24, 15, gradient(c, -26, 4, '#ffffffaa', '#70fbff88', '#52299e55'))
  shape(c, 'M-18 -18Q-8 -28 8 -26', null, '#ffffff', 3)
  oval(c, 0, 22, 20, 7, '#0d1834', '#6bf4ff', 2)
  oval(c, 0, 22, 12, 4, '#d9ffff')
  shape(c, 'M-56 9Q0 25 56 9', null, '#f074ff', 3)
})

let session
let mode = 'live'
let sharedPlan = null
let paused = false
let shownStatus = null
let speed = 1
let elapsed = 0
let animTime = 0
let lastNow = null
let resizing = true
let unitsPerPixel = 1
let ufoFlash = 0
let ufoJolt = 0
let callout = { text: '', until: 0 }
const sparks = []
const techBursts = []
const longRangePings = []

function cloneArt(source) {
  const copy = source.cloneNode()
  copy.getContext('2d').drawImage(source, 0, 0)
  copy.setAttribute('aria-hidden', 'true')
  return copy
}

function write(el, value) {
  const text = String(value)
  if (el.textContent !== text) el.textContent = text
}

function say(text, duration = 2.0) {
  callout = { text, until: animTime + duration }
}

function fullUrlForHash(hash) {
  try {
    return new URL(hash, location.href).href
  } catch {
    return 'mothership.html' + hash
  }
}

function describePlan(plan) {
  const switches = plan.orders.length
  const parts = [switches === 0 ? 'Ignore UFO' : switches === 1 ? '1 focus switch' : switches + ' focus switches']
  if (plan.tech && TECH_MAP[plan.tech]) parts.push(TECH_MAP[plan.tech].name)
  return parts.join(' · ')
}

function updateShareBox(plan) {
  const wrap = byId('shareWrap')
  if (!plan) {
    wrap.hidden = true
    return
  }
  const hash = Mothership.encode(plan)
  const href = fullUrlForHash(hash)
  const link = byId('shareHref')
  link.href = href
  byId('shareInput').value = href
  wrap.hidden = false
}

function syncReplayPanel() {
  const pill = byId('modePill')
  const desc = byId('replayDesc')
  const watchBtn = byId('watchReplayBtn')
  const selfBtn = byId('selfPlayBtn')
  const st = Mothership.status(session)

  if (mode === 'replay' && sharedPlan) {
    pill.textContent = 'Replay'
    pill.dataset.mode = 'replay'
    write(desc, describePlan(sharedPlan) + '. Watch the replay or try your own timing.')
    watchBtn.hidden = false
    watchBtn.textContent = st === 'ready' ? 'Watch replay' : 'Replay again'
    selfBtn.hidden = false
    updateShareBox(sharedPlan)
    return
  }

  pill.textContent = 'Live play'
  pill.dataset.mode = 'live'
  const hasRecorded = st === 'won' || st === 'lost' || session.plan.orders.length > 0 || session.plan.tech !== null
  if (hasRecorded) {
    write(desc, describePlan(session.plan) + '. Send this link to share your run.')
    watchBtn.hidden = !(st === 'won' || st === 'lost')
    watchBtn.textContent = 'Watch my replay'
    selfBtn.hidden = true
    updateShareBox(session.plan)
  } else {
    write(desc, 'Your replay records when you switch targets and which upgrade you choose.')
    watchBtn.hidden = true
    selfBtn.hidden = true
    updateShareBox(null)
  }
}

function clearOverlays() {
  byId('techModal').hidden = true
  byId('resultCard').hidden = true
}

function resetVisuals() {
  elapsed = 0
  paused = false
  shownStatus = null
  ufoFlash = 0
  ufoJolt = 0
  callout.until = 0
  sparks.length = 0
  techBursts.length = 0
  longRangePings.length = 0
  field.reset()
  clearOverlays()
  byId('shareFeedback').textContent = ''
}

function startFreshLive({ clearHash = false } = {}) {
  mode = 'live'
  sharedPlan = null
  session = Mothership.create(Mothership.emptyPlan(), { interactive: true })
  resetVisuals()
  if (clearHash && location.hash) {
    try { history.replaceState(null, '', location.pathname + location.search) } catch {}
  }
  syncReplayPanel()
  syncHud()
}

function loadReplayPlan(plan, { autoStart = false, updateHash = false } = {}) {
  mode = 'replay'
  sharedPlan = Mothership.decode(Mothership.encode(plan))
  session = Mothership.create(sharedPlan, { interactive: false })
  resetVisuals()
  if (updateHash) {
    const hash = Mothership.encode(sharedPlan)
    if (location.hash !== hash) {
      try { history.replaceState(null, '', hash) } catch {}
    }
  }
  syncReplayPanel()
  if (autoStart) {
    Mothership.start(session)
    say('Playing replay · ' + describePlan(sharedPlan), 2.4)
  }
  syncHud()
}

function go() {
  const st = Mothership.status(session)
  if (st === 'choosing') return
  if (st === 'running') {
    if (paused) resume()
    else pause()
    return
  }
  if (st === 'won' || st === 'lost') {
    if (mode === 'replay' && sharedPlan) loadReplayPlan(sharedPlan, { autoStart: true })
    else {
      startFreshLive({ clearHash: true })
      Mothership.start(session)
      say('Wave 8 underway · Watch the upper sky', 2.2)
    }
    return
  }
  Mothership.start(session)
  say(mode === 'replay' ? 'Playing replay · ' + describePlan(sharedPlan) : 'Wave 8 underway · Watch the upper sky', 2.2)
  syncHud()
}

function pause() {
  if (paused || Mothership.status(session) !== 'running') return
  paused = true
  const left = session.game.enemies.length + session.game.queue.length
  const actions = [['Resume', resume], ['Retry as self', () => startFreshLive({ clearHash: true })]]
  if (mode === 'replay' && sharedPlan) actions.push(['Restart replay', () => loadReplayPlan(sharedPlan, { autoStart: true })])
  openResultCard('Paused', 'Paused', left + ' ships left · ' + session.game.lives + '/' + RULES.lives + ' shields', '', 'Take a breath and resume when ready.', actions)
}

function resume() {
  if (!paused) return
  paused = false
  byId('resultCard').hidden = true
  syncHud()
}

function openTechModal() {
  const list = byId('techChoices')
  list.replaceChildren(...Mothership.techs.map((item, idx) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'techOption'
    button.dataset.tech = item.id
    button.style.setProperty('--tint', item.color)

    const text = document.createElement('span')
    text.className = 'techOptionText'
    const head = document.createElement('span')
    head.className = 'techOptionHead'
    const name = document.createElement('b')
    name.textContent = item.name
    const tag = document.createElement('span')
    tag.className = 'techTag'
    tag.textContent = item.tag
    head.append(name, tag)

    const detail = document.createElement('span')
    detail.className = 'techOptionDetail'
    detail.textContent = item.detail
    text.append(head, detail)

    const key = document.createElement('span')
    key.className = 'techKey'
    key.textContent = String(idx + 1)

    button.append(techIcon(item.id), text, key)
    button.onclick = () => pickTech(item.id)
    return button
  }))
  byId('techModal').hidden = false
  list.firstElementChild?.focus({ preventScroll: true })
}

function pickTech(id) {
  if (Mothership.status(session) !== 'choosing') return
  const events = Mothership.chooseTech(session, id)
  if (!events.length) return
  byId('techModal').hidden = true
  react(events)
  syncReplayPanel()
  syncHud()
}

function openResultCard(eyebrow, title, tally, impact, text, actions) {
  byId('manualReplay').hidden = true
  write(byId('copyResult'), '')
  write(byId('cardEyebrow'), eyebrow)
  write(byId('cardTitle'), title)
  write(byId('cardTally'), tally)
  byId('cardTally').hidden = !tally
  write(byId('cardImpact'), impact)
  byId('cardImpact').hidden = !impact
  write(byId('cardText'), text)
  byId('cardActions').replaceChildren(...actions.map(([label, action], idx) => {
    const isLink = typeof action === 'string'
    const el = document.createElement(isLink ? 'a' : 'button')
    el.textContent = label
    el.className = idx === 0 ? 'button primary' : 'button'
    if (isLink) el.href = action
    else {
      el.type = 'button'
      el.onclick = () => action(el)
    }
    return el
  }))
  byId('resultCard').hidden = false
  byId('cardActions').firstElementChild?.focus({ preventScroll: true })
}

function techImpactLine(res) {
  if (!res.tech || !TECH_MAP[res.tech]) return ''
  const name = TECH_MAP[res.tech].name
  const fx = res.techEffects
  if (res.tech === 'split') {
    return `${name} · ${fx.multiPulse} twin Pulse volleys and ${fx.chainJumps} Tesla jumps`
  }
  if (res.tech === 'winter') {
    return `${name} · ${fx.frostBlasts} wide Cryo blasts in ${res.afterKillSeconds.toFixed(1)}s`
  }
  return `${name} · ${fx.longRangeShots} shots beyond normal range`
}

function buildOutcomeCard() {
  const res = Mothership.result(session)
  const completedPlan = Mothership.decode(Mothership.encode(session.plan))
  const tally = `${res.shields}/${res.maxShields} shields · ${res.seconds.toFixed(1)}s · ` +
    (res.killed ? `UFO down at ${res.killedAt.toFixed(1)}s` : 'UFO escaped')
  const impact = techImpactLine(res)
  let eyebrow = mode === 'replay' ? 'Replay complete' : 'Encounter complete'
  let title
  let text

  if (!res.won) {
    title = 'Base shields fell'
    text = 'Diverting fire too long let lane ships overwhelm the reactor. Snap back to the lane whenever Speeders enter the bends.'
  } else if (res.perfect && res.killed) {
    title = 'Perfect salvage!'
    text = res.tech ? 'All 20 shields intact. Can you do it again with a different upgrade?' : 'All 20 shields intact. Try a new run and pick an upgrade when the ship falls.'
  } else if (res.killed) {
    title = res.lost + ' shields lost in the chase'
    text = res.firstLeak !== null && res.firstLeak < 1000
      ? 'Locking onto the UFO during the opening Speeder rush left the lane open. Break off to clear them, then finish the mothership.'
      : 'You salvaged the mothership, but staying off the lane too long cost shields. Shorter bursts keep the lane sealed.'
  } else if (res.divertedShots === 0) {
    title = 'Wave held · UFO ignored'
    text = 'Letting it pass cost you nothing. Next time, try switching targets to steal its tech.'
  } else {
    title = res.perfect ? 'Wave held · UFO escaped' : 'UFO escaped · ' + res.lost + ' shields lost'
    text = 'Try a second burst while the slower blue ships cross the map.'
  }

  const actions = [
    ['Retry as self', () => {
      startFreshLive({ clearHash: true })
      Mothership.start(session)
    }],
    ['Watch replay', () => loadReplayPlan(completedPlan, { autoStart: true, updateHash: true })],
    ['Copy replay link', async btn => {
      updateShareBox(completedPlan)
      const field = byId('manualReplay')
      field.value = byId('shareInput').value
      const copied = await Invite.copy(field, byId('copyResult'), 'Replay link copied!')
      if (copied && btn) {
        btn.textContent = 'Link copied!'
        setTimeout(() => { if (btn.isConnected) btn.textContent = 'Copy replay link' }, 1800)
      }
    }]
  ]

  openResultCard(eyebrow, title, tally, impact, text, actions)
}

function toggleFocus(target) {
  if (mode !== 'live' || paused || Mothership.status(session) !== 'running') return
  const next = target ?? (session.focusTarget === 'mothership' ? 'lane' : 'mothership')
  if (next !== session.focusTarget && Mothership.atOrderLimit(session)) {
    say('Order limit reached (' + Mothership.config.limits.orders + ' switches) · Holding ' + (session.focusTarget === 'mothership' ? 'mothership' : 'lane'), 2.6)
    syncHud()
    return
  }
  if (!Mothership.order(session, next)) return
  if (next === 'mothership') {
    say(Mothership.isDiverting(session) ? 'All towers locked on mothership · Lane unguarded!' : 'Intercept armed · Locks as UFO enters', 1.8)
  } else {
    say('Towers returned to lane defense', 1.5)
  }
  syncReplayPanel()
  syncHud()
}

function triggerTechVisuals(id) {
  const color = TECH_MAP[id]?.color || '#c1fb65'
  for (const { pad } of Mothership.config.towers) {
    const [x, y] = PADS[pad]
    techBursts.push({ x, y, color, id, age: 0, duration: id === 'scope' ? 1.8 : 1.15 })
  }
  say(TECH_MAP[id].name + ' online!', 2.5)
}

function spawnUfoKillEffects(x, y) {
  sparks.push({ kind: 'ufoKill', x, y, age: 0, duration: 1.45 })
  if (!reducedMotion.matches) {
    for (let i = 0; i < 24; i++) {
      const a = i * (Math.PI * 2 / 24) + (i % 3) * 0.08
      const spd = 65 + (i % 5) * 32
      sparks.push({
        kind: 'shard',
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        color: ['#67f3ff', '#f472ff', '#ffd35c', '#c1fb65'][i % 4],
        age: 0,
        duration: 0.9 + (i % 4) * 0.14
      })
    }
  }
}

function react(events) {
  const engineEvents = []
  for (const event of events) {
    if (event.kind === 'ufoTelegraph') {
      say('Incoming bonus mothership on the upper sky ridge!', 2.2)
    } else if (event.kind === 'ufoEnter') {
      say('Bonus mothership overhead · Tap UFO or Intercept to divert fire', 2.4)
    } else if (event.kind === 'ufoHit') {
      ufoFlash = 0.12
      ufoJolt = reducedMotion.matches ? 0 : 1
      sparks.push({
        kind: 'hit',
        x: event.x + (Math.random() - 0.5) * 26,
        y: event.y + (Math.random() - 0.5) * 14,
        age: 0,
        duration: 0.24
      })
    } else if (event.kind === 'ufoKill') {
      spawnUfoKillEffects(event.x, event.y)
      say('Bonus mothership destroyed! Alien salvage ready.', 2.6)
    } else if (event.kind === 'ufoEscape') {
      say('Bonus mothership exited Vega Rift · Holding lane', 2.0)
    } else if (event.kind === 'tech') {
      triggerTechVisuals(event.tech)
    } else {
      engineEvents.push(event)
      if (event.kind === 'shot' && session.tech === 'scope' && !event.from && event.target !== 'mothership') {
        const tower = session.game.towers[event.pad]
        if (tower) {
          const [px, py] = PADS[event.pad]
          const baseRange = RULES.towers[tower.type].range + 12 * (tower.level - 1)
          if (Math.hypot(event.x - px, event.y - py) > baseRange + 1) {
            longRangePings.push({ x: event.x, y: event.y, age: 0, duration: 0.34 })
          }
        }
      }
      if (event.kind === 'leak') {
        say('A lane ship slipped through to the reactor!', 1.8)
      }
    }
  }
  if (engineEvents.length) field.animate(engineEvents, session.game)
}

function syncHud() {
  const st = Mothership.status(session)
  const { game, ufo } = session
  const diverting = Mothership.isDiverting(session)
  const armed = st === 'running' && session.focusTarget === 'mothership' && !diverting

  if (st !== shownStatus) {
    stage.dataset.status = st
    if (st === 'choosing') openTechModal()
    else if (st === 'won' || st === 'lost') {
      if (mode === 'live') {
        const hash = Mothership.encode(session.plan)
        if (location.hash !== hash) {
          try { history.replaceState(null, '', hash) } catch {}
        }
      }
      syncReplayPanel()
      buildOutcomeCard()
    }
    shownStatus = st
  }

  stage.dataset.diverted = String(diverting || armed)
  write(byId('hudShields'), game.lives + '/' + RULES.lives)
  const left = st === 'ready' ? FLEET_TOTAL : game.enemies.length + game.queue.length
  write(byId('hudShips'), left)

  const ufoChip = byId('hudUfoChip')
  ufoChip.dataset.state = ufo.state
  let ufoText = 'Clear'
  if (ufo.state === 'telegraph') {
    const eta = Math.max(0, UFO_CFG.enterAt - session.frame * TICK)
    ufoText = eta.toFixed(1) + 's'
  } else if (ufo.state === 'active') {
    ufoText = ufo.hp + '/' + ufo.maxHp
  } else if (ufo.state === 'killed') {
    ufoText = 'Salvaged'
  } else if (ufo.state === 'escaped') {
    ufoText = 'Escaped'
  }
  write(byId('hudUfo'), ufoText)

  const techChip = byId('hudTechChip')
  if (session.tech && TECH_MAP[session.tech]) {
    if (techChip.dataset.tech !== session.tech) {
      techChip.dataset.tech = session.tech
      techChip.style.setProperty('--tech-tint', TECH_MAP[session.tech].color)
      byId('hudTechIcon').replaceChildren(techIcon(session.tech))
      write(byId('hudTechName'), TECH_MAP[session.tech].name)
    }
    techChip.hidden = false
  } else {
    techChip.hidden = true
    techChip.dataset.tech = ''
  }

  write(byId('hudFocus'), diverting ? 'DIVERTED' : armed ? 'Armed' : 'Lane')

  const focusBtn = byId('focusBtn')
  const orderLimited = Mothership.atOrderLimit(session)
  const canFocus = mode === 'live' && st === 'running' && !paused && ufo.state !== 'killed' && ufo.state !== 'escaped' && !orderLimited
  focusBtn.disabled = !canFocus
  focusBtn.setAttribute('aria-pressed', String(session.focusTarget === 'mothership'))
  const focusLabel = !canFocus
    ? (orderLimited ? 'Order limit (' + Mothership.config.limits.orders + ')' : mode === 'replay' ? 'Replay controls fire' : ufo.state === 'killed' ? 'UFO destroyed' : ufo.state === 'escaped' ? 'UFO escaped' : 'Intercept UFO')
    : session.focusTarget === 'mothership'
      ? 'Return to lane'
      : (ufo.state === 'active' ? 'Intercept UFO' : 'Arm intercept')
  write(byId('focusLabel'), focusLabel)

  const goBtn = byId('goBtn')
  goBtn.disabled = st === 'choosing'
  goBtn.classList.toggle('pausing', st === 'running' && !paused)
  const goLabel = st === 'ready'
    ? (mode === 'replay' ? 'Watch replay' : 'Start wave')
    : st === 'running'
      ? (paused ? 'Resume' : 'Pause')
      : st === 'choosing'
        ? 'Pick tech'
        : (mode === 'replay' ? 'Replay again' : 'Play again')
  write(byId('goLabel'), goLabel)
  write(byId('speedBtn'), speed + '×')
  write(byId('clock'), (session.frame * TICK).toFixed(1) + 's')

  let statusLine
  if (st === 'ready') {
    statusLine = mode === 'replay'
      ? 'Replay loaded (' + describePlan(sharedPlan) + ') · Press Watch replay'
      : 'Wave 8 ready · Press Start wave'
  } else if (st === 'choosing') {
    statusLine = 'Mothership down · Choose one captured alien tech'
  } else if (st === 'won' || st === 'lost') {
    statusLine = st === 'won'
      ? game.lives + '/' + RULES.lives + ' shields saved' + (ufo.state === 'killed' ? ' · Mothership salvaged' : '')
      : 'Base shields depleted'
  } else if (paused) {
    statusLine = 'Paused · ' + left + ' lane ships left'
  } else if (callout.until > animTime) {
    statusLine = callout.text
  } else if (orderLimited) {
    statusLine = 'Order limit (' + Mothership.config.limits.orders + ') reached · Holding ' + (session.focusTarget === 'mothership' ? 'mothership' : 'lane')
  } else if (diverting) {
    statusLine = 'Towers shooting UFO (' + ufo.hp + ' HP) · Lane unguarded'
  } else if (armed) {
    statusLine = 'Intercept armed · Locks as soon as mothership enters'
  } else if (ufo.state === 'active') {
    statusLine = 'UFO overhead (' + ufo.hp + ' HP) · Tap UFO or Intercept to divert fire'
  } else {
    statusLine = left + ' lane ships left' + (session.tech ? ' · ' + TECH_MAP[session.tech].name + ' active' : '')
  }
  write(byId('callout'), statusLine)
}

function drawCanvasLabel(text, x, y, color, size = 14) {
  const fontSize = Math.max(size, 11.5 * unitsPerPixel)
  pen.save()
  pen.font = '800 ' + fontSize + 'px Oxanium, sans-serif'
  pen.textAlign = 'center'
  const half = pen.measureText(text).width / 2
  const clampedX = Math.max(half + 10, Math.min(900 - half - 10, x))
  pen.lineWidth = 4
  pen.strokeStyle = ink
  pen.strokeText(text, clampedX, y)
  pen.fillStyle = color
  pen.fillText(text, clampedX, y)
  pen.restore()
}

function drawSkyRoute(sway) {
  const { ufo } = session
  if (ufo.state === 'killed' || ufo.state === 'escaped') return
  const c = pen
  const arc = new Path2D()
  const samples = 24
  for (let i = 0; i <= samples; i++) {
    const p = Mothership.position(i / samples)
    if (i === 0) arc.moveTo(p.x, p.y)
    else arc.lineTo(p.x, p.y)
  }
  c.save()
  c.globalAlpha = ufo.state === 'active' ? 0.52 : ufo.state === 'telegraph' ? 0.68 : 0.28
  c.setLineDash([10, 9])
  c.lineDashOffset = sway * 28
  shape(c, arc, null, ufo.state === 'telegraph' ? '#ffd35c' : '#67f3ff', 2.4)
  c.setLineDash([])

  if (ufo.state === 'telegraph') {
    const pulse = 0.65 + 0.35 * Math.sin(sway * 10)
    const eta = Math.max(0, UFO_CFG.enterAt - session.frame * TICK)
    c.globalAlpha = pulse
    softGlow(c, 868, UFO_CFG.y, 44, '#ffd35c88')
    shape(c, 'M882 ' + (UFO_CFG.y - 16) + 'L854 ' + UFO_CFG.y + 'L882 ' + (UFO_CFG.y + 16), null, '#ffd35c', 4.5)
    shape(c, 'M866 ' + (UFO_CFG.y - 11) + 'L845 ' + UFO_CFG.y + 'L866 ' + (UFO_CFG.y + 11), null, '#67f3ff', 3.2)
    c.globalAlpha = 1
    drawCanvasLabel('BONUS UFO ' + eta.toFixed(1) + 's', 782, UFO_CFG.y + 34, '#ffe99d', 14)
  } else if (Mothership.status(session) === 'ready') {
    c.globalAlpha = 0.72
    drawCanvasLabel('BONUS MOTHERSHIP ROUTE', 450, 32, '#9fefff', 12)
  }
  c.restore()
}

function drawDiversionFeedback(sway) {
  const { ufo } = session
  const diverting = Mothership.isDiverting(session)
  const armed = session.started && !session.done && session.focusTarget === 'mothership' && !diverting &&
    ufo.state !== 'killed' && ufo.state !== 'escaped'
  if (!diverting && !armed) return

  const c = pen
  c.save()
  for (const { pad } of Mothership.config.towers) {
    const [px, py] = PADS[pad]
    softGlow(c, px, py - 4, 62 + (reducedMotion.matches ? 0 : 4 * Math.sin(sway * 8)), '#ff914755')
    c.setLineDash([7, 6])
    c.lineDashOffset = -sway * 34
    oval(c, px, py, 50, 50, '#ff8e471a', '#ffaa55', 2.8)
    if (diverting) {
      c.globalAlpha = 0.72
      shape(c, `M${px} ${py - 10}L${ufo.x} ${ufo.y}`, null, '#ff9f58b8', 2.1)
      c.globalAlpha = 1
    }
  }
  c.setLineDash([])
  c.restore()
}

function drawMothership(sway) {
  const { ufo } = session
  if (ufo.state !== 'active') return
  const c = pen
  const still = reducedMotion.matches
  const bob = still ? 0 : Math.sin(sway * 4.2) * 3.2
  const joltX = ufoJolt > 0 && !still ? Math.sin(sway * 90) * 3.5 * ufoJolt : 0
  const x = ufo.x + joltX
  const y = ufo.y + bob
  const diverting = Mothership.isDiverting(session)

  c.save()

  const beamGrad = c.createLinearGradient(0, y + 18, 0, y + 88)
  beamGrad.addColorStop(0, diverting ? '#ff8be640' : '#65f5ff36')
  beamGrad.addColorStop(1, '#65f5ff00')
  shape(c, `M${x - 16} ${y + 20}L${x + 16} ${y + 20}L${x + 36} ${y + 84}L${x - 36} ${y + 84}Z`, beamGrad)

  oval(c, x, y + 54, 48, 10, '#060a1c66')
  softGlow(c, x, y, diverting ? 78 : 66, diverting ? '#ff6ee488' : '#5af2ff66')

  c.save()
  c.translate(x, y)
  if (!still) c.rotate(Math.sin(sway * 2.2) * 0.035)
  c.drawImage(saucerSprite, -74, -45, 148, 90)

  const lights = [-44, -29, -15, 0, 15, 29, 44]
  const activeIdx = still ? 3 : Math.floor(sway * 10) % lights.length
  for (let i = 0; i < lights.length; i++) {
    const lx = lights[i]
    const ly = 13 - (lx * lx) / 280
    const lit = i === activeIdx || (i + 3) % lights.length === activeIdx
    oval(c, lx, ly, lit ? 4.4 : 3.2, lit ? 3.5 : 2.5, lit ? '#fff8b8' : '#74f5ff', ink, 1.5)
  }

  if (ufoFlash > 0) {
    c.globalAlpha = Math.min(0.85, ufoFlash * 6.5)
    oval(c, 0, 2, 58, 19, '#fff7cf')
    oval(c, 0, -8, 28, 18, '#ffffff')
    c.globalAlpha = 1
  }

  if (ufo.chill > 0) {
    oval(c, 0, 2, 68, 30, '#60f3ff28', '#75f6ff', 2.4)
  }

  if (!still && ufo.hp < ufo.maxHp * 0.55) {
    const smokePhase = (sway * 5) % 1
    c.globalAlpha = 0.7 * (1 - smokePhase)
    oval(c, 22 + smokePhase * 28, -4 - smokePhase * 12, 6 + smokePhase * 6, 4 + smokePhase * 4, '#ff73b9')
    c.globalAlpha = 1
  }

  c.restore()

  if (diverting) {
    c.save()
    c.translate(x, y)
    if (!still) c.rotate(sway * 1.4)
    c.setLineDash([12, 10])
    oval(c, 0, 0, 56, 38, null, '#ffaa54', 3)
    c.setLineDash([])
    for (let i = 0; i < 4; i++) {
      shape(c, 'M-14 -45L0 -55L14 -45', null, '#ffe39d', 3.2)
      c.rotate(Math.PI / 2)
    }
    c.restore()
  }

  const barW = 92
  const barX = Math.max(12, Math.min(900 - barW - 12, x - barW / 2))
  const barY = y + 36
  const ratio = Math.max(0, ufo.hp / ufo.maxHp)
  c.fillStyle = ink
  c.fillRect(barX - 2, barY - 2, barW + 4, 10)
  c.fillStyle = '#243055'
  c.fillRect(barX, barY, barW, 6)
  c.fillStyle = diverting ? '#ff9f4d' : ratio < 0.35 ? '#ff6796' : '#67f3ff'
  c.fillRect(barX, barY, barW * ratio, 6)

  const cueY = barY + 21
  if (diverting) {
    drawCanvasLabel('LOCKED · ' + ufo.hp + ' HP', x, cueY, '#ffe28f', 13)
  } else if (mode === 'live' && session.focusTarget === 'lane' && ufo.progress < 0.35) {
    drawCanvasLabel('TAP TO INTERCEPT', x, cueY, '#aef8ff', 12.5)
  }
  c.restore()
}

function drawTechVisuals(dt) {
  const c = pen
  let keep = 0
  for (const burst of techBursts) {
    burst.age += dt
    if (burst.age >= burst.duration) continue
    techBursts[keep++] = burst
    const t = burst.age / burst.duration
    c.save()
    c.globalAlpha = 1 - t
    if (burst.id === 'scope') {
      const r = 155 + 24 * Math.min(1, t * 2.5)
      c.setLineDash([10, 7])
      oval(c, burst.x, burst.y, r, r, burst.color + '16', burst.color, 3)
      c.setLineDash([])
    } else {
      const r = 24 + 92 * Math.sqrt(t)
      oval(c, burst.x, burst.y, r, r, burst.color + '1a', burst.color, 4 * (1 - t))
    }
    c.restore()
  }
  techBursts.length = keep

  keep = 0
  for (const ping of longRangePings) {
    ping.age += dt
    if (ping.age >= ping.duration) continue
    longRangePings[keep++] = ping
    const t = ping.age / ping.duration
    c.save()
    c.globalAlpha = 1 - t
    const r = 10 + 18 * t
    oval(c, ping.x, ping.y, r, r, null, '#9fff6d', 2.4 * (1 - t))
    c.restore()
  }
  longRangePings.length = keep
}

function drawSparks(dt) {
  const c = pen
  let keep = 0
  for (const spark of sparks) {
    spark.age += dt
    if (spark.age >= spark.duration) continue
    sparks[keep++] = spark
    const t = spark.age / spark.duration
    c.save()
    c.globalAlpha = 1 - t
    if (spark.kind === 'hit') {
      const r = 8 + 20 * t
      softGlow(c, spark.x, spark.y, r, '#ffdf88cc')
      oval(c, spark.x, spark.y, r * 0.7, r * 0.7, null, '#fff8c8', 2.5 * (1 - t))
    } else if (spark.kind === 'ufoKill') {
      softGlow(c, spark.x, spark.y, 180 * (1 - t) + 12, '#9cf8ffaa')
      const colors = ['#ffffff', '#67f3ff', '#f472ff', '#ffd35c']
      for (let i = 0; i < colors.length; i++) {
        const r = (45 + i * 38) * Math.sqrt(t)
        oval(c, spark.x, spark.y, r, r * 0.62, null, colors[i], 6 * (1 - t))
      }
      drawCanvasLabel('SALVAGE CAPTURED!', Math.max(110, Math.min(790, spark.x)), Math.max(46, spark.y - 16 - (reducedMotion.matches ? 0 : 18 * t)), '#ffe88a', 19)
    } else if (spark.kind === 'shard') {
      const sx = spark.x + spark.vx * spark.age
      const sy = spark.y + spark.vy * spark.age + 95 * spark.age * spark.age
      c.translate(sx, sy)
      c.rotate(spark.age * 7)
      c.fillStyle = spark.color
      c.fillRect(-5, -2.5, 10, 5)
    }
    c.restore()
  }
  sparks.length = keep
}

function drawFrame(now) {
  requestAnimationFrame(drawFrame)
  if (resizing) {
    field.resize()
    unitsPerPixel = 900 / (canvas.clientWidth || 900)
    resizing = false
  }
  const dt = lastNow === null ? 0 : Math.min(0.1, Math.max(0, now - lastNow) / 1000)
  lastNow = now

  const st = Mothership.status(session)
  const liveDt = paused || st === 'choosing' ? 0 : dt
  if (st === 'running' && !paused) {
    elapsed += dt * speed
    while (elapsed >= TICK) {
      elapsed -= TICK
      const events = Mothership.step(session)
      if (events.length) react(events)
      if (Mothership.status(session) !== 'running') {
        elapsed = 0
        break
      }
    }
  }

  animTime += liveDt
  ufoFlash = Math.max(0, ufoFlash - dt)
  ufoJolt = Math.max(0, ufoJolt - dt * 5)
  const sway = reducedMotion.matches ? 0 : animTime

  field.draw(session.game, null, null, liveDt, false)
  drawSkyRoute(sway)
  drawDiversionFeedback(sway)
  drawMothership(sway)
  drawTechVisuals(dt)
  drawSparks(dt)
  syncHud()
}

function onBoardTap(event) {
  if (mode !== 'live' || paused || Mothership.status(session) !== 'running') return
  const rect = canvas.getBoundingClientRect()
  const x = (event.clientX - rect.left) / rect.width * 900
  const y = (event.clientY - rect.top) / rect.height * 576
  const { ufo } = session
  const hitUfo = ufo.state === 'active' && Math.hypot(x - ufo.x, y - ufo.y) <= UFO_CFG.hitRadius
  const hitTelegraph = ufo.state === 'telegraph' && x >= 760 && y <= 130
  if (hitUfo || hitTelegraph) {
    toggleFocus('mothership')
  } else if (session.focusTarget === 'mothership') {
    toggleFocus('lane')
  }
}

function loadFromHash() {
  const raw = location.hash
  byId('hashBanner').hidden = true
  if (!raw || raw === '#') {
    startFreshLive()
    return
  }
  try {
    const plan = Mothership.decode(raw)
    loadReplayPlan(plan, { autoStart: false })
  } catch (error) {
    write(byId('hashBannerText'), error.message)
    byId('hashBanner').hidden = false
    startFreshLive()
  }
}

canvas.addEventListener('click', onBoardTap)
byId('focusBtn').onclick = () => toggleFocus()
byId('goBtn').onclick = go
byId('speedBtn').onclick = () => { speed = speed === 1 ? 2 : 1; syncHud() }
byId('retryBtn').onclick = () => startFreshLive({ clearHash: true })
byId('watchReplayBtn').onclick = () => {
  const plan = mode === 'replay' && sharedPlan ? sharedPlan : session.plan
  loadReplayPlan(plan, { autoStart: true, updateHash: true })
}
byId('selfPlayBtn').onclick = () => startFreshLive({ clearHash: true })
byId('copyShareBtn').onclick = () => {
  Invite.copy(byId('shareInput'), byId('shareFeedback'), 'Replay link copied! Open it in any clean tab.')
}
byId('hashBannerDismiss').onclick = () => {
  byId('hashBanner').hidden = true
}

document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.('input,textarea')) return
  const st = Mothership.status(session)
  if (st === 'choosing') {
    const idx = { Digit1: 0, Digit2: 1, Digit3: 2 }[event.code]
    if (idx !== undefined && Mothership.techs[idx]) {
      event.preventDefault()
      pickTech(Mothership.techs[idx].id)
    }
    return
  }
  if (event.code === 'KeyF') {
    event.preventDefault()
    toggleFocus()
  } else if (event.code === 'KeyR') {
    startFreshLive({ clearHash: true })
  } else if (event.key === 'Escape') {
    pause()
  } else if (event.code === 'Space' && !event.target.closest?.('button,a')) {
    event.preventDefault()
    go()
  }
})

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})

window.addEventListener('hashchange', loadFromHash)
window.addEventListener('resize', () => paintSky(byId('sky')))
new ResizeObserver(() => { resizing = true }).observe(board)

for (const el of document.querySelectorAll('[data-art]')) {
  el.append(cloneArt(Art[el.dataset.art]))
}
byId('logo').append(cloneArt(Art.blue))
document.querySelector('link[rel=icon]').href = Art.boss.toDataURL()
field.setMap(Mothership.config.sector)
paintSky(byId('sky'))
loadFromHash()
requestAnimationFrame(drawFrame)
