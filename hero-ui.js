const byId = id => document.getElementById(id)
const board = byId('board')
const canvas = byId('scene')
const field = battlefield(canvas, { emptyPads: false })
const pen = canvas.getContext('2d')
const gold = '#ffd35c'
const pink = '#f48cff'
const tick = 1 / 60
const smallestText = 12
const fleetSize = Game.wavePlan(Drill.wave, 'vega').reduce((sum, group) => sum + group.count, 0)
const pose = { stride: 0, facing: -1, aim: 0, hold: 0, flash: 0 }
const sparks = []
let drill
let paused = false
let shown
let callout = { text: '', until: 0 }
let time = 0
let sway = 0
let last = null
let elapsed = 0
let speed = 1
let unitsPerPixel = 1
let zoom = 1
let resizing = true

function icon(type) {
  const copy = Art[type].cloneNode()
  copy.getContext('2d').drawImage(Art[type], 0, 0)
  copy.setAttribute('aria-hidden', 'true')
  return copy
}

function write(element, value) {
  const text = String(value)
  if (element.textContent !== text) element.textContent = text
}

function say(text, seconds = 1.6) {
  callout = { text, until: time + seconds }
}

function reset(setup = drill.setup) {
  drill = Drill.create(setup)
  paused = false
  elapsed = 0
  shown = null
  sparks.length = 0
  callout.until = 0
  Object.assign(pose, { stride: 0, facing: -1, aim: 0, hold: 0, flash: 0 })
  field.reset()
  byId('rank').classList.remove('promoted')
  const hash = Drill.hash(drill.setup)
  if (location.hash !== hash) {
    try { history.replaceState(null, '', hash) } catch {}
  }
  byId('shareLink').value = Invite.home + 'hero.html' + hash
  byId('shareLink').hidden = true
  byId('feedback').textContent = ''
  closeCard()
}

function retry() {
  reset()
}

function change(patch) {
  reset({ ...drill.setup, ...patch })
}

function go() {
  const status = Drill.status(drill)
  if (status === 'running') return paused ? resume() : pause()
  if (status !== 'ready') reset()
  Drill.start(drill)
  say(drill.hero ? 'Wave 5 · Move your soldier any time' : 'Wave 5 · Tesla only', 2)
  byId('stage').scrollIntoView({ block: 'nearest' })
}

function pause() {
  if (paused || Drill.status(drill) !== 'running') return
  paused = true
  const { game } = drill
  openCard('Paused', (game.enemies.length + game.queue.length) + ' ships left · ' + game.lives + ' shields',
    [['Resume', resume], ['Retry', retry], ['Back to campaign', 'index.html']])
}

function resume() {
  paused = false
  closeCard()
}

function openCard(title, text, actions, tally = '') {
  write(byId('cardTitle'), title)
  write(byId('cardTally'), tally)
  byId('cardTally').hidden = !tally
  write(byId('cardText'), text)
  byId('cardActions').replaceChildren(...actions.map(([label, action], i) => {
    const link = typeof action === 'string'
    const button = document.createElement(link ? 'a' : 'button')
    button.textContent = label
    button.className = i ? 'button' : 'button primary'
    if (link) button.href = action
    else button.onclick = action
    return button
  }))
  byId('card').hidden = false
  byId('cardActions').firstChild.focus({ preventScroll: true })
}

function closeCard() {
  byId('card').hidden = true
}

function lossTip(share, blinkHits) {
  const { hero, setup } = drill
  if (setup.blinks === 1) {
    if (share < 50) {
      return (share ? 'Your Tesla was rallied only ' + share + '% of the wave. ' : 'Your soldier never rallied the Tesla. ') +
        'Keep the Tesla inside the gold ring so it fires faster.'
    }
    if (blinkHits < 3) {
      return 'The Tesla was rallied, but your soldier hit the Blink only ' + blinkHits + ' times. ' +
        'Stand where the ring also covers the road before the warp.'
    }
    return 'So close. Reach the bend beside the Tesla a little sooner.'
  }
  if (!hero.rank) {
    return 'Your Private made ' + hero.kills + ' of ' + Drill.promotionKills + ' kills toward Sergeant. ' +
      setup.blinks + ' Blinks are hard to stop without the wider ring.'
  }
  return 'Your Sergeant hit Blinks ' + blinkHits + ' times. ' +
    (setup.blinks === 2 ? 'Try a different spot for when the Blinks arrive.' : 'Three Blinks may need you to move during the wave.')
}

