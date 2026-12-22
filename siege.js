const Siege = (() => {
  const node = typeof module !== 'undefined'
  const Engine = node ? require('./game.js') : Game
  const Hero = node ? require('./hero.js') : Drill
  const Officer = node ? require('./command.js') : Command
  const Raid = node ? require('./mothership.js') : Mothership
  const forces = node ? require('./forces.js') : Forces
  const dt = 1 / 60
  const { board } = Officer
  // The first bend. A Private here rallies the pads on both sides and covers the lane.
  const post = [184, 270]
  // The saucer flies high, so squads hit it from this far beyond their range on the lane.
  const uplink = 160

  const campaigns = Object.fromEntries(Object.keys(forces.modes).map(mode => {
    const rules = forces.rules(mode)
    return [mode, { engine: Engine.withRules(rules), advancedAfter: rules.upgrades.evolveAfter }]
  }))

  function campaign(mode) {
    if (!Object.hasOwn(campaigns, mode)) throw new Error('Unknown Siege difficulty: ' + mode)
    return campaigns[mode]
  }

  function engine(mode) {
    return campaign(mode).engine
  }

  function create(mode = 'standard') {
    const [x, y] = post
    const run = {
      mode, game: engine(mode).newGame('vega'),
      hero: { x, y, target: null, cooldown: 0 }, rank: 0, merit: 0, skills: [],
      frame: 0, paused: false, queued: false,
      ufo: null, intercept: false, salvage: false
    }
    Officer.arm(run, kit(run))
    return run
  }

  function kit(run) {
    return Officer.outfit(run.rank, run.skills)
  }

  function rallied(run) {
    return Officer.rallied(run, kit(run))
  }

  function open({ game: { phase } }) {
    return phase === 'ready' || phase === 'running'
  }

  function choices(run) {
    const { rank, skills } = run
    return open(run) && skills.length < Officer.unlocked(rank) ? [...Officer.tiers[skills.length]] : []
  }

  function canBarrage(run) {
    const { strike } = kit(run)
    return !!strike && !run.queued && engine(run.mode).strikeCount({ ...run.game, weapon: strike }, run.hero) > 0
  }

  function airborne({ ufo }) {
    return ufo?.status === 'incoming' || ufo?.status === 'flying'
  }

  function canReachUfo({ mode, game, ufo }, pad) {
    const tower = game.towers[pad]
    const { activeMinX, activeMaxX } = Raid.config.ufo
    if (!tower || ufo?.status !== 'flying' || ufo.x < activeMinX || ufo.x > activeMaxX) return false
    const { sector, stats } = engine(mode)
    const [x, y] = sector(game).pads[pad]
    return Math.hypot(ufo.x - x, ufo.y - y) <= stats(tower, game).range + uplink
  }

  function enlist(game, pad, id, tower) {
    const { cost, type, level } = forces.units[id]
    if (game.gold < cost) return false
    game.gold -= cost
    game.towers[pad] = { ...tower, unit: id, type, level }
    return true
  }

  const orders = {
    build({ game }, { pad }) {
      return Number.isInteger(pad) && game.towers[pad] === null && enlist(game, pad, 'infantry', { cooldown: 0 })
    },
    upgrade({ mode, game }, { pad, id }) {
      const tower = Number.isInteger(pad) && game.towers[pad]
      if (!tower || !forces.units[tower.unit].next.includes(id)) return false
      const { engine, advancedAfter } = campaign(mode)
      const advanced = !forces.units[id].next.length
      return (!advanced || engine.unlocked(game, advancedAfter)) && enlist(game, pad, id, tower)
    },
    sell: ({ mode, game }, { pad }) => engine(mode).sell(game, pad),
    aim: ({ mode, game }, { pad, id }) => engine(mode).aim(game, pad, id),
    move(run, { x, y }) {
      const { hero, game } = run
      if (!(x >= 0 && x <= board.width && y >= 0 && y <= board.height) || !Hero.command(run, x, y)) return false
      if (game.phase === 'ready') {
        [hero.x, hero.y] = hero.target
        hero.target = null
      }
      return true
    },
    skill(run, { id }) {
      if (!choices(run).includes(id)) return false
      run.skills.push(id)
      Officer.arm(run, kit(run))
      return true
    },
    tech(run, { id }) {
      const { game } = run
      if (!run.salvage || !Object.keys(forces.salvage).includes(id)) return false
      run.salvage = false
      game.tech.push(id)
      // The engine remembers each tower's shot. Fresh copies use the new technology at once.
      game.towers = game.towers.map(tower => tower && { ...tower })
      return true
    },
    start(run) {
      const { mode, game } = run
      if (!engine(mode).start(game)) return false
      const { wave, hp } = forces.flyover
      run.frame = 0
      run.ufo = game.wave === wave ? { ...Raid.position(0), hp, maxHp: hp, status: 'incoming' } : null
      Officer.arm(run, kit(run))
      return true
    },
    pause(run) {
      if (run.game.phase !== 'running') return false
      run.paused = !run.paused
      return true
    },
    // The next step fires it, before the hero walks out of position.
    barrage(run) {
      if (!canBarrage(run)) return false
      run.queued = true
      return true
    },
    intercept(run) {
      if (!airborne(run)) return false
      run.intercept = !run.intercept
      return true
    }
  }

  function order(run, action) {
    return open(run) && Object.hasOwn(orders, action?.kind) && orders[action.kind](run, action)
  }

  function depart(run, status, kind) {
    const { x, y } = run.ufo
    run.ufo.status = status
    run.intercept = false
    return { kind, x, y }
  }

  function fly(run) {
    if (!airborne(run)) return []
    const { enterAt, duration } = forces.flyover
    const progress = (run.frame * dt - enterAt) / duration
    if (progress < 0) return []
    Object.assign(run.ufo, Raid.position(progress), { status: 'flying' })
    return progress < 1 ? [] : [depart(run, 'escaped', 'escape')]
  }

  function divert(run, pad, shot, events) {
    if (!run.intercept || !canReachUfo(run, pad)) return false
    const { ufo } = run
    const { x, y } = ufo
    ufo.hp = Math.max(0, ufo.hp - Math.round(shot.damage))
    events.push({ kind: 'shot', pad, x, y, from: null, radius: shot.splash || shot.chillRadius })
    if (!ufo.hp) {
      run.salvage = true
      events.push(depart(run, 'down', 'down'))
    }
    return true
  }

  function finish(run) {
    const { game: { phase, wave }, hero } = run
    hero.target = null
    hero.cooldown = 0
    const events = airborne(run) ? [depart(run, 'escaped', 'escape')] : []
    if (phase === 'lost') return [...events, { kind: 'lost', wave }]
    events.push({ kind: 'cleared', wave })
    if (phase === 'won') events.push({ kind: 'won' })
    return events
  }

  function step(run) {
    const { mode, game, hero } = run
    if (game.phase !== 'running' || run.paused) return []
    const combat = engine(mode)
    const k = Officer.arm(run, kit(run))
    const events = run.queued ? Officer.barrage(run, k, combat) : []
    run.queued = false
    Officer.walk(hero, k.speed)
    const { rank } = run
    events.push(...fly(run), ...Officer.battle(run, k, combat, (...fired) => divert(run, ...fired)))
    if (run.rank !== rank) Officer.arm(run, kit(run))
    run.frame++
    if (game.phase !== 'running') events.push(...finish(run))
    return events
  }

  return { create, engine, kit, rallied, choices, canBarrage, canReachUfo, order, step }
})()

if (typeof module !== 'undefined') module.exports = Siege
