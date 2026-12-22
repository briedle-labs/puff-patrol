const Lab = (() => {
  const browser = typeof module === 'undefined'
  const rules = browser ? RULES : require('../rules.js')
  const Engine = browser ? Game : require('../game.js')
  const HeroDrill = browser ? Drill : require('../hero.js')
  const sector = 'vega'
  const dt = 1 / 60
  const pads = rules.sectors[sector].pads
  const board = { width: 900, height: 576 }
  const limits = { budget: 5000, groups: 10, count: 99, ships: 200, gap: [0.1, 5], level: 3, actions: 100, frames: 60 * 60 * 18, hash: 10000 }

  function revision() {
    const text = JSON.stringify([rules, HeroDrill.soldier, HeroDrill.ranks, HeroDrill.promotionKills])
    let hash = 0x811c9dc5
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
    return (hash >>> 0).toString(16).padStart(8, '0')
  }

  function check(ok, message) {
    if (!ok) throw new Error(message)
  }

  const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
  const between = (v, min, max) => Number.isFinite(v) && v >= min && v <= max
  const known = (table, key) => typeof key === 'string' && Object.hasOwn(table, key)

  function legal(action, hero) {
    return !!action && whole(action.frame, 0, limits.frames - 1) &&
      (action.kind === 'strike' || (action.kind === 'move' && hero)) &&
      between(action.x, 0, board.width) && between(action.y, 0, board.height)
  }

  function scenario(wave = 5) {
    check(whole(wave, 1, rules.waves.length), 'Choose a wave from 1 to ' + rules.waves.length)
    return {
      v: 1, revision: revision(), wave, budget: 350,
      groups: Engine.wavePlan(wave, sector).map(({ type, count, gap }) => ({ type, count, gap })),
      towers: [], hero: false, actions: []
    }
  }

  function preset() {
    const s = scenario(HeroDrill.wave)
    s.groups.push({ type: 'blink', count: 1, gap: 1 })
    s.towers.push({ pad: HeroDrill.tesla.pad, type: 'storm', level: HeroDrill.tesla.level })
    s.hero = true
    return s
  }

  function prepare(input) {
    check(input && typeof input === 'object', 'A Lab setup must be an object')
    check(input.v === 1, 'This setup is not in Lab format 1')
    const current = revision()
    check(input.revision === current, 'This setup was made with rules ' + input.revision + '. This Lab runs rules ' + current + '.')
    const { wave, budget, groups, towers, hero, actions } = input
    check(whole(wave, 1, rules.waves.length), 'Choose a wave from 1 to ' + rules.waves.length)
    check(whole(budget, 0, limits.budget), 'Choose a budget from 0 to ' + limits.budget)
    check(Array.isArray(groups) && groups.length >= 1 && groups.length <= limits.groups && groups.every(g =>
      g && known(rules.enemies, g.type) && whole(g.count, 1, limits.count) && between(g.gap, ...limits.gap)),
      `Use 1 to ${limits.groups} groups of 1 to ${limits.count} known ships with gaps of ${limits.gap.join(' to ')} seconds`)
    check(groups.reduce((sum, g) => sum + g.count, 0) <= limits.ships, 'Send at most ' + limits.ships + ' ships')
    check(Array.isArray(towers) && towers.every(t =>
      t && whole(t.pad, 0, pads.length - 1) && known(rules.towers, t.type) && whole(t.level, 1, limits.level)),
      `Place known towers of level 1 to ${limits.level} on pads 0 to ${pads.length - 1}`)
    check(new Set(towers.map(t => t.pad)).size === towers.length, 'Place at most one tower on each pad')
    check(towers.every(t => t.target === undefined || Engine.priorities.includes(t.target)), 'Aim each tower at the first, last or weakest ship')
    check(typeof hero === 'boolean', 'Choose whether the hero joins')
    check(Array.isArray(actions) && actions.length <= limits.actions && actions.every(a => legal(a, hero)),
      `Use at most ${limits.actions} moves or strikes on the board before frame ${limits.frames}. Moves need the hero.`)
    const clean = {
      v: 1, revision: current, wave, budget,
      groups: groups.map(({ type, count, gap }) => ({ type, count, gap })),
      towers: towers.map(({ pad, type, level, target }) => target && target !== 'first' ? { pad, type, level, target } : { pad, type, level }),
      hero,
      actions: actions.map(({ frame, kind, x, y }) => ({ frame, kind, x, y })).sort((a, b) => a.frame - b.frame)
    }
    const game = Engine.newGame(sector)
    game.wave = wave - 1
    game.gold = budget
    for (const { pad, type, level, target } of clean.towers) {
      let bought = Engine.build(game, pad, type)
      for (let l = 1; bought && l < level; l++) bought = Engine.upgrade(game, pad)
      if (bought && (!target || Engine.aim(game, pad, target))) continue
      const cost = clean.towers.reduce((sum, t) => sum + rules.towers[t.type].cost * t.level, 0)
      throw new Error(`These towers cost ${cost} credits but the budget is ${budget}`)
    }
    return { scenario: clean, game, spent: budget - game.gold }
  }

  function drill(game, hero) {
    return Object.assign(HeroDrill.create({ hero, blinks: 0 }), { game, frame: 0, breach: null })
  }

  function advance(run) {
    const ships = run.game.enemies.slice()
    const events = HeroDrill.step(run, dt)
    const leak = !run.breach && events.find(e => e.kind === 'leak')
    if (leak) {
      const left = new Set(run.game.enemies)
      const { hp, maxHp } = ships.find(e => e.type === leak.type && e.hp > 0 && !left.has(e))
      run.breach = { frame: run.frame, type: leak.type, hp, maxHp }
    }
    run.frame++
    return events
  }

  function create(input) {
    const { scenario, game, spent } = prepare(input)
    Engine.start(game)
    game.queue = scenario.groups.flatMap(({ count, ...ship }) => Array(count).fill(ship))
    game.waveTotal = game.queue.length
    return Object.assign(drill(game, scenario.hero), { scenario, spent, next: 0, done: false })
  }

  function apply(session, { kind, x, y }) {
    if (kind === 'strike') return Engine.strike(session.game, { x, y })
    HeroDrill.command(session, x, y)
    return []
  }

  function step(session) {
    if (session.done) return []
    const events = []
    const { actions } = session.scenario
    while (actions[session.next]?.frame === session.frame) events.push(...apply(session, actions[session.next++]))
    events.push(...advance(session))
    session.done = session.game.phase !== 'running' || session.frame >= limits.frames
    return events
  }

  function act(session, { kind, x, y }) {
    check(!session.done, 'This run has ended')
    const action = { frame: session.frame, kind, x, y }
    check(legal(action, session.scenario.hero), 'Play a strike, or a move with the hero, on the board')
    action.x = Math.round(x)
    action.y = Math.round(y)
    const { actions } = session.scenario
    check(session.next < limits.actions, 'This run already holds ' + limits.actions + ' inputs')
    const events = apply(session, action)
    if (kind === 'move' || events.length) {
      actions.length = session.next
      session.next = actions.push(action)
    }
    return events
  }

  function result(session) {
    const { game, breach } = session
    return {
      shields: game.lives, lost: game.waveDamage, spent: session.spent, kills: game.pops, strikes: game.strikes,
      frames: session.frame, done: session.done, perfect: game.phase !== 'running' && !game.waveDamage,
      firstLeak: breach ? breach.frame : null, breach: breach && { ...breach }, escaped: { ...session.escaped }
    }
  }

  function run(input) {
    const session = create(input)
    while (!session.done) step(session)
    return result(session)
  }

  function snapshot(session) {
    return structuredClone(session)
  }

  function encode(input) {
    const json = JSON.stringify(prepare(input).scenario)
    return '#lab=' + btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  }

  const practice = {
    6: { pad: 4, type: 'storm', level: 3 },
    8: { pad: 8, type: 'cannon', level: 2 },
    9: { pad: 1, type: 'storm', level: 3, target: 'last' }
  }

  function decode(hash) {
    check(typeof hash === 'string' && hash.length <= limits.hash, 'This is not a Lab link or it is too long')
    const aim = /^#?aim=(\d+)$/.exec(hash)
    if (aim && practice[aim[1]]) {
      const tower = { ...practice[aim[1]] }
      const budget = rules.towers[tower.type].cost * tower.level
      return { ...scenario(Number(aim[1])), towers: [tower], budget }
    }
    const match = /^#?lab=([\w-]+)$/.exec(hash)
    check(match, 'This link has no Lab setup')
    let data
    try {
      data = JSON.parse(atob(match[1].replace(/-/g, '+').replace(/_/g, '/')))
    } catch {
      throw new Error('This Lab link is damaged')
    }
    return prepare(data).scenario
  }

  function tesla() {
    return pads.map((_, pad) => {
      const game = Engine.newGame(sector)
      Engine.build(game, pad, 'storm')
      const row = { pad, perfectWaves: 0, firstLeakWave: null, shields: 0, spent: rules.gold - game.gold, level: 1, breach: null, waves: [] }
      for (let wave = 1; wave <= 10 && game.phase === 'ready'; wave++) {
        const gold = game.gold
        while (Engine.upgrade(game, pad)) {}
        row.spent += gold - game.gold
        const { level } = game.towers[pad]
        const pops = game.pops
        Engine.start(game)
        const run = drill(game, false)
        while (game.phase === 'running') advance(run)
        const lost = game.waveDamage
        row.waves.push({ wave, level, lost, kills: game.pops - pops, frames: run.frame })
        if (!lost) row.perfectWaves++
        if (run.breach && !row.breach) {
          const { frame, type, hp, maxHp } = run.breach
          row.firstLeakWave = wave
          row.breach = { wave, level, ...run.breach,
            text: `Wave ${wave} at ${(frame / 60).toFixed(1)}s: a ${type} ship got past the level ${level} Tesla with ${hp} of ${maxHp} hull left` }
        }
        row.level = level
      }
      row.shields = game.lives
      return row
    })
  }

  return {
    get revision() { return revision() },
    limits, scenario, preset, create, step, act, result, run, snapshot, encode, decode, tesla
  }
})()

if (typeof module !== 'undefined') module.exports = Lab