function verdict() {
  const { hero, setup, escaped, hits, rallied, time: span, game } = drill
  const share = span ? Math.round(100 * rallied / span) : 0
  const blinkHits = hits.blink || 0
  const lostShields = RULES.lives - game.lives
  const tally = lostShields
    ? game.lives + ' of ' + RULES.lives + ' shields saved · ' + lostShields + ' lost'
    : 'All ' + RULES.lives + ' shields saved'
  const more = setup.blinks < Drill.maxBlinks && ['Add a Blink', () => change({ blinks: setup.blinks + 1 })]
  if (Drill.status(drill) === 'perfect') {
    const text = !setup.blinks ? 'Stock wave 5 never gets past this Tesla. Add a Blink to make it interesting.'
      : !hero ? 'The Tesla held on its own.'
      : 'Tesla rallied ' + share + '% of the wave. Your soldier hit Blinks ' + blinkHits + ' times' +
        (hero.rank ? ' and made Sergeant.' : '.') + (more ? '' : ' That was the hardest drill.')
    return ['Perfect defense!', text, more ? [more, ['Retry', retry]] : [['Retry', retry]], tally]
  }
  const through = Object.values(escaped).reduce((sum, n) => sum + n, 0)
  const title = escaped.blink === through
    ? (through === 1 ? 'A Blink got through' : through + ' Blinks got through')
    : through + ' ships got through'
  if (!hero) {
    const text = through === 1
      ? 'It warped past the Tesla’s reach. Bring your soldier and stop it.'
      : 'They warped past the Tesla’s reach. Bring your soldier and stop them.'
    return [title, text, [['Add soldier', () => change({ hero: true })], ['Retry', retry]], tally]
  }
  return [title, lossTip(share, blinkHits), [['Retry', retry], ['Tesla only', () => change({ hero: false })]], tally]
}

function show() {
  const status = Drill.status(drill)
  const { game, hero, setup } = drill
  if (status !== shown) {
    const finished = status === 'perfect' || status === 'leaked'
    if (finished) openCard(...verdict())
    byId('stage').dataset.status = status
    shown = status
  }
  write(byId('lives'), game.lives)
  const left = status === 'ready' ? fleetSize + setup.blinks : game.enemies.length + game.queue.length
  write(byId('left'), left)
  const rank = byId('rank')
  rank.hidden = !hero
  if (hero) write(rank, hero.rank ? '★ ' + Drill.ranks[1].name : Drill.ranks[0].name + ' · ' + hero.kills + '/' + Drill.promotionKills)
  let message = status === 'perfect' ? 'Perfect defense!'
    : status === 'leaked' ? game.waveDamage + ' shields lost'
    : status === 'running' ? (paused ? 'Paused' : left + ' ships left')
    : !hero ? 'Tesla only · Press Start wave'
    : hero.target ? 'On the move…' : 'Tap the map to move your soldier'
  if (callout.until > time && status === 'running' && !paused) message = callout.text
  write(byId('score'), message)
  write(byId('go').lastChild, status === 'ready' ? 'Start wave' : status === 'running' ? (paused ? 'Resume' : 'Pause') : 'Play again')
  byId('go').classList.toggle('pausing', status === 'running' && !paused)
  write(byId('speed'), speed + '×')
  const locked = status === 'running'
  byId('withHero').disabled = byId('noHero').disabled = locked
  byId('withHero').setAttribute('aria-pressed', setup.hero)
  byId('noHero').setAttribute('aria-pressed', !setup.hero)
  write(byId('blinks'), setup.blinks)
  byId('fewer').disabled = locked || setup.blinks === 0
  byId('more').disabled = locked || setup.blinks === Drill.maxBlinks
}

function react(events) {
  const engine = []
  for (const event of events) {
    if (event.kind === 'bolt') bolt(event)
    else if (event.kind === 'promote') {
      sparks.push({ kind: 'promote', x: event.x, y: event.y, age: 0, duration: 1.8 })
      byId('rank').classList.add('promoted')
      say('Sergeant! Wider ring, harder hits', 2.6)
    } else {
      engine.push(event)
      if (event.kind === 'warp') say('Blink warped up the climb!')
      if (event.kind === 'leak' && event.type === 'blink') say('A Blink reached the base')
    }
  }
  if (engine.length) field.animate(engine, drill.game)
}

