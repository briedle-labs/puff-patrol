const Mothership = (() => {
  const browser = typeof module === 'undefined'
  const rules = browser ? RULES : require('./rules.js')
  const Engine = browser ? Game : require('./game.js')

  const version = 1
  const fps = 60
  const dt = 1 / fps
  const sector = 'vega'
  const wave = 8
  const pads = rules.sectors[sector].pads

  const towers = Object.freeze([
    Object.freeze({ pad: 0, type: 'dart', level: 1 }),
    Object.freeze({ pad: 2, type: 'storm', level: 1 }),
    Object.freeze({ pad: 5, type: 'cannon', level: 1 }),
    Object.freeze({ pad: 6, type: 'frost', level: 1 })
  ])

  const ufoConfig = Object.freeze({
    hp: 175,
    telegraphAt: 1.5,
    enterAt: 3.5,
    duration: 20,
    startX: 940,
    endX: -40,
    y: 62,
    arc: -8,
    chillFactor: 0.35,
    hitRadius: 62,
    activeMinX: 18,
    activeMaxX: 882
  })

  const limits = Object.freeze({
    frames: fps * 120,
    orders: 64,
    hash: 2048
  })

  const techIds = Object.freeze(['split', 'winter', 'scope'])

  const techs = Object.freeze([
    Object.freeze({
      id: 'split',
      name: rules.tech.split.name,
      color: '#c38aff',
      tag: 'Multi-target',
      detail: `Pulse hits ${rules.tech.split.pulseTargets} ships at once. Tesla chains to ${rules.tech.split.extraJumps} more.`
    }),
    Object.freeze({
      id: 'winter',
      name: rules.tech.winter.name,
      color: '#64f6ff',
      tag: 'Crowd control',
      detail: `Cannon shells slow groups by ${Math.round(rules.tech.winter.chill * 100)}% for ${rules.tech.winter.duration}s. Cryo chills nearby ships in a wider frost zone.`
    }),
    Object.freeze({
      id: 'scope',
      name: rules.tech.scope.name,
      color: '#9fff6d',
      tag: 'Reach',
      detail: `Extends every tower's reach by ${rules.tech.scope.extraRange} to engage ships earlier across bends.`
    })
  ])

  const config = Object.freeze({ version, fps, sector, wave, towers, ufo: ufoConfig, limits })

  function check(ok, message) {
    if (!ok) throw new Error(message)
  }

  function whole(value, min, max) {
    return Number.isInteger(value) && value >= min && value <= max
  }

  function validTech(id) {
    return id === null || (typeof id === 'string' && techIds.includes(id))
  }

  function normalizePlan(input) {
    check(input && typeof input === 'object' && !Array.isArray(input), 'A mothership plan must be an object')
    check(input.v === version, `Unsupported mothership plan version: ${input.v}`)
    const tech = input.tech === undefined ? null : input.tech
    check(validTech(tech), `Unknown captured tech choice: ${tech}`)
    check(Array.isArray(input.orders), 'Plan orders must be an array')
    check(input.orders.length <= limits.orders, `Use at most ${limits.orders} timed orders`)

    const orders = input.orders.map(entry => {
      check(entry && typeof entry === 'object', 'Each timed order must be an object')
      check(whole(entry.frame, 0, limits.frames - 1), `Order frame must be an integer from 0 to ${limits.frames - 1}`)
      check(entry.target === 'mothership' || entry.target === 'lane', 'Order target must be "mothership" or "lane"')
      return { frame: entry.frame, target: entry.target }
    })

    orders.sort((a, b) => a.frame - b.frame)
    return { v: version, orders, tech }
  }

  function emptyPlan() {
    return { v: version, orders: [], tech: null }
  }

  function examples() {
    return {
      ignore: { v: version, orders: [], tech: null },
      intercept: {
        v: version,
        orders: [
          { frame: 210, target: 'mothership' },
          { frame: 330, target: 'lane' },
          { frame: 540, target: 'mothership' }
        ],
        tech: 'split'
      },
      greedy: {
        v: version,
        orders: [{ frame: 210, target: 'mothership' }],
        tech: 'split'
      }
    }
  }

  function position(progress) {
    const u = Math.max(0, Math.min(1, progress))
    return {
      x: ufoConfig.startX + (ufoConfig.endX - ufoConfig.startX) * u,
      y: ufoConfig.y + ufoConfig.arc * Math.sin(u * Math.PI)
    }
  }

  function encode(plan) {
    const clean = normalizePlan(plan)
    const techToken = clean.tech || 'none'
    const orderToken = clean.orders.length
      ? clean.orders.map(o => o.frame + (o.target === 'mothership' ? 'm' : 'l')).join(',')
      : '-'
    return `#mothership=v${version}.${techToken}.${orderToken}`
  }

  function decode(hash) {
    check(typeof hash === 'string' && hash.length > 0 && hash.length <= limits.hash, 'Not a valid mothership replay link')
    const match = /^#?mothership=v(\d+)\.([a-z]+)\.(-|[0-9ml,]+)$/.exec(hash.trim())
    check(match, 'Mothership replay link has an invalid format')
    const parsedVersion = Number(match[1])
    check(parsedVersion === version, `Unsupported mothership replay version v${parsedVersion}`)
    const tech = match[2] === 'none' ? null : match[2]
    check(validTech(tech), `Unknown captured tech "${match[2]}" in replay link`)

    const orders = []
    if (match[3] !== '-') {
      const tokens = match[3].split(',')
      check(tokens.length <= limits.orders, `Replay link exceeds ${limits.orders} timed orders`)
      for (const token of tokens) {
        const item = /^(\d+)([ml])$/.exec(token)
        check(item, `Malformed timed order "${token}" in replay link`)
        const frame = Number(item[1])
        check(whole(frame, 0, limits.frames - 1), `Order frame ${frame} is out of range`)
        orders.push({ frame, target: item[2] === 'm' ? 'mothership' : 'lane' })
      }
    }

    return normalizePlan({ v: version, orders, tech })
  }

  function buildGame() {
    const game = Engine.newGame(sector)
    game.wave = wave - 1
    game.gold = towers.reduce((sum, t) => sum + rules.towers[t.type].cost * t.level, 0)
    for (const { pad, type, level } of towers) {
      Engine.build(game, pad, type)
      for (let l = 1; l < level; l++) Engine.upgrade(game, pad)
    }
    return game
  }

  function create(plan = emptyPlan(), options = {}) {
    const clean = normalizePlan(plan)
    const interactive = Boolean(options.interactive)
    const game = buildGame()
    const startPos = position(0)
    return {
      plan: clean,
      interactive,
      game,
      started: false,
      done: false,
      frame: 0,
      nextOrder: 0,
      focusTarget: 'lane',
      tech: null,
      pendingTech: false,
      ufo: {
        state: 'waiting',
        hp: ufoConfig.hp,
        maxHp: ufoConfig.hp,
        progress: 0,
        x: startPos.x,
        y: startPos.y,
        chill: 0,
        slow: 0,
        killedFrame: null
      },
      stats: {
        firstLeak: null,
        leaked: 0,
        focusFrames: 0,
        divertedShots: 0,
        multiPulse: 0,
        chainJumps: 0,
        chilledTicks: 0,
        frostBlasts: 0,
        longRangeShots: 0
      }
    }
  }

  function start(session) {
    if (session.started || session.done) return false
    const ok = Engine.start(session.game)
    if (ok) session.started = true
    return ok
  }

  function status(session) {
    if (!session.started) return 'ready'
    if (session.pendingTech) return 'choosing'
    if (session.done) return session.game.phase === 'lost' ? 'lost' : 'won'
    return 'running'
  }

  function applyTech(session, id) {
    check(techIds.includes(id), `Unknown captured tech: ${id}`)
    if (session.tech) return false
    session.tech = id
    session.game.tech.push(id)
    session.game.towers = session.game.towers.map(tower => tower ? { ...tower } : null)
    return true
  }

  function atOrderLimit(session) {
    if (!session.interactive) return false
    const orders = session.plan.orders
    if (orders.length < limits.orders) return false
    const last = orders.at(-1)
    return !(last && last.frame === session.frame)
  }

  function order(session, target) {
    if (!session.started || session.done || session.pendingTech) return false
    if (target !== 'mothership' && target !== 'lane') return false
    if (target === 'mothership' && (session.ufo.state === 'killed' || session.ufo.state === 'escaped')) return false
    if (session.focusTarget === target) return false
    if (session.interactive) {
      const orders = session.plan.orders
      const last = orders.at(-1)
      if (last && last.frame === session.frame) {
        const prior = orders.length > 1 ? orders[orders.length - 2].target : 'lane'
        if (prior === target) orders.pop()
        else last.target = target
      } else {
        if (orders.length >= limits.orders) return false
        orders.push({ frame: session.frame, target })
      }
      session.nextOrder = orders.length
    }
    session.focusTarget = target
    return true
  }

  function chooseTech(session, id) {
    if (!session.pendingTech || !techIds.includes(id)) return []
    applyTech(session, id)
    session.pendingTech = false
    if (session.interactive) session.plan.tech = id
    return [{ kind: 'tech', tech: id, x: session.ufo.x, y: session.ufo.y }]
  }

  function inSkyBounds(ufo) {
    return ufo.state === 'active' && ufo.x >= ufoConfig.activeMinX && ufo.x <= ufoConfig.activeMaxX
  }

  function isDiverting(session) {
    return session.started && !session.done && !session.pendingTech &&
      session.focusTarget === 'mothership' && inSkyBounds(session.ufo)
  }

  function fireAtMothership(session, events) {
    const { game, ufo, stats } = session
    const reload = dt * (game.boost > 0 ? rules.tech.drive.speed : 1)
    stats.focusFrames++
    for (let pad = 0; pad < game.towers.length; pad++) {
      const tower = game.towers[pad]
      if (!tower) continue
      if (tower.cooldown > reload || ufo.hp <= 0) continue
      const shot = Engine.stats(tower, game)
      tower.cooldown = (tower.cooldown <= 0 ? tower.cooldown + reload : tower.cooldown) + shot.interval
      stats.divertedShots++
      const damage = Math.round(shot.damage)
      ufo.hp = Math.max(0, ufo.hp - damage)
      events.push({
        kind: 'shot', pad, x: ufo.x, y: ufo.y, from: null,
        radius: shot.splash || shot.chillRadius, target: 'mothership'
      })
      events.push({ kind: 'ufoHit', pad, x: ufo.x, y: ufo.y, damage })
      if (shot.slow && !(ufo.chill > 0 && ufo.slow > shot.slow)) {
        ufo.chill = shot.duration
        ufo.slow = shot.slow
      }
      if (ufo.hp <= 0) {
        ufo.state = 'killed'
        ufo.killedFrame = session.frame
        session.focusTarget = 'lane'
        events.push({ kind: 'ufoKill', x: ufo.x, y: ufo.y })
        break
      }
    }
  }

  function trackTelemetry(session, engineEvents) {
    const { game, stats, ufo } = session
    let dartShots = 0
    for (const event of engineEvents) {
      if (event.kind === 'leak') {
        stats.leaked++
        if (stats.firstLeak === null) stats.firstLeak = session.frame
      }
      if (ufo.killedFrame === null || event.kind !== 'shot') continue
      const tower = game.towers[event.pad]
      if (!tower) continue
      if (tower.type === 'dart') dartShots++
      if (event.from) stats.chainJumps++
      if (tower.type === 'frost' && event.radius) stats.frostBlasts++
      if (!event.from) {
        const [px, py] = pads[event.pad]
        const baseRange = rules.towers[tower.type].range + 12 * (tower.level - 1)
        if (Math.hypot(event.x - px, event.y - py) > baseRange + 1) stats.longRangeShots++
      }
    }
    if (ufo.killedFrame !== null) {
      if (dartShots >= 2) stats.multiPulse++
      for (const enemy of game.enemies) {
        if (enemy.chill > 0) stats.chilledTicks++
      }
    }
  }

  function step(session) {
    if (!session.started || session.done || session.pendingTech) return []
    const events = []
    const { game, ufo, plan } = session

    if (!session.interactive) {
      while (plan.orders[session.nextOrder]?.frame === session.frame) {
        const { target } = plan.orders[session.nextOrder++]
        if (target === 'mothership' && (ufo.state === 'killed' || ufo.state === 'escaped')) continue
        session.focusTarget = target
      }
    }

    const t = session.frame * dt
    if (ufo.state === 'waiting' && t >= ufoConfig.telegraphAt) {
      ufo.state = 'telegraph'
      events.push({ kind: 'ufoTelegraph' })
    }
    if (ufo.state === 'telegraph' && t >= ufoConfig.enterAt) {
      ufo.state = 'active'
      Object.assign(ufo, position(0))
      events.push({ kind: 'ufoEnter', x: ufo.x, y: ufo.y })
    }

    if (ufo.state === 'active') {
      const slowMul = ufo.chill > 0 ? 1 - ufo.slow * ufoConfig.chillFactor : 1
      ufo.progress += (dt * slowMul) / ufoConfig.duration
      ufo.chill = Math.max(0, ufo.chill - dt)
      if (ufo.progress >= 1) {
        ufo.progress = 1
        Object.assign(ufo, position(1))
        ufo.state = 'escaped'
        session.focusTarget = 'lane'
        events.push({ kind: 'ufoEscape', x: ufo.x, y: ufo.y })
      } else {
        Object.assign(ufo, position(ufo.progress))
      }
    }

    const killedThisFrame = ufo.state === 'active'
    if (session.focusTarget === 'mothership' && inSkyBounds(ufo)) {
      fireAtMothership(session, events)
    }
    const justKilled = killedThisFrame && ufo.state === 'killed'

    const engineEvents = Engine.tick(game, dt)
    trackTelemetry(session, engineEvents)
    events.push(...engineEvents)

    session.frame++
    session.done = game.phase !== 'running' || session.frame >= limits.frames

    if (justKilled && !session.done) {
      if (session.interactive && !session.tech) {
        session.pendingTech = true
      } else if (!session.interactive && plan.tech && !session.tech) {
        applyTech(session, plan.tech)
        events.push({ kind: 'tech', tech: plan.tech, x: ufo.x, y: ufo.y })
      }
    }

    return events
  }

  function round1(value) {
    return Math.round(value * 10) / 10
  }

  function result(session) {
    const { game, ufo, stats } = session
    const won = session.done && game.phase !== 'lost'
    const killed = ufo.state === 'killed'
    const escaped = ufo.state === 'escaped'
    const killedAt = ufo.killedFrame !== null ? round1(ufo.killedFrame / fps) : null
    const afterKillSeconds = ufo.killedFrame !== null ? round1((session.frame - ufo.killedFrame) / fps) : 0
    return {
      shields: game.lives,
      maxShields: rules.lives,
      lost: game.waveDamage,
      won,
      perfect: won && game.waveDamage === 0,
      mothership: ufo.state,
      killed,
      escaped,
      tech: session.tech,
      kills: game.pops,
      leaked: stats.leaked,
      frames: session.frame,
      seconds: round1(session.frame / fps),
      killedAt,
      afterKillSeconds,
      firstLeak: stats.firstLeak,
      focusSeconds: round1(stats.focusFrames / fps),
      divertedShots: stats.divertedShots,
      techEffects: {
        multiPulse: stats.multiPulse,
        chainJumps: stats.chainJumps,
        chilledTicks: stats.chilledTicks,
        frostBlasts: stats.frostBlasts,
        longRangeShots: stats.longRangeShots
      }
    }
  }

  function simulate(plan = emptyPlan()) {
    const session = create(plan, { interactive: false })
    start(session)
    while (!session.done) step(session)
    return result(session)
  }

  return {
    version,
    config,
    techs,
    techIds,
    emptyPlan,
    examples,
    position,
    encode,
    decode,
    create,
    start,
    status,
    atOrderLimit,
    order,
    chooseTech,
    isDiverting,
    step,
    result,
    simulate
  }
})()

if (typeof module !== 'undefined') module.exports = Mothership
