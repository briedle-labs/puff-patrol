const Command = (() => {
  const node = typeof module !== 'undefined'
  const rules = node ? require('./rules.js') : RULES
  const Engine = node ? require('./game.js') : Game
  const Hero = node ? require('./hero.js') : Drill
  const dt = 1 / 60
  const board = { width: 900, height: 576 }
  const deploy = 5 * 60
  const limits = { orders: 400, at: 60 * 150, frames: 60 * 60 * 12, hash: 12000 }
  const soldier = Hero.soldier

  const towers = [
    { pad: 2, type: 'storm', level: 1 },
    { pad: 5, type: 'cannon', level: 1 },
    { pad: 6, type: 'dart', level: 1 }
  ]

  const waves = [
    { name: 'Scouts', fleet: [{ type: 'red', count: 18, gap: 0.5 }, { type: 'blue', count: 8, gap: 0.8 }] },
    { name: 'Raiders', fleet: [{ type: 'yellow', count: 24, gap: 0.35 }, { type: 'blue', count: 12, gap: 0.6 }] },
    { name: 'Heavy column', fleet: [{ type: 'green', count: 10, gap: 1.1 }, { type: 'red', count: 28, gap: 0.25 }, { type: 'mender', count: 2, gap: 0.9 }] },
    { name: 'Blink raid', fleet: [{ type: 'blink', count: 10, gap: 0.9 }, { type: 'yellow', count: 16, gap: 0.3 }, { type: 'mender', count: 3, gap: 1 }, { type: 'green', count: 4, gap: 1 }] },
    { name: 'Mothership', fleet: [{ type: 'green', count: 8, gap: 0.9 }, { type: 'blink', count: 6, gap: 0.8 }, { type: 'boss', count: 1, gap: 1 }, { type: 'yellow', count: 16, gap: 0.3 }, { type: 'blink', count: 4, gap: 0.7 }] }
  ]

  const ranks = [
    { name: 'Private', merit: 0, ring: 100, damage: 5, rally: 1.5, speed: 1, strike: null, perk: 'Rifle and a ×1.5 rally ring' },
    { name: 'Corporal', merit: 8, ring: 105, damage: 6, strike: { charge: 10, damage: 26 }, perk: 'Barrage: 26 damage across your ring' },
    { name: 'Sergeant', merit: 20, ring: 110, damage: 7, choice: 0, perk: 'Pick a doctrine' },
    { name: 'Lieutenant', merit: 36, ring: 120, rally: 1.7, strike: { charge: 10, damage: 42 }, perk: 'Barrage 42 · rally ×1.7' },
    { name: 'Captain', merit: 56, damage: 9, choice: 1, perk: 'Pick a rally order' },
    { name: 'Colonel', merit: 82, speed: 1.4, perk: 'Double time: moves 40% faster' },
    { name: 'General', merit: 115, ring: 140, damage: 10, strike: { charge: 8, damage: 150, radius: 240, air: true }, perk: 'Air strike: 150 damage, wide blast' }
  ]

  const skills = {
    marksman: { tier: 0, name: 'Marksman', text: 'Rifle hits 50% harder, fires 33% faster and pierces armor.', damage: 1.5, interval: 0.75 },
    signals: { tier: 0, name: 'Signals', text: 'Widen your ring and make towers inside it fire faster.', ring: 30, rally: 0.5 },
    point: { tier: 1, name: 'Rally point', text: 'Give towers in your ring a bigger firing speed bonus.', rally: 1 },
    order: { tier: 1, name: 'Battalion order', text: 'Towers outside your ring fire 50% faster. Every tower’s kills earn merit.', order: 1.5 }
  }
  const tiers = [['marksman', 'signals'], ['point', 'order']]
  const codes = { move: 'm', barrage: 'b', send: 's' }

  const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max

  function clean(input) {
    if (!input || typeof input !== 'object') return null
    const { skills: picks = [], orders = [] } = input
    if (!Array.isArray(picks) || picks.length > tiers.length || !picks.every((id, i) => tiers[i].includes(id))) return null
    if (!Array.isArray(orders) || orders.length > limits.orders) return null
    const kept = []
    for (const o of orders) {
      if (!o || !Object.hasOwn(codes, o.kind) || !whole(o.wave, 1, waves.length) || !whole(o.at, 0, limits.at)) return null
      if (o.kind !== 'move') kept.push({ wave: o.wave, at: o.at, kind: o.kind })
      else if (whole(o.x, 0, board.width) && whole(o.y, 0, board.height)) kept.push({ wave: o.wave, at: o.at, kind: o.kind, x: o.x, y: o.y })
      else return null
    }
    kept.sort((a, b) => a.wave - b.wave || a.at - b.at)
    return { skills: picks.slice(), orders: kept }
  }

  function create(input = {}) {
    const plan = clean(input)
    if (!plan) throw new Error('Not a Field command plan')
    const game = Engine.newGame('vega')
    game.gold = towers.reduce((sum, t) => sum + rules.towers[t.type].cost * t.level, 0)
    for (const { pad, type, level } of towers) {
      Engine.build(game, pad, type)
      for (let l = 1; l < level; l++) Engine.upgrade(game, pad)
    }
    const [x, y] = soldier.start
    return {
      plan, game, phase: 'deploy', wave: 1, at: 0, frame: 0, next: 0,
      rank: 0, merit: 0, kills: 0, barrages: 0, leaks: 0, history: [],
      hero: { x, y, target: null, cooldown: 0 },
      replay: plan.orders.length > 0 || plan.skills.length > 0
    }
  }

  function over(run) {
    return run.phase === 'won' || run.phase === 'lost'
  }

  // A campaign may bring a longer ladder of its own that starts with these ranks.
  function unlocked(rank, ladder = ranks) {
    return ladder.slice(0, rank + 1).filter(r => r.choice !== undefined).length
  }

  function chosen(run) {
    return run.plan.skills.slice(0, unlocked(run.rank))
  }

  function pending(run) {
    return run.plan.skills.length < unlocked(run.rank) && !over(run) ? run.plan.skills.length : null
  }

  function outfit(rank, picks, numbers = skills, ladder = ranks) {
    const base = Object.assign({}, ...ladder.slice(0, rank + 1))
    const [doctrine, rally] = picks
    const marksman = doctrine === 'marksman', signals = doctrine === 'signals'
    const ring = base.ring + (signals ? numbers.signals.ring : 0)
    return {
      ring,
      damage: base.damage * (marksman ? numbers.marksman.damage : 1),
      interval: soldier.interval * (marksman ? numbers.marksman.interval : 1),
      pierces: marksman,
      speed: soldier.speed * base.speed,
      local: base.rally + (signals ? numbers.signals.rally : 0) + (rally === 'point' ? numbers.point.rally : 0),
      global: rally === 'order' ? numbers.order.order : 1,
      battalion: rally === 'order',
      strike: base.strike && { ...base.strike, radius: base.strike.radius || ring }
    }
  }

  function kit(run) {
    return outfit(run.rank, chosen(run))
  }

  function arm(run, k = kit(run)) {
    const { charge, damage, radius } = k.strike || { ...ranks[1].strike, radius: k.ring }
    Object.assign(run.game.weapon, { charge, damage, radius })
    run.game.charge = Math.min(run.game.charge, charge)
    return k
  }

  function inRing(run, k, pad, [x, y] = [run.hero.x, run.hero.y]) {
    const [padX, padY] = Engine.sector(run.game).pads[pad]
    return Math.hypot(padX - x, padY - y) <= k.ring
  }

  function rallied(run, k = kit(run), spot) {
    return run.game.towers.flatMap((tower, pad) => tower && inRing(run, k, pad, spot) ? [pad] : [])
  }

  function boost(run, k, pad) {
    return Math.max(inRing(run, k, pad) ? k.local : 1, k.global)
  }

  function ready(run) {
    const k = arm(run)
    return run.phase === 'battle' && !!k.strike && run.game.charge >= run.game.weapon.charge
  }

  function reach(run) {
    arm(run)
    return Engine.strikeCount(run.game, { x: run.hero.x, y: run.hero.y })
  }

  function launch(run, events) {
    const { game } = run
    Engine.start(game)
    game.queue = waves[run.wave - 1].fleet.flatMap(({ count, ...ship }) => Array(count).fill(ship))
    game.waveTotal = game.queue.length
    run.phase = 'battle'
    events.push({ kind: 'wave', wave: run.wave })
  }

  function credit(run, k, list) {
    const squad = new Set(rallied(run, k))
    for (const e of list) {
      if (e.kind !== 'pop' || e.type === k.unsung) continue
      if (!(e.pad === undefined || k.battalion || squad.has(e.pad))) continue
      e.merit = true
      run.merit++
    }
    return list
  }

  function barrage(run, k, engine = Engine) {
    const list = engine.strike(run.game, { x: run.hero.x, y: run.hero.y })
    if (!list.length) return list
    list[0] = { ...list[0], kind: 'barrage', air: !!k.strike.air }
    return credit(run, k, list)
  }

  function apply(run, order, k, events) {
    if (order.kind === 'move') Hero.command(run, order.x, order.y)
    else if (order.kind === 'send' && run.phase === 'deploy') launch(run, events)
    else if (order.kind === 'barrage' && ready(run)) events.push(...barrage(run, k))
  }

  function walk(hero, speed) {
    if (!hero.target) return
    const [x, y] = hero.target
    const dx = x - hero.x, dy = y - hero.y
    const gap = Math.hypot(dx, dy), stride = speed * dt
    if (gap <= stride) {
      hero.x = x
      hero.y = y
      hero.target = null
    } else {
      hero.x += dx / gap * stride
      hero.y += dy / gap * stride
    }
  }

  function shoot(run, k, engine) {
    const { hero, game } = run
    if (hero.cooldown > 0) hero.cooldown -= dt
    if (hero.cooldown > 0) return []
    const list = engine.attack(game, hero.x, hero.y, k.ring, { damage: k.damage, pierces: k.pierces })
    if (list.length) hero.cooldown += k.interval
    return list
  }

  function promote(run, events, ladder) {
    while (run.rank < ladder.length - 1 && run.merit >= ladder[run.rank + 1].merit) {
      run.rank++
      if (ladder[run.rank].strike?.air) (run.weapon ? run : run.game).charge = ladder[run.rank].strike.charge
      events.push({ kind: 'promote', rank: run.rank, x: run.hero.x, y: run.hero.y })
    }
  }

  function battle(run, k, engine = Engine, divert, ladder = ranks) {
    const { game } = run
    for (const [pad, tower] of game.towers.entries()) {
      if (tower?.cooldown > 0) tower.cooldown -= dt * (boost(run, k, pad) - 1)
    }
    const events = credit(run, k, engine.tick(game, dt, divert))
    events.push(...credit(run, k, shoot(run, k, engine)))
    promote(run, events, ladder)
    return events
  }

  function fight(run, k, events) {
    const { game } = run
    events.push(...battle(run, k))
    if (game.phase === 'lost') {
      run.phase = 'lost'
      events.push({ kind: 'lost', wave: run.wave })
      return
    }
    if (game.phase === 'running') return
    run.history.push({ wave: run.wave, shields: game.lives, rank: run.rank })
    events.push({ kind: 'cleared', wave: run.wave })
    if (run.wave === waves.length) {
      run.phase = 'won'
      events.push({ kind: 'won' })
      return
    }
    run.wave++
    run.phase = 'deploy'
  }

  function step(run) {
    if (over(run)) return []
    const events = []
    const k = arm(run)
    const wave = run.wave
    const { orders } = run.plan
    while (run.next < orders.length && (orders[run.next].wave < run.wave ||
      orders[run.next].wave === run.wave && orders[run.next].at < run.at)) run.next++
    while (orders[run.next]?.wave === run.wave && orders[run.next].at === run.at) apply(run, orders[run.next++], k, events)
    if (run.phase === 'deploy' && run.at >= deploy) launch(run, events)
    walk(run.hero, k.speed)
    if (run.phase === 'battle') fight(run, k, events)
    for (const { kind, pad } of events) {
      if (kind === 'barrage') run.barrages++
      else if (kind === 'leak') run.leaks++
      else if (kind === 'pop' && pad === undefined) run.kills++
    }
    run.at = run.wave === wave ? run.at + 1 : 0
    run.frame++
    return events
  }

  function takeOver(run) {
    if (!run.replay) return
    run.plan.orders.length = run.next
    run.plan.skills = chosen(run)
    run.replay = false
  }

  function canRecord(run) {
    return (run.replay ? run.next : run.plan.orders.length) < limits.orders
  }

  function order(run, kind, x, y) {
    if (over(run) || !canRecord(run) || !Object.hasOwn(codes, kind)) return false
    if (kind === 'send' && run.phase !== 'deploy') return false
    if (kind === 'barrage' && !(ready(run) && reach(run))) return false
    if (kind === 'move' && !(Number.isFinite(x) && Number.isFinite(y))) return false
    takeOver(run)
    const entry = { wave: run.wave, at: run.at, kind }
    if (kind === 'move') {
      entry.x = Math.round(Math.min(board.width, Math.max(0, x)))
      entry.y = Math.round(Math.min(board.height, Math.max(0, y)))
    }
    run.plan.orders.push(entry)
    return true
  }

  function choose(run, id) {
    const tier = pending(run)
    if (tier === null || !tiers[tier].includes(id)) return false
    takeOver(run)
    run.plan.skills.push(id)
    return true
  }

  function retry(run) {
    const next = create({ skills: run.plan.skills, orders: run.plan.orders.filter(o => o.wave < run.wave) })
    while (next.wave < run.wave && !over(next)) step(next)
    takeOver(next)
    return next
  }

  function result(run) {
    return {
      outcome: over(run) ? run.phase : 'unfinished',
      shields: run.game.lives,
      rank: ranks[run.rank].name,
      wave: run.wave,
      skills: chosen(run),
      merit: run.merit,
      kills: run.kills,
      barrages: run.barrages,
      leaks: run.leaks,
      orders: run.plan.orders.length,
      seconds: Math.round(run.frame * dt)
    }
  }

  function simulate(plan) {
    const run = create(plan)
    while (!over(run) && run.frame < limits.frames) step(run)
    return result(run)
  }

  function encode(plan) {
    const tidy = clean(plan)
    if (!tidy) throw new Error('Not a Field command plan')
    const orders = tidy.orders.map(o => [o.wave, o.at, codes[o.kind], ...(o.kind === 'move' ? [o.x, o.y] : [])].join('.'))
    return '#v=1&skills=' + tidy.skills.join('.') + '&orders=' + orders.join('~')
  }

  function decode(hash) {
    const text = String(hash ?? '').replace(/^#/, '')
    if (!text || text.length > limits.hash) return null
    const params = new URLSearchParams(text)
    if (params.size !== 3 || params.get('v') !== '1' || !params.has('skills') || !params.has('orders')) return null
    const kinds = Object.fromEntries(Object.entries(codes).map(([kind, code]) => [code, kind]))
    const picks = params.get('skills') ? params.get('skills').split('.') : []
    const items = params.get('orders') ? params.get('orders').split('~') : []
    const orders = []
    for (const item of items) {
      const parts = item.split('.')
      const kind = kinds[parts[2]]
      if (!kind || parts.length !== (kind === 'move' ? 5 : 3) || !parts.every((p, i) => i === 2 || /^\d{1,5}$/.test(p))) return null
      const [wave, at, , x, y] = parts.map(Number)
      orders.push(kind === 'move' ? { wave, at, kind, x, y } : { wave, at, kind })
    }
    return clean({ skills: picks, orders })
  }

  const replayLinks = {
    idle: '#v=1&skills=&orders=',
    local: '#v=1&skills=signals.point&orders=1.9.m.300.341~1.1106.m.387.262~4.665.b~4.1115.b~4.1151.b~4.1959.b~5.1151.m.138.135~5.1162.b~5.1245.m.180.188~5.1329.m.180.283~5.1333.b~5.1420.m.180.380~5.1510.m.232.422~5.1602.m.329.422~5.1692.m.403.399~5.1781.m.403.304~5.1802.b~5.1872.m.403.209~5.1962.m.413.122~5.2048.m.508.122~5.2142.m.605.122~5.2232.m.673.151~5.2322.m.673.249',
    global: '#v=1&skills=marksman.order&orders=1.9.m.150.170~5.899.b~5.1150.m.140.140~5.1280.m.180.290~5.1333.b~5.1503.m.240.420~5.1651.m.403.320~5.1719.b~5.1780.m.403.159',
    hunter: '#v=1&skills=marksman.order&orders=1.360.m.66.135~1.480.m.180.201~1.600.m.180.156~1.720.m.180.156~1.840.m.180.156~1.848.b~1.960.m.136.135~1.1080.m.168.135~1.1200.m.180.156~1.1320.m.180.188~2.360.m.151.135~2.388.b~2.600.m.55.135~2.720.m.99.135~2.960.m.88.135~2.1080.m.104.135~2.1141.b~3.360.m.42.135~3.480.m.174.135~3.600.m.180.189~3.720.m.180.249~3.840.m.180.308~3.960.m.180.295~3.1080.m.180.282~3.1104.b~3.1200.m.180.180~3.1227.b~3.1320.m.135.135~3.1440.m.180.135~3.1440.b~3.1560.m.150.135~3.1680.m.180.269~4.360.m.97.135~4.480.m.180.294~4.600.m.180.320~4.720.m.210.423~4.840.m.343.423~4.960.m.368.423~4.1063.b~4.1080.m.441.123~4.1200.m.672.134~4.1320.m.356.423~4.1440.m.180.359~4.1453.b~4.1560.m.180.209~4.1680.m.180.275~4.1800.m.180.275~5.360.m.42.135~5.480.m.174.135~5.600.m.180.203~5.720.m.180.216~5.801.b~5.840.m.99.135~5.960.m.180.199~5.1080.m.180.344~5.1200.m.247.423~5.1293.b~5.1320.m.180.266~5.1440.m.180.380~5.1465.b~5.1550.b~5.1560.m.265.423~5.1680.m.393.423~5.1800.m.402.304~5.1920.m.574.123~5.2040.m.672.267'
  }

  function examples() {
    return Object.fromEntries(Object.entries(replayLinks).map(([name, hash]) => [name, decode(hash)]))
  }

  return {
    board, deploy, limits, towers, waves, ranks, skills, tiers,
    create, step, order, canRecord, choose, retry, takeOver, pending, chosen, outfit, kit, inRing, rallied, boost, ready, reach, over, result,
    unlocked, arm, walk, barrage, battle,
    simulate, encode, decode, examples
  }
})()

if (typeof module !== 'undefined') module.exports = Command