function bolt({ x, y }) {
  const hero = drill.hero
  pose.facing = x < hero.x ? -1 : 1
  pose.aim = Math.max(-1.1, Math.min(1.1, Math.atan2(y - (hero.y - 33 * zoom), Math.abs(x - hero.x))))
  pose.hold = .5
  pose.flash = .08
  const reach = 30
  sparks.push({
    kind: 'bolt', x, y, age: 0, duration: .16,
    from: {
      x: hero.x + pose.facing * (3 + Math.cos(pose.aim) * reach) * zoom,
      y: hero.y + (Math.sin(pose.aim) * reach - 33) * zoom
    }
  })
}

function animate(dt) {
  const hero = drill.hero
  if (!hero) return
  pose.hold = Math.max(0, pose.hold - dt)
  pose.flash = Math.max(0, pose.flash - dt)
  if (hero.target) {
    pose.stride += dt * 13
    if (!pose.hold && Math.abs(hero.target[0] - hero.x) > 2) pose.facing = Math.sign(hero.target[0] - hero.x)
  } else pose.stride = 0
  if (!pose.hold) pose.aim *= Math.max(0, 1 - dt * 6)
}

function textSize(size) {
  return Math.max(size, smallestText * unitsPerPixel)
}

function label(text, x, y, color, size = 17) {
  const c = pen
  c.font = '800 ' + textSize(size) + 'px Oxanium, sans-serif'
  c.textAlign = 'center'
  c.lineWidth = 4 * zoom
  c.strokeStyle = ink
  c.strokeText(text, x, y)
  c.fillStyle = color
  c.fillText(text, x, y)
}

function drawWarp() {
  const c = pen
  const [x1, y1] = Drill.warp.from, [x2, y2] = Drill.warp.to
  const mid = (y1 + y2) / 2
  c.save()
  c.globalAlpha = .72 + .18 * Math.sin(sway * 3)
  const arc = new Path2D()
  arc.moveTo(x1, y1)
  arc.quadraticCurveTo(x1 + 74, mid, x2, y2 + 10)
  c.setLineDash([8, 7])
  c.lineDashOffset = -sway * 26
  shape(c, arc, null, pink, 3 * zoom)
  c.setLineDash([])
  shape(c, 'M' + (x2 - 9) + ' ' + (y2 + 20) + 'L' + x2 + ' ' + (y2 + 8) + 'L' + (x2 + 10) + ' ' + (y2 + 18), null, pink, 3 * zoom)
  oval(c, x1, y1, 11, 6, '#f48cff30', pink, 2)
  oval(c, x2, y2, 15, 8, '#f48cff30', pink, 2)
  const size = textSize(14)
  label('BLINK WARP', x1 + 44 + 3 * size, mid + 6, '#ffc9ff', 14)
  c.restore()
}

function drawTeslaCue() {
  const c = pen
  const [x, y] = Game.sector(drill.game).pads[Drill.tesla.pad]
  c.save()
  c.globalAlpha = .6 + .2 * Math.sin(sway * 2.5)
  c.setLineDash([6, 8])
  c.lineDashOffset = -sway * 12
  oval(c, x, y - 4, 62, 62, null, gold, 2 * zoom)
  c.setLineDash([])
  label('RALLY ME', x, y - 44 - textSize(13), '#ffe9a8', 13)
  c.restore()
}

function drawRing(hero) {
  const c = pen
  const r = Drill.ring(hero)
  oval(c, hero.x, hero.y, r, r, '#ffd35c17')
  c.setLineDash([12, 9])
  c.lineDashOffset = -sway * 18
  oval(c, hero.x, hero.y, r, r, null, '#ffd35cd0', 2.4 * zoom)
  c.setLineDash([])
  if (hero.rank) oval(c, hero.x, hero.y, r + 6, r + 6, null, '#ffd35c60', 1.6 * zoom)
  const pads = Game.sector(drill.game).pads
  for (const pad of Drill.rallied(drill)) {
    const [x, y] = pads[pad]
    softGlow(c, x, y - 8, 66 + 5 * Math.sin(sway * 7), '#ffd35c70')
    c.setLineDash([4 * zoom, 6 * zoom])
    c.lineDashOffset = -sway * 30
    shape(c, 'M' + hero.x + ' ' + (hero.y - 30 * zoom) + 'L' + x + ' ' + (y - 24), null, '#ffd35caa', 2.2 * zoom)
    c.setLineDash([])
    label('RALLY ×' + Drill.ranks[hero.rank].rally, x, y - 44 - textSize(15), gold, 15)
  }
  if (hero.target) {
    const [x, y] = hero.target
    const bounce = Math.abs(Math.sin(sway * 5)) * 5
    oval(c, x, y, 14, 5.5, '#ffd35c22', gold, 2 * zoom)
    shape(c, 'M' + (x - 7) + ' ' + (y - 20 - bounce) + 'L' + x + ' ' + (y - 11 - bounce) + 'L' + (x + 7) + ' ' + (y - 20 - bounce), null, gold, 3 * zoom)
  }
}

