const Drill = (() => {
  const rules = typeof module === 'undefined' ? RULES : require('./rules.js')
  const Engine = typeof module === 'undefined' ? Game : require('./game.js')
  const wave = 5
  const maxBlinks = 3
  const tesla = { pad: 2, level: 2 }
  const blink = { type: 'blink', gap: 1 }
  const warp = { from: [402, 416], to: [402, 176] }
  const bounds = { left: 18, right: 882, top: 30, bottom: 556 }
  const soldier = { start: [792, 300], speed: 150, interval: 0.5 }
  const ranks = [
    { name: 'Private', radius: 100, damage: 5, rally: 1.5 },
    { name: 'Sergeant', radius: 120, damage: 7, rally: 1.7 }
  ]
  const promotionKills = 8

  function normal(setup = {}) {
    const blinks = Number.isInteger(setup.blinks) && setup.blinks >= 0 && setup.blinks <= maxBlinks ? setup.blinks : 1
    return { hero: setup.hero !== false, blinks }
  }

  function create(setup) {
    const chosen = normal(setup)
    const game = Engine.newGame('vega')
    game.wave = wave - 1
    game.gold = rules.towers.storm.cost * tesla.level
    Engine.build(game, tesla.pad, 'storm')
    for (let level = 1; level < tesla.level; level++) Engine.upgrade(game, tesla.pad)
    const [x, y] = soldier.start
    return {
      setup: chosen, game, escaped: {}, hits: {}, time: 0, rallied: 0,
      hero: chosen.hero ? { x, y, target: null, cooldown: 0, kills: 0, rank: 0 } : null
    }
  }

  function start(drill) {
    if (!Engine.start(drill.game)) return false
    const { blinks } = drill.setup
    drill.game.queue.push(...Array(blinks).fill(blink))
    drill.game.waveTotal += blinks
    return true
  }

  function status(drill) {
    const { phase, wave: played, waveDamage } = drill.game
    if (phase === 'running') return 'running'
    if (played < wave) return 'ready'
    return phase === 'lost' || waveDamage ? 'leaked' : 'perfect'
  }

  function destination(x, y) {
    return [
      Math.min(bounds.right, Math.max(bounds.left, x)),
      Math.min(bounds.bottom, Math.max(bounds.top, y))
    ]
  }

  function command(drill, x, y) {
    if (!drill.hero || !Number.isFinite(x) || !Number.isFinite(y)) return false
    drill.hero.target = destination(x, y)
    return true
  }

  function ring(hero) {
    return ranks[hero.rank].radius
  }

  function rallied(drill) {
    const { hero, game } = drill
    if (!hero) return []
    const r = ring(hero)
    const pads = Engine.sector(game).pads
    return game.towers.flatMap((tower, pad) =>
      tower && Math.hypot(pads[pad][0] - hero.x, pads[pad][1] - hero.y) <= r ? [pad] : [])
  }

  function walk(hero, dt) {
    if (!hero.target) return
    const [x, y] = hero.target
    const dx = x - hero.x, dy = y - hero.y
    const gap = Math.hypot(dx, dy), stride = soldier.speed * dt
    if (gap <= stride) {
      hero.x = x
      hero.y = y
      hero.target = null
    } else {
      hero.x += dx / gap * stride
      hero.y += dy / gap * stride
    }
  }

  function shoot(drill, dt) {
    const { hero, game } = drill
    if (hero.cooldown > 0) hero.cooldown -= dt
    if (hero.cooldown > 0) return []
    const rank = ranks[hero.rank]
    const events = Engine.attack(game, hero.x, hero.y, rank.radius, { damage: rank.damage })
    if (!events.length) return events
    const { type } = events[0]
    drill.hits[type] = (drill.hits[type] || 0) + 1
    hero.cooldown += soldier.interval
    hero.kills += events.filter(e => e.kind === 'pop').length
    if (hero.rank === 0 && hero.kills >= promotionKills) {
      hero.rank = 1
      events.push({ kind: 'promote', x: hero.x, y: hero.y })
    }
    return events
  }

  function step(drill, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []
    const { hero, game } = drill
    if (hero) walk(hero, dt)
    if (game.phase !== 'running') return []
    const boosted = rallied(drill)
    for (const pad of boosted) {
      const tower = game.towers[pad]
      if (tower.cooldown > 0) tower.cooldown -= dt * (ranks[hero.rank].rally - 1)
    }
    drill.time += dt
    if (boosted.length) drill.rallied += dt
    const events = Engine.tick(game, dt)
    for (const { kind, type } of events) {
      if (kind === 'leak') drill.escaped[type] = (drill.escaped[type] || 0) + 1
    }
    if (hero && game.phase === 'running') events.push(...shoot(drill, dt))
    return events
  }

  function read(hash) {
    const params = new URLSearchParams(String(hash).replace(/^#/, ''))
    const text = params.get('blinks')
    return normal({ blinks: /^\d$/.test(text) ? Number(text) : undefined, hero: params.get('soldier') !== 'off' })
  }

  function hash(setup) {
    const { hero, blinks } = normal(setup)
    return '#blinks=' + blinks + (hero ? '' : '&soldier=off')
  }

  return { wave, maxBlinks, tesla, warp, soldier, ranks, promotionKills, create, start, status, destination, command, ring, rallied, step, read, hash }
})()

if (typeof module !== 'undefined') module.exports = Drill
