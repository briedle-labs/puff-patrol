(() => {
  const byId = id => document.getElementById(id)
  const board = byId('board')
  const canvas = byId('scene')
  const field = battlefield(canvas, { emptyPads: false })
  const pen = canvas.getContext('2d')
  const gold = '#ffd35c'
  const pink = '#f48cff'
  const cyan = '#8fe3ff'
  const tick = 1 / 60
  const smallestText = 12
  const general = Command.ranks.length - 1
  const ownKinds = new Set(['bolt', 'promote', 'barrage', 'wave', 'cleared', 'won', 'lost'])
  const hints = [
    'Stand where towers fight. Their kills in your ring earn merit.',
    'Fast Raiders. Keep a tower inside your ring as they pass.',
    'Heavy hulls lead a red swarm. Save fire support for the swarm.',
    'Blinks warp up the middle climb. Cover where they land.',
    'Shadow the Mothership. Call fire when its barrier rises.'
  ]
  const labels = { damage: 'Rifle damage', interval: 'Shot every', ring: 'Ring', local: 'Rally in ring', global: 'Towers outside ring' }
  const pose = { stride: 0, facing: -1, aim: 0, hold: 0, flash: 0 }
  const sparks = []
  const shared = { plan: null, broken: false, result: null }
  let run = Command.create({})
  let started = false
  let paused = false
  let speed = 1
  let shownCard = null
  let shownCareer = null
  let lastLeak = null
  let callout = { text: '', until: 0 }
  let time = 0, sway = 0, last = null, elapsed = 0, shake = 0
  let unitsPerPixel = 1, zoom = 1, resizing = true

  const badgeSize = 32
  const badges = Command.ranks.map((_, rank) => surface(badgeSize, badgeSize, c => {
    c.translate(badgeSize / 2, badgeSize / 2)
    insignia(c, rank, rank === general ? '#ffe27a' : gold)
  }))

  function write(element, value) {
    const text = String(value)
    if (element.textContent !== text) element.textContent = text
  }

  function say(text, seconds = 1.8) {
    callout = { text, until: time + seconds }
  }

  function badge(rank) {
    const copy = badges[rank].cloneNode()
    copy.getContext('2d').drawImage(badges[rank], 0, 0)
    copy.setAttribute('aria-hidden', 'true')
    return copy
  }

  function link(plan) {
    const base = location.protocol.startsWith('http') ? location.href : Invite.home
    return new URL('command.html', base).href.replace(/#.*$/, '') + Command.encode(plan)
  }

  function begin(next, start = true) {
    run = next
    started = start
    paused = false
    elapsed = 0
    shownCard = undefined
    lastLeak = null
    sparks.length = 0
    callout.until = 0
    shake = 0
    board.style.translate = ''
    Object.assign(pose, { stride: 0, facing: -1, aim: 0, hold: 0, flash: 0 })
    field.reset()
    byId('shareLink').hidden = true
    byId('feedback').textContent = ''
    if (start) say(run.replay ? 'Replay · tap the map to take command' : 'Wave ' + run.wave + ' · ' + hints[run.wave - 1], 3)
  }

  const fresh = () => begin(Command.create({}))
  const watch = () => begin(Command.create(shared.plan))
  const retry = () => started && begin(Command.retry(run))

  function go() {
    if (!started) return fresh()
    if (Command.over(run)) return fresh()
    if (Command.pending(run) !== null) return
    paused = !paused
  }

  function pause() {
    if (started && !Command.over(run)) paused = true
  }

  function act() {
    if (!started || paused || Command.pending(run) !== null || Command.over(run)) return
    if (!Command.canRecord(run)) return say('Order limit reached. Pause to retry or restart.')
    const wasReplay = run.replay
    if (run.phase === 'deploy') {
      if (Command.order(run, 'send')) say('Wave ' + run.wave + ' · ' + Command.waves[run.wave - 1].name + ' inbound')
    } else if (Command.order(run, 'barrage')) say(Command.kit(run).strike.air ? 'Air strike inbound!' : 'Barrage inbound!', 1.2)
    else {
      const k = Command.kit(run)
      say(!k.strike ? 'Fire support unlocks at Corporal'
        : !Command.ready(run) ? (run.game.weapon.charge - run.game.charge) + ' more kills to charge'
        : 'No ships in range yet')
    }
    if (wasReplay && !run.replay) say('You have command', 1.6)
  }

  function choose(id) {
    if (Command.choose(run, id)) say(Command.skills[id].name + ' · ' + Command.skills[id].text, 3)
  }

  function share(notice = byId('feedback'), field = byId('shareLink')) {
    field.value = started ? link(run.plan) : link({})
    Invite.copy(field, notice, 'Link copied. It replays your orders on any browser.')
  }

  function format(key, value) {
    if (key === 'interval') return value.toFixed(2).replace(/0$/, '') + ' s'
    if (key === 'local' || key === 'global') return '×' + +value.toFixed(2)
    return String(+value.toFixed(1))
  }

  function preview(id) {
    const now = Command.kit(run)
    const next = Command.outfit(run.rank, [...Command.chosen(run), id])
    const lines = Object.keys(labels).filter(key => now[key] !== next[key])
      .map(key => labels[key] + ' ' + format(key, now[key]) + ' → ' + format(key, next[key]))
    if (next.pierces && !now.pierces) lines.push('Pierces armor')
    return lines.join(' · ')
  }

  function tip() {
    const { rank, merit, wave } = run
    if (lastLeak === 'boss') return 'The Mothership reached the base. Shadow it and call fire support when its barrier rises.'
    if (rank < 2) return 'You earned ' + merit + ' merit. Cover a tower and the road with your ring so both the tower and your rifle earn merit.'
    if (wave === 5 && lastLeak === 'blink') return 'Blinks broke through. Save an air strike for the first group, then follow the Mothership.'
    if (wave === 4) return 'Blinks warp from the bottom of the middle climb to its top. Stand where they land.'
    return 'Keep towers in your ring and call fire support when ships bunch together.'
  }

  function summary() {
    const picks = Command.chosen(run).map(id => Command.skills[id].name)
    return [picks.join(' → ') || 'No skills picked', run.barrages + ' support strikes', run.kills + ' personal kills', run.merit + ' merit'].join(' · ')
  }

  function strip() {
    return run.history.map(h => 'W' + h.wave + ' ' + h.shields).join('  ')
  }

  function cardFor(run, started, paused, shared) {
    if (!started) {
      if (shared.plan) {
        const r = shared.result
        return {
          key: 'shared', title: 'Orders received',
          tally: (r.outcome === 'won' ? 'Won as ' : 'Fell on wave ' + r.wave + ' as ') + r.rank + ' · ' + r.shields + ' of ' + RULES.lives + ' shields',
          text: (r.skills.map(id => Command.skills[id].name).join(' → ') || 'No skills picked') + ' · ' + r.orders + ' orders. Watch them play out, or take the field yourself.',
          actions: [['Watch replay', watch], ['Play it yourself', fresh]]
        }
      }
      return {
        key: 'brief', title: shared.broken ? 'That link didn’t load' : 'Field command',
        text: shared.broken ? 'It may be cut off or from another version. Start a fresh mission instead.'
          : 'Five waves. Tap the map to move your soldier. Your rifle and the towers in your ring earn merit. Promotions unlock fire support and two lasting choices.',
        actions: [['Start mission', fresh], ['Missions', 'missions.html']]
      }
    }
    const tier = Command.pending(run)
    if (tier !== null) {
      return {
        key: 'pick' + tier, title: Command.ranks[run.rank].name + '!',
        text: (tier ? 'Pick a rally order.' : 'Pick a doctrine.') + ' It lasts the whole mission.',
        picks: Command.tiers[tier], actions: []
      }
    }
    if (run.phase === 'won') {
      return {
        key: 'won', title: run.rank === general ? 'Mission complete, General!' : 'Mission complete',
        tally: Command.ranks[run.rank].name + ' · ' + run.game.lives + ' of ' + RULES.lives + ' shields saved',
        text: summary() + '\n' + strip(),
        actions: [['Copy replay link', () => share(byId('cardNote'), byId('cardLink'))], ['Play again', fresh], ['Missions', 'missions.html']],
        share: true
      }
    }
    if (run.phase === 'lost') {
      return {
        key: 'lost', title: 'The base fell on wave ' + run.wave,
        tally: Command.ranks[run.rank].name + ' · ' + run.merit + ' merit',
        text: tip(),
        actions: [['Retry wave ' + run.wave, retry], ['Restart mission', fresh], ['Copy replay link', () => share(byId('cardNote'), byId('cardLink'))]],
        share: true
      }
    }
    if (paused) {
      const { game } = run
      return {
        key: 'pause', title: 'Paused',
        text: 'Wave ' + run.wave + ' · ' + (game.enemies.length + game.queue.length) + ' ships left · ' + game.lives + ' shields · ' + Command.ranks[run.rank].name,
        actions: [['Resume', go], ['Retry wave ' + run.wave, retry], ['Restart mission', fresh], ['Missions', 'missions.html']]
      }
    }
    return null
  }

  function showCard() {
    const spec = cardFor(run, started, paused, shared)
    const key = spec && spec.key
    if (key === shownCard) return
    shownCard = key
    byId('card').hidden = !spec
    if (!spec) return
    byId('card').dataset.card = spec.key
    write(byId('cardTitle'), spec.title)
    write(byId('cardTally'), spec.tally || '')
    byId('cardTally').hidden = !spec.tally
    write(byId('cardText'), spec.text)
    byId('cardPicks').replaceChildren(...(spec.picks || []).map((id, i) => {
      const button = document.createElement('button')
      button.className = 'pick ' + id
      button.innerHTML = '<kbd>' + (i + 1) + '</kbd><b></b><span></span><small></small>'
      button.children[1].textContent = Command.skills[id].name
      button.children[2].textContent = Command.skills[id].text
      button.children[3].textContent = preview(id)
      button.onclick = () => choose(id)
      return button
    }))
    const actions = spec.actions.map(([label, action], i) => {
      const linked = typeof action === 'string'
      const button = document.createElement(linked ? 'a' : 'button')
      button.textContent = label
      button.className = i ? 'button' : 'button primary'
      if (linked) button.href = action
      else button.onclick = action
      return button
    })
    byId('cardActions').replaceChildren(...actions)
    if (spec.share) {
      const field = document.createElement('input')
      Object.assign(field, { id: 'cardLink', type: 'text', readOnly: true, hidden: true })
      field.setAttribute('aria-label', 'Link to your orders')
      const note = document.createElement('span')
      Object.assign(note, { id: 'cardNote', className: 'note' })
      note.setAttribute('role', 'status')
      byId('cardActions').append(field, note)
    }
    const first = byId('cardPicks').firstChild || byId('cardActions').firstChild
    first?.focus({ preventScroll: true })
  }

  function showCareer() {
    const picks = Command.chosen(run)
    const key = run.rank + ':' + picks.join()
    if (key === shownCareer) return
    shownCareer = key
    byId('career').replaceChildren(...Command.ranks.map((rank, i) => {
      const row = document.createElement('li')
      row.className = i < run.rank ? 'done' : i === run.rank ? 'now' : 'next'
      const tier = rank.choice
      const perk = tier === undefined ? rank.perk
        : picks[tier] ? Command.skills[picks[tier]].name : Command.tiers[tier].map(id => Command.skills[id].name).join(' or ')
      row.innerHTML = '<i></i><span><b></b><small></small></span><em></em>'
      row.firstChild.append(badge(i))
      row.querySelector('b').textContent = rank.name
      row.querySelector('small').textContent = perk
      row.querySelector('em').textContent = rank.merit ? rank.merit + '★' : ''
      if (tier !== undefined) row.classList.add('fork')
      return row
    }))
    byId('badge').replaceChildren(badge(run.rank))
  }

  function ability() {
    const button = byId('ability')
    const { game } = run
    let mode, name, state, fill
    if (!started || Command.over(run)) [mode, name, state, fill] = ['off', 'Fire support', '', 0]
    else if (run.phase === 'deploy') {
      mode = 'send'
      name = 'Send wave ' + run.wave
      state = 'in ' + Math.ceil((Command.deploy - run.at) / 60) + ' s'
      fill = run.at / Command.deploy
    } else {
      const k = Command.kit(run)
      const ready = Command.ready(run)
      name = k.strike?.air ? 'Air strike' : 'Barrage'
      fill = Math.min(1, game.charge / game.weapon.charge)
      if (!k.strike) [mode, state] = ['locked', 'at Corporal']
      else if (!ready) [mode, state] = ['charge', game.charge + '/' + game.weapon.charge + ' kills']
      else if (!Command.reach(run)) [mode, state] = ['empty', 'no targets']
      else [mode, state] = [k.strike.air ? 'ready air' : 'ready', 'ready']
    }
    button.className = 'ability ' + mode
    button.disabled = mode === 'off'
    button.style.setProperty('--fill', fill.toFixed(3))
    write(byId('abilityName'), name)
    write(byId('abilityState'), state)
  }

  function show() {
    showCard()
    showCareer()
    ability()
    const { game } = run
    const stage = byId('stage')
    stage.dataset.status = !started ? 'ready' : run.phase
    write(byId('lives'), game.lives)
    write(byId('wave'), 'Wave ' + Math.min(run.wave, Command.waves.length) + '/' + Command.waves.length)
    write(byId('rankName'), Command.ranks[run.rank].name)
    const now = Command.ranks[run.rank].merit, next = Command.ranks[run.rank + 1]?.merit
    byId('meritBar').style.width = (next ? 100 * (run.merit - now) / (next - now) : 100).toFixed(1) + '%'
    byId('rank').title = run.merit + ' merit' + (next ? ' · next rank at ' + next : '')
    write(byId('tag'), run.replay && started ? 'Replay · tap to command' : Command.waves[Math.min(run.wave, Command.waves.length) - 1].name)
    const left = game.enemies.length + game.queue.length
    let message = !started ? 'Five waves · Private to General'
      : run.phase === 'won' ? 'Mission complete' : run.phase === 'lost' ? 'The base fell'
      : paused ? 'Paused'
      : run.phase === 'deploy' ? 'Wave ' + run.wave + ' in ' + Math.ceil((Command.deploy - run.at) / 60) + ' · move into position'
      : left + ' ships left · ' + run.merit + ' merit'
    if (callout.until > time && started && !paused && !Command.over(run)) message = callout.text
    write(byId('score'), message)
    const playing = started && !Command.over(run)
    write(byId('go').lastChild, !started ? 'Start mission' : !playing ? 'Play again' : paused ? 'Resume' : 'Pause')
    byId('go').classList.toggle('pausing', playing && !paused)
    byId('go').disabled = started && Command.pending(run) !== null
    byId('retry').disabled = !started || (run.wave === 1 && run.at === 0 && run.phase === 'deploy')
    byId('retry').title = 'Retry wave ' + run.wave + ' (R)'
    write(byId('speed'), speed + '×')
  }

  function react(events) {
    const engine = []
    for (const event of events) {
      const { kind } = event
      if (kind === 'bolt') bolt(event)
      else if (kind === 'promote') {
        sparks.push({ kind, x: event.x, y: event.y, rank: event.rank, age: 0, duration: event.rank === general ? 2.6 : 1.8 })
        byId('rank').classList.remove('promoted')
        void byId('rank').offsetWidth
        byId('rank').classList.add('promoted')
        const rank = Command.ranks[event.rank]
        say(rank.name + '! ' + (rank.choice === undefined ? rank.perk : ''), 2.8)
        if (event.rank === general && !reducedMotion.matches) shake = .5
      } else if (kind === 'barrage') {
        sparks.push({ ...event, age: 0, duration: event.air ? 1.5 : 1 })
        if (event.air && !reducedMotion.matches) shake = .45
      } else if (kind === 'wave') say('Wave ' + event.wave + ' · ' + Command.waves[event.wave - 1].name, 2)
      else if (kind === 'cleared') say('Wave ' + event.wave + ' cleared · ' + run.game.lives + ' shields', 2.4)
      if (ownKinds.has(kind)) continue
      engine.push(event)
      if (kind === 'pop' && event.merit && sparks.length < 60) sparks.push({ kind: 'merit', x: event.x, y: event.y, age: 0, duration: .8 })
      if (kind === 'barrier') say('Barrier up! Fire support is charged', 2.6)
      if (kind === 'warp') say('Blink warped up the climb!', 1.2)
      if (kind === 'leak') {
        lastLeak = event.type
        say(event.type === 'boss' ? 'The Mothership reached the base' : 'A ship reached the base', 1.4)
      }
    }
    if (engine.length) field.animate(engine, run.game)
  }

  function bolt({ x, y }) {
    const { hero } = run
    pose.facing = x < hero.x ? -1 : 1
    pose.aim = Math.max(-1.1, Math.min(1.1, Math.atan2(y - (hero.y - 33 * zoom), Math.abs(x - hero.x))))
    pose.hold = .5
    pose.flash = .08
    const reach = Command.chosen(run)[0] === 'marksman' ? 40 : 30
    sparks.push({
      kind: 'bolt', x, y, age: 0, duration: .16,
      from: { x: hero.x + pose.facing * (3 + Math.cos(pose.aim) * reach) * zoom, y: hero.y + (Math.sin(pose.aim) * reach - 33) * zoom }
    })
  }

  function animate(dt) {
    const { hero } = run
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
    pen.font = '800 ' + textSize(size) + 'px Oxanium, sans-serif'
    pen.textAlign = 'center'
    pen.lineWidth = 4 * zoom
    pen.strokeStyle = ink
    pen.strokeText(text, x, y)
    pen.fillStyle = color
    pen.fillText(text, x, y)
  }

  function star(c, r) {
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * .45 : r
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d)
    }
    c.closePath()
  }

  function insignia(c, rank, color) {
    c.lineJoin = c.lineCap = 'round'
    if (rank <= 2) {
      for (let i = 0; i <= rank; i++) {
        const y = -6 + i * 6 - rank * 2
        shape(c, 'M-9 ' + y + 'L0 ' + (y + 6) + 'L9 ' + y, null, ink, 6.5)
        shape(c, 'M-9 ' + y + 'L0 ' + (y + 6) + 'L9 ' + y, null, color, 3.2)
      }
    } else if (rank <= 4) {
      for (let i = 0; i < rank - 2; i++) {
        const x = (rank === 4 ? -5 + i * 10 : 0) - 2.5
        shape(c, 'M' + x + ' -9h5v18h-5Z', color, ink, 2)
      }
    } else if (rank === 5) {
      shape(c, 'M0 -4Q-6 -10 -11 -6Q-8 -2 -10 2Q-4 1 0 6Q4 1 10 2Q8 -2 11 -6Q6 -10 0 -4Z', color, ink, 2)
      oval(c, 0, -6, 2.6, 2.6, ink)
    } else {
      star(c, 10)
      c.fillStyle = color
      c.fill()
      c.strokeStyle = ink
      c.lineWidth = 2
      c.stroke()
    }
  }

  function drawWarp() {
    const c = pen
    const [x1, y1] = Drill.warp.from, [x2, y2] = Drill.warp.to
    const mid = (y1 + y2) / 2
    c.save()
    c.globalAlpha = .55 + .15 * Math.sin(sway * 3)
    const arc = new Path2D()
    arc.moveTo(x1, y1)
    arc.quadraticCurveTo(x1 + 74, mid, x2, y2 + 10)
    c.setLineDash([8, 7])
    c.lineDashOffset = -sway * 26
    shape(c, arc, null, pink, 2.5 * zoom)
    c.setLineDash([])
    oval(c, x2, y2, 15, 8, '#f48cff30', pink, 2)
    c.restore()
  }

  function drawSupport(k) {
    const pads = Game.sector(run.game).pads
    for (const { pad } of Command.towers) {
      const boost = Command.boost(run, k, pad)
      if (boost <= 1) continue
      const [x, y] = pads[pad]
      const local = Command.rallied(run, k).includes(pad)
      const color = local ? gold : cyan
      softGlow(pen, x, y - 8, (local ? 64 : 50) + 4 * Math.sin(sway * 6), local ? '#ffd35c70' : '#8fe3ff50')
      if (local) {
        pen.setLineDash([4 * zoom, 6 * zoom])
        pen.lineDashOffset = -sway * 30
        shape(pen, 'M' + run.hero.x + ' ' + (run.hero.y - 30 * zoom) + 'L' + x + ' ' + (y - 24), null, '#ffd35caa', 2.2 * zoom)
        pen.setLineDash([])
      }
      label('×' + +boost.toFixed(2), x, y - 44 - textSize(15), color, 15)
    }
  }

  function drawRing(k) {
    const c = pen
    const { hero } = run
    const r = k.ring
    const ready = run.phase === 'battle' && Command.ready(run)
    oval(c, hero.x, hero.y, r, r, ready ? '#ffd35c26' : '#ffd35c14')
    c.setLineDash([12, 9])
    c.lineDashOffset = -sway * 18
    oval(c, hero.x, hero.y, r, r, null, '#ffd35cd0', (ready ? 3.4 : 2.4) * zoom)
    c.setLineDash([])
    if (ready && k.strike.radius > r) {
      c.globalAlpha = .55 + .25 * Math.sin(sway * 5)
      c.setLineDash([3 * zoom, 9 * zoom])
      oval(c, hero.x, hero.y, k.strike.radius, k.strike.radius, null, '#ff9b6b', 2 * zoom)
      c.setLineDash([])
      c.globalAlpha = 1
    } else if (ready) oval(c, hero.x, hero.y, r + 7, r + 7, null, '#ffd35c80', 1.6 * zoom)
    if (hero.target) {
      const [x, y] = hero.target
      const bounce = Math.abs(Math.sin(sway * 5)) * 5
      oval(c, x, y, 14, 5.5, '#ffd35c22', gold, 2 * zoom)
      shape(c, 'M' + (x - 7) + ' ' + (y - 20 - bounce) + 'L' + x + ' ' + (y - 11 - bounce) + 'L' + (x + 7) + ' ' + (y - 20 - bounce), null, gold, 3 * zoom)
    }
  }

  function drawSoldier() {
    const c = pen
    const { hero, rank } = run
    const [doctrine] = Command.chosen(run)
    const walking = !!hero.target
    const swing = walking ? Math.sin(pose.stride) : 0
    const bob = walking ? Math.abs(Math.cos(pose.stride)) * 2.4 : Math.sin(sway * 2.2) * .7
    const officer = rank >= 3
    const trim = rank === general ? '#ffe27a' : officer ? gold : rank ? cyan : '#b6ff5c'
    c.save()
    c.translate(hero.x, hero.y)
    c.scale(zoom, zoom)
    softGlow(c, 0, -28, 38 + rank * 3, rank === general ? '#ffe27a55' : '#ffd35c38')
    oval(c, 0, 0, 20, 7, '#060a1ca8', gold, 2)
    c.scale(pose.facing, 1)
    if (rank === general) {
      const flutter = Math.sin(sway * 4 + pose.stride) * 3
      shape(c, 'M-9 -42Q-24 -30 -' + (25 + flutter) + ' -8L-12 -12Q-14 -26 -6 -40Z', gradient(c, -42, -8, '#ff5a6e', '#9b1d3a'), ink, 2.4)
    }
    leg(-4, -swing * 6)
    leg(5, swing * 6)
    c.translate(0, -bob)
    if (doctrine === 'signals') {
      shape(c, 'M-20 -41H-6V-19H-20Z', gradient(c, -41, -19, '#4a6a9c', '#1b2747'), ink, 2.5)
      shape(c, 'M-17 -41L-22 -70', null, ink, 2.6)
      shape(c, 'M-17 -41L-22 -70', null, '#9fb6dd', 1.2)
      oval(c, -22, -71, 3, 3, Math.sin(sway * 7) >= 0 ? '#5cffb0' : '#1d5a40', ink, 1.2)
      shape(c, 'M-18 -30H-8', null, '#5cffb0', 2)
    } else {
      shape(c, 'M-18 -39H-7V-21H-18Z', gradient(c, -39, -21, '#41598a', '#1b2747'), ink, 2.5)
    }
    shape(c, 'M-11 -41Q0 -45 11 -41L13 -22Q0 -16 -13 -22Z', gradient(c, -45, -16, '#f2faff', '#91aacf', '#334973'), ink, 2.6)
    shape(c, 'M-8 -32H9', null, trim, 3)
    shape(c, 'M-12 -22Q0 -17 12 -22', null, ink, 3)
    if (rank === 1 || rank === 2) for (let i = 0; i <= rank - 1; i++) shape(c, 'M-11 ' + (-39 + i * 4) + 'l4 3l4 -3', null, trim, 2.2)
    if (officer) shape(c, 'M-12 -41L-3 -44', null, trim, 3.6)
    oval(c, 1, -51, 10.5, 10, gradient(c, -61, -41, '#e9f4ff', '#7790bd', '#26365e'), ink, 2.6)
    shape(c, 'M1 -54H11Q13 -50 10 -47H1Z', gradient(c, -54, -47, '#effeff', '#4cefff'), ink, 1.8)
    shape(c, 'M-8 -58Q1 -64 10 -58', null, trim, 2.6)
    c.save()
    c.translate(-4, -50)
    const badgeScale = 13.5 / badgeSize
    c.scale(badgeScale, badgeScale)
    insignia(c, rank, trim)
    c.restore()
    c.save()
    c.translate(3, -33)
    c.rotate(pose.aim)
    const length = doctrine === 'marksman' ? 40 : 30
    const rifle = new Path2D()
    rifle.roundRect(-5, -3.5, length, 7, 2.5)
    shape(c, rifle, gradient(c, -4, 4, '#e8f4ff', '#5d7299', '#1d2a4a'), ink, 2.2)
    shape(c, 'M1 0H' + (length - 11), null, trim, 2)
    if (doctrine === 'marksman') {
      const scope = new Path2D()
      scope.roundRect(6, -9, 14, 5, 2)
      shape(c, scope, '#253656', ink, 1.8)
      oval(c, 20, -6.5, 2.2, 2.2, '#8fe3ff')
    }
    shape(c, 'M5 3L3 9', null, ink, 3.5)
    if (pose.flash > 0) {
      softGlow(c, length, 0, 14, '#fff3a8')
      shape(c, 'M' + (length - 4) + ' 0l11 -5l-3 5l3 5Z', '#fff8c8')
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
    const top = spark.rank === general
    c.globalAlpha = (top ? .42 : .28) * Math.max(0, 1 - t * 3)
    c.fillStyle = top ? '#fff0b0' : gold
    c.fillRect(0, 0, 900, 576)
    c.globalAlpha = 1 - t
    const y = spark.y - 30 * zoom
    if (!still) {
      for (let i = 0; i < 3; i++) {
        const r = (40 + i * 34) * Math.sqrt(t) * (top ? 1.8 : 1) + 12
        oval(c, spark.x, y, r, r, null, i === 1 ? '#fff' : gold, 5 * (1 - t))
      }
      for (let i = 0; i < 10; i++) {
        const angle = i * Math.PI / 5 + t
        const d = 30 + (top ? 200 : 120) * Math.sqrt(t)
        label('★', spark.x + Math.cos(angle) * d, y + Math.sin(angle) * d + 6, i % 2 ? '#fff6c8' : gold, 16)
      }
    } else softGlow(c, spark.x, y, 90, '#ffd35c80')
    const size = textSize(top ? 32 : 26)
    const rise = still ? 0 : 30 * t
    const above = spark.y - 96 * zoom - rise
    const x = Math.min(900 - 3 * size, Math.max(3 * size, spark.x))
    label(Command.ranks[spark.rank].name.toUpperCase() + '!', x, above > 100 + size ? above : spark.y + 14 * zoom + size + rise, top ? '#fff0a8' : gold, top ? 32 : 26)
  }

  function drawBarrage(spark, t) {
    const c = pen
    const { x, y, radius } = spark
    if (reducedMotion.matches) {
      c.globalAlpha = 1 - t
      softGlow(c, x, y, radius, spark.air ? '#ffe9b0c0' : '#ffb15ca0')
      oval(c, x, y, radius, radius, null, spark.air ? '#fff3c4' : '#ffb15c', 4)
      return
    }
    if (spark.air) {
      for (let i = 0; i < 3; i++) {
        const lead = Math.min(1, t * 1.8 - i * .08)
        if (lead <= 0) continue
        const jx = -80 + lead * 1060, jy = y - 70 + i * 34
        c.globalAlpha = Math.max(0, 1 - t * 1.2)
        shape(c, 'M' + (jx - 160) + ' ' + jy + 'L' + (jx - 20) + ' ' + jy, null, '#ffffffaa', 3)
        c.save()
        c.translate(jx, jy)
        shape(c, 'M14 0L-10 -9L-5 0L-10 9Z', '#dfe9ff', ink, 2)
        c.restore()
      }
    }
    const boom = spark.air ? Math.max(0, (t - .25) / .75) : t
    if (boom <= 0) return
    c.globalAlpha = 1 - boom
    softGlow(c, x, y, radius * (.6 + .8 * boom), spark.air ? '#fff4c8d0' : '#ffb15cb0')
    for (let i = 0; i < 3; i++) {
      const r = radius * Math.sqrt(boom) * (1 - i * .18)
      oval(c, x, y, r, r, null, ['#fff', '#ffcf6b', '#ff7d4d'][i], 6 * (1 - boom))
    }
    const shells = spark.air ? 16 : 10
    for (let i = 0; i < shells; i++) {
      const a = i * 2.4, d = radius * Math.sqrt((i + .5) / shells)
      const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d
      const local = Math.min(1, Math.max(0, boom * 2.2 - i / shells))
      if (!local) continue
      c.globalAlpha = 1 - local
      softGlow(c, sx, sy, 10 + 26 * local, '#ffd27ad0')
      oval(c, sx, sy, 6 + 20 * local, 6 + 20 * local, null, '#fff3c0', 3 * (1 - local))
    }
    if (spark.air) {
      c.globalAlpha = Math.min(1, 3 * (1 - boom))
      label('AIR STRIKE!', Math.min(900 - 6 * textSize(26), Math.max(6 * textSize(26), x)), Math.max(60, y - radius * .5), '#fff0a8', 26)
    }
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
      } else if (spark.kind === 'merit') label('★', spark.x + 14, spark.y - 22 - 26 * t, gold, 14)
      else if (spark.kind === 'barrage') drawBarrage(spark, t)
      else drawPromotion(spark, t)
    }
    sparks.length = keep
    c.globalAlpha = 1
  }

  function halted() {
    return !started || paused || Command.pending(run) !== null || Command.over(run)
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
    if (!halted()) {
      elapsed += dt * speed
      while (elapsed >= tick && !halted()) {
        elapsed -= tick
        react(Command.step(run))
      }
    } else elapsed = 0
    const live = started && !paused && Command.pending(run) === null ? dt : 0
    time += live
    sway = reducedMotion.matches ? 0 : time
    animate(live * speed)
    shake = Math.max(0, shake - live)
    board.style.translate = shake ? (Math.sin(time * 90) * 5 * shake).toFixed(1) + 'px ' + (Math.cos(time * 70) * 4 * shake).toFixed(1) + 'px' : ''
    const k = Command.kit(run)
    field.draw(run.game, null, null, live * speed, false)
    if (run.wave >= 4) drawWarp()
    drawSupport(k)
    drawRing(k)
    drawSoldier()
    drawSparks(live * speed)
    show()
  }

  canvas.addEventListener('click', event => {
    if (halted()) return
    if (!Command.canRecord(run)) return say('Order limit reached. Pause to retry or restart.')
    const rect = canvas.getBoundingClientRect()
    const was = run.replay
    Command.order(run, 'move', (event.clientX - rect.left) / rect.width * 900, (event.clientY - rect.top) / rect.height * 576)
    if (was && !run.replay) say('You have command', 1.6)
  })
  byId('go').onclick = go
  byId('retry').onclick = retry
  byId('speed').onclick = () => { speed = speed === 1 ? 2 : 1 }
  byId('ability').onclick = act
  byId('share').onclick = () => share()
  document.addEventListener('keydown', event => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.('input,textarea')) return
    const tier = started ? Command.pending(run) : null
    if (tier !== null && (event.key === '1' || event.key === '2')) return choose(Command.tiers[tier][event.key - 1])
    if (event.code === 'KeyR') retry()
    if (event.code === 'KeyB' || event.code === 'KeyQ') act()
    if (event.key === 'Escape') pause()
    if (event.code === 'Space' && !event.target.closest?.('button,a')) {
      event.preventDefault()
      go()
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })

  function load() {
    const hash = location.hash.replace(/^#/, '')
    shared.plan = hash ? Command.decode(hash) : null
    shared.broken = !!hash && !shared.plan
    shared.result = shared.plan && Command.simulate(shared.plan)
    begin(Command.create({}), false)
  }

  window.addEventListener('hashchange', load)
  window.addEventListener('resize', () => paintSky(byId('sky')))
  new ResizeObserver(() => { resizing = true }).observe(board)
  for (const element of document.querySelectorAll('[data-art]')) {
    const copy = Art[element.dataset.art].cloneNode()
    copy.getContext('2d').drawImage(Art[element.dataset.art], 0, 0)
    copy.setAttribute('aria-hidden', 'true')
    element.append(copy)
  }
  byId('logo').append(Art.blue)
  document.querySelector('link[rel=icon]').href = Art.red.toDataURL()
  field.setMap('vega')
  paintSky(byId('sky'))
  load()
  requestAnimationFrame(frame)
})()