function drawSoldier(hero) {
  const c = pen
  const walking = !!hero.target
  const swing = walking ? Math.sin(pose.stride) : 0
  const bob = walking ? Math.abs(Math.cos(pose.stride)) * 2.4 : Math.sin(sway * 2.2) * .7
  const sergeant = hero.rank > 0
  const trim = sergeant ? gold : '#b6ff5c'
  c.save()
  c.translate(hero.x, hero.y)
  c.scale(zoom, zoom)
  softGlow(c, 0, -28, 38, '#ffd35c38')
  oval(c, 0, 0, 20, 7, '#060a1ca8', gold, 2)
  c.scale(pose.facing, 1)
  leg(-4, -swing * 6)
  leg(5, swing * 6)
  c.translate(0, -bob)
  shape(c, 'M-18 -39H-7V-21H-18Z', gradient(c, -39, -21, '#41598a', '#1b2747'), ink, 2.5)
  shape(c, 'M-14 -39L-17 -52', null, ink, 2.5)
  oval(c, -17, -53, 2.6, 2.6, Math.sin(sway * 5) >= 0 ? '#ff6b8b' : '#5a2440')
  shape(c, 'M-11 -41Q0 -45 11 -41L13 -22Q0 -16 -13 -22Z', gradient(c, -45, -16, '#f2faff', '#91aacf', '#334973'), ink, 2.6)
  shape(c, 'M-8 -32H9', null, trim, 3)
  shape(c, 'M-12 -22Q0 -17 12 -22', null, ink, 3)
  if (sergeant) for (const y of [-38, -34]) shape(c, 'M-11 ' + y + 'l4 3l4 -3', null, gold, 2.2)
  oval(c, 1, -51, 10.5, 10, gradient(c, -61, -41, '#e9f4ff', '#7790bd', '#26365e'), ink, 2.6)
  shape(c, 'M1 -54H11Q13 -50 10 -47H1Z', gradient(c, -54, -47, '#effeff', '#4cefff'), ink, 1.8)
  if (sergeant) shape(c, 'M-7 -61L1 -65L9 -61', null, gold, 3)
  c.save()
  c.translate(3, -33)
  c.rotate(pose.aim)
  const rifle = new Path2D()
  rifle.roundRect(-5, -3.5, 30, 7, 2.5)
  shape(c, rifle, gradient(c, -4, 4, '#e8f4ff', '#5d7299', '#1d2a4a'), ink, 2.2)
  shape(c, 'M1 0H19', null, trim, 2)
  shape(c, 'M5 3L3 9', null, ink, 3.5)
  if (pose.flash > 0) {
    softGlow(c, 30, 0, 14, '#fff3a8')
    shape(c, 'M26 0L37 -5L34 0L37 5Z', '#fff8c8')
  }
  c.restore()
  c.restore()

  function leg(hip, stride) {
    const path = 'M' + hip + ' -22L' + (hip + stride) + ' -3'
    shape(c, path, null, ink, 7.5)
    shape(c, path, null, '#4b6490', 4)
    oval(c, hip + stride + 2, -2.5, 5, 3, '#1a2440', ink, 2)
  }
}

function drawPromotion(spark, t) {
  const c = pen
  const still = reducedMotion.matches
  c.globalAlpha = .3 * Math.max(0, 1 - t * 3)
  c.fillStyle = gold
  c.fillRect(0, 0, 900, 576)
  c.globalAlpha = 1 - t
  const y = spark.y - 30 * zoom
  if (!still) {
    for (let i = 0; i < 3; i++) {
      const r = (40 + i * 34) * Math.sqrt(t) + 12
      oval(c, spark.x, y, r, r, null, i === 1 ? '#fff' : gold, 5 * (1 - t))
    }
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI / 5 + t
      const d = 30 + 120 * Math.sqrt(t)
      label('★', spark.x + Math.cos(angle) * d, y + Math.sin(angle) * d + 6, i % 2 ? '#fff6c8' : gold, 16)
    }
  } else softGlow(c, spark.x, y, 90, '#ffd35c80')
  const size = textSize(26)
  const rise = still ? 0 : 30 * t
  const above = spark.y - 96 * zoom - rise
  label(Drill.ranks[1].name.toUpperCase() + '!', spark.x, above > 100 + size ? above : spark.y + 14 * zoom + size + rise, gold, 26)
}

function drawSparks(dt) {
  const c = pen
  let keep = 0
  for (const spark of sparks) {
    spark.age += dt
    if (spark.age >= spark.duration) continue
    sparks[keep++] = spark
    const t = spark.age / spark.duration
    c.globalAlpha = 1 - t
    if (spark.kind === 'bolt') {
      const path = 'M' + spark.from.x + ' ' + spark.from.y + 'L' + spark.x + ' ' + spark.y
      shape(c, path, null, '#ffd35c99', (6 * (1 - t) + 1) * zoom)
      shape(c, path, null, '#fff', 1.6 * zoom)
      softGlow(c, spark.x, spark.y, 14, '#ffe58ccc')
    } else drawPromotion(spark, t)
  }
  sparks.length = keep
  c.globalAlpha = 1
}

function frame(now) {
  requestAnimationFrame(frame)
  if (resizing) {
    field.resize()
    unitsPerPixel = 900 / (canvas.clientWidth || 900)
    zoom = Math.min(1.6, Math.max(1, unitsPerPixel / 1.4))
    resizing = false
  }
  const dt = last === null ? 0 : Math.min(.1, Math.max(0, now - last) / 1000)
  last = now
  const live = paused ? 0 : dt
  if (!paused) {
    elapsed += dt * speed
    while (elapsed >= tick) {
      elapsed -= tick
      react(Drill.step(drill, tick))
    }
  }
  time += live
  sway = reducedMotion.matches ? 0 : time
  animate(live * speed)
  const status = Drill.status(drill)
  field.draw(drill.game, status === 'ready' ? Drill.tesla.pad : null, null, live, false)
  if (drill.setup.blinks) drawWarp()
  if (drill.hero) {
    if (status === 'ready' && !Drill.rallied(drill).length) drawTeslaCue()
    drawRing(drill.hero)
    drawSoldier(drill.hero)
  }
  drawSparks(live)
  show()
}

canvas.addEventListener('click', event => {
  if (paused || !drill.hero) return
  const rect = canvas.getBoundingClientRect()
  Drill.command(drill, (event.clientX - rect.left) / rect.width * 900, (event.clientY - rect.top) / rect.height * 576)
})
byId('go').onclick = go
byId('retry').onclick = retry
byId('speed').onclick = () => { speed = speed === 1 ? 2 : 1 }
byId('withHero').onclick = () => change({ hero: true })
byId('noHero').onclick = () => change({ hero: false })
byId('fewer').onclick = () => change({ blinks: drill.setup.blinks - 1 })
byId('more').onclick = () => change({ blinks: drill.setup.blinks + 1 })
byId('share').onclick = () => Invite.copy(byId('shareLink'), byId('feedback'), 'Link copied! Send it to a friend.')
document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.('input,textarea')) return
  if (event.code === 'KeyR') retry()
  if (event.key === 'Escape') pause()
  if (event.code === 'Space' && !event.target.closest?.('button,a')) {
    event.preventDefault()
    go()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('hashchange', () => {
  const next = Drill.read(location.hash)
  if (Drill.hash(next) !== Drill.hash(drill.setup)) reset(next)
})
window.addEventListener('resize', () => paintSky(byId('sky')))
new ResizeObserver(() => { resizing = true }).observe(board)
for (const element of document.querySelectorAll('[data-art]')) element.append(icon(element.dataset.art))
byId('logo').append(Art.blue)
document.querySelector('link[rel=icon]').href = Art.red.toDataURL()
field.setMap('vega')
paintSky(byId('sky'))
reset(Drill.read(location.hash))
requestAnimationFrame(frame)
