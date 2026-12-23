const Siege = (() => {
  const node = typeof module !== 'undefined'
  const Engine = node ? require('./game.js') : Game
  const Hero = node ? require('./hero.js') : Drill
  const Officer = node ? require('./command.js') : Command
  const Raid = node ? require('./mothership.js') : Mothership
  const forces = node ? require('./forces.js') : Forces
  const dt = 1 / 60
  const { board } = Officer
  const post = [184, 270]
  const uplink = 160

  const campaigns = Object.fromEntries(Object.keys(forces.modes).map(mode => {
    const rules = forces.rules(mode)
    return [mode, { engine: Engine.withRules(rules), rules, advancedAfter: rules.upgrades.evolveAfter }]
  }))

  function campaign(mode) {
    if (!Object.hasOwn(campaigns, mode)) throw new Error('Unknown Siege difficulty: ' + mode)
    return campaigns[mode]
  }

  function engine(mode) {
    return campaign(mode).engine
  }

  // Mulberry32. The same seed and salt always give the same roll.
  function roll(seed, salt) {
    let t = seed + Math.imul(salt, 0x6D2B79F5) | 0
    t = Math.imul(t ^ t >>> 15, t | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32
  }

  function draw(seed, salt, items, count) {
    const left = [...items]
    return Array.from({ length: count }, (_, i) => left.splice(Math.floor(roll(seed, salt * 31 + i) * left.length), 1)[0])
  }

  function contractsOf(seed) {
    const { draws, early, late } = forces.contracts
    const waves = draws.flatMap(({ waves, count }, i) => draw(seed, i + 1, waves, count))
    const offers = [...draw(seed, 3, early, 1), ...draw(seed, 4, late, 2)]
    return new Map(waves.map((wave, i) => [wave, offers[i]]))
  }

  function create(mode = 'standard', seed = Math.floor(Math.random() * 2 ** 32)) {
    const [x, y] = post
    const game = engine(mode).newGame('vega')
    const run = {
      mode, seed: seed >>> 0, game,
      hero: { x, y, target: null, cooldown: 0 }, rank: 0, merit: 0, skills: [],
      frame: 0, paused: false, queued: false,
      ufo: null, intercept: false, salvage: 0, contract: false, contracts: 0,
      nuked: false, nuking: false, spent: 0, retries: 0, tally: game.towers.map(() => null)
    }
    Officer.arm(run, kit(run))
    return run
  }

  function kit(run) {
    const k = outfit(run, run.skills)
    if (!k.strike || !run.game.tech.includes('drive')) return k
    const { kills } = campaign(run.mode).rules.tech.drive
    return { ...k, strike: { ...k.strike, charge: k.strike.charge - kills } }
  }

  function outfit({ rank }, skills) {
    return Officer.outfit(rank, skills, forces.skills)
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

  function upcoming({ game: { phase, wave } }) {
    return phase === 'ready' ? wave + 1 : wave
  }

  function rift(run) {
    const { mode, game } = run
    if (upcoming(run) < forces.rift.announce) return null
    const { locate, fleet } = engine(mode)
    return { ...locate(game, forces.rift.at), open: game.phase === 'running' && fleet(game, game.wave).some(group => group.at) }
  }

  function contract(run) {
    const offer = run.game.phase === 'ready' && contractsOf(run.seed).get(upcoming(run))
    return offer ? structuredClone(offer) : null
  }

  function salvageChoices({ seed, salvage, game: { tech } }) {
    if (!salvage) return []
    const left = Object.keys(forces.salvage).filter(id => !tech.includes(id))
    return draw(seed, 10 + tech.length, left, Math.min(3, left.length))
  }

  // Shields the repair drones would give back right now.
  function repairs({ mode, game }) {
    const { lives, tech } = campaign(mode).rules
    return Math.ceil((lives - game.lives) * tech.repair.restore)
  }

  function canNuke(run) {
    const { mode, game, nuked } = run
    return !nuked && game.phase === 'running' && game.enemies.length > 0 && engine(mode).unlocked(game, forces.nuke.after)
  }

  function doomed({ mode, game }) {
    const [lead] = game.enemies
    if (!lead) return []
    const { pads } = engine(mode).sector(game)
    const gap = pad => Math.hypot(pads[pad][0] - lead.x, pads[pad][1] - lead.y)
    return pads.map((_, pad) => pad).filter(pad => game.towers[pad]).sort((a, b) => gap(a) - gap(b)).slice(0, forces.nuke.squads)
  }

  // Credits the squads lost to the nuke would pay back.
  function refund(run) {
    const { mode, game } = run
    return doomed(run).reduce((sum, pad) => sum + Math.floor(engine(mode).stats(game.towers[pad], game).sell * forces.nuke.refund), 0)
  }

  function partners({ mode, game }, pad) {
    const { reach, level } = forces.platoon
    const squad = game.towers[pad]
    if (game.phase !== 'ready' || squad?.level !== level || squad.platoon) return []
    const { pads } = engine(mode).sector(game)
    const [x, y] = pads[pad]
    return pads.flatMap(([px, py], from) => {
      const other = game.towers[from]
      return from !== pad && other?.unit === squad.unit && !other.platoon && Math.hypot(px - x, py - y) <= reach ? [from] : []
    })
  }

  function medals(run) {
    const { game, retries, spent, nuked, contracts } = run
    const cleared = game.phase === 'running' || game.phase === 'lost' ? game.wave - 1 : game.wave
    const missed = [...contractsOf(run.seed).keys()].filter(wave => wave <= cleared).length > contracts
    const lost = { flawless: game.totalDamage > 0, first: retries > 0, lean: spent > forces.medals.lean.spend, book: nuked, volunteer: missed }
    return Object.entries(forces.medals).map(([id, { name, text }]) =>
      ({ id, name, text, state: lost[id] ? 'lost' : game.phase === 'won' ? 'earned' : 'open' }))
  }

  function airborne({ ufo }) {
    return ufo?.status === 'incoming' || ufo?.status === 'flying'
  }

  function canReachUfo({ mode, game, ufo }, pad) {
    const tower = game.towers[pad]
    const { activeMinX, activeMaxX } = Raid.config.ufo
    if (!tower || tower.pin > 0 || ufo?.status !== 'flying' || ufo.x < activeMinX || ufo.x > activeMaxX) return false
    const { sector, stats } = engine(mode)
    const [x, y] = sector(game).pads[pad]
    return Math.hypot(ufo.x - x, ufo.y - y) <= stats(tower, game).range + uplink
  }

  function enlist(run, pad, id, tower) {
    const { game } = run
    const { cost, type, level } = forces.units[id]
    if (game.gold < cost) return false
    game.gold -= cost
    run.spent += cost
    game.towers[pad] = { ...tower, unit: id, type, level }
    return true
  }

  const orders = {
    build(run, { pad }) {
      if (!Number.isInteger(pad) || run.game.towers[pad] !== null || !enlist(run, pad, 'infantry', { cooldown: 0 })) return false
      run.tally[pad] = null
      return true
    },
    upgrade(run, { pad, id }) {
      const { mode, game } = run
      const tower = Number.isInteger(pad) && game.towers[pad]
      if (!tower || tower.platoon || !forces.units[tower.unit].next.includes(id)) return false
      const { engine, advancedAfter } = campaign(mode)
      const advanced = !forces.units[id].next.length
      return (!advanced || engine.unlocked(game, advancedAfter)) && enlist(run, pad, id, tower)
    },
    merge(run, { pad, from }) {
      const { towers } = run.game
      if (!Number.isInteger(pad) || !partners(run, pad).includes(from)) return false
      towers[pad] = { ...towers[pad], platoon: true }
      towers[from] = null
      return true
    },
    sell: ({ mode, game, nuking }, { pad }) => !nuking && engine(mode).sell(game, pad),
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
      const { mode, game } = run
      if (!salvageChoices(run).includes(id) || !engine(mode).grant(game, id)) return false
      run.salvage--
      if (id === 'repair') game.lives += repairs(run)
      return true
    },
    contract(run) {
      if (!contract(run)) return false
      run.contract = !run.contract
      return true
    },
    start(run) {
      const { mode, game } = run
      const extra = run.contract && contract(run)
      if (!engine(mode).start(game)) return false
      const { wave, hp } = forces.flyover
      if (extra) reinforce(game, extra.ships)
      run.tally = game.tally = game.towers.map(() => null)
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
    barrage(run) {
      if (!canBarrage(run)) return false
      run.queued = true
      return true
    },
    nuke(run) {
      if (!canNuke(run)) return false
      run.nuked = run.nuking = true
      return true
    },
    intercept(run) {
      if (!airborne(run)) return false
      run.intercept = !run.intercept
      return true
    }
  }

  function reinforce(game, ships) {
    const late = ships.flatMap(({ count, ...ship }) => Array(count).fill({ ...ship, gap: forces.contracts.gap, unpaid: true }))
    game.queue.splice(Math.ceil(game.queue.length / 2), 0, ...late)
    game.waveTotal = game.queue.length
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

  function detonate(run) {
    const { mode, game } = run
    const { enemies } = campaign(mode).rules
    const [{ x, y }] = game.enemies
    const pads = doomed(run)
    const events = [{ kind: 'nuke', x, y, pads }]
    game.gold += refund(run)
    for (const pad of pads) game.towers[pad] = null
    game.enemies = game.enemies.filter(ship => {
      if (enemies[ship.type].barrier) {
        ship.barrier = 0
        ship.hp = Math.max(1, ship.hp - Math.round(ship.maxHp * forces.nuke.bossDamage))
        return true
      }
      events.push({ kind: 'pop', type: ship.type, x: ship.x, y: ship.y, nuke: true })
      return false
    })
    return events
  }

  function ground({ enemies }) {
    for (const ship of enemies) if (ship.jumpAt && ship.chill > 0) ship.jumpAt = ship.warp = 0
  }

  function pinDown(run, pad, events) {
    const { mode, game } = run
    const { engine: { sector }, rules } = campaign(mode)
    const [x, y] = sector(game).pads[pad]
    game.towers[pad].pin = rules.pin.hold
    events.push({ kind: 'pin', pad, x, y })
  }

  function suppress(run, events) {
    const { mode, game, hero } = run
    const { engine: { sector, stats }, rules } = campaign(mode)
    const { pin } = rules
    const { towers, wave } = game
    const { pads } = sector(game)
    const gap = (pad, { x, y }) => Math.hypot(pads[pad][0] - x, pads[pad][1] - y)
    const guarded = pad => gap(pad, hero) <= pin.guard

    for (const [pad, tower] of towers.entries()) {
      if (!tower?.pin) continue
      tower.pin = Math.max(0, tower.pin - dt)
      if (tower.pin && !guarded(pad)) continue
      const [x, y] = pads[pad]
      events.push({ kind: 'free', pad, x, y, by: tower.pin ? 'hero' : 'time' })
      delete tower.pin
    }
    if (wave < pin.from) return

    const open = pad => towers[pad] && !towers[pad].pin && !guarded(pad)
    const worth = pad => stats(towers[pad], game).sell
    const aimedAt = new Set(game.enemies.flatMap(({ aim }) => aim ? [aim.pad] : []))
    const pick = ship => towers.reduce((best, _, pad) =>
      open(pad) && !aimedAt.has(pad) && gap(pad, ship) <= pin.range && (best === null || worth(pad) > worth(best)) ? pad : best, null)

    for (const ship of game.enemies) {
      if (ship.type !== pin.type || ship.distanceAlongPath < rules.safeEntryPixels) continue
      if (ship.aim) {
        const { aim } = ship
        aim.left = Math.max(0, aim.left - dt)
        if (aim.left && open(aim.pad)) continue
        if (open(aim.pad)) pinDown(run, aim.pad, events)
        delete ship.aim
        ship.rest = pin.rest
        continue
      }
      if (ship.rest > 0) {
        ship.rest -= dt
        continue
      }
      const pad = pick(ship)
      if (pad === null) continue
      ship.aim = { pad, left: pin.aim, total: pin.aim }
      aimedAt.add(pad)
      events.push({ kind: 'aiming', pad, x: ship.x, y: ship.y })
    }
    if (!pin.barriers) return
    for (const { kind, x, y } of events.filter(e => e.kind === 'barrier')) {
      const pad = pick({ x, y })
      if (pad !== null) pinDown(run, pad, events)
    }
  }

  function divert(run, pad, shot, events) {
    if (!run.intercept || !canReachUfo(run, pad)) return false
    const { ufo } = run
    const { x, y } = ufo
    const { hp } = ufo
    ufo.hp = Math.max(0, hp - Math.round(shot.damage))
    const row = run.tally[pad] ??= { unit: shot.unit, damage: 0, kills: 0 }
    row.damage += hp - ufo.hp
    events.push({ kind: 'shot', pad, x, y, from: null, radius: shot.splash || shot.chillRadius })
    if (!ufo.hp) {
      run.salvage++
      events.push(depart(run, 'down', 'down'))
    }
    return true
  }

  function finish(run) {
    const { game: { phase, wave, towers }, hero } = run
    hero.target = null
    hero.cooldown = 0
    for (const tower of towers) if (tower) delete tower.pin
    const events = airborne(run) ? [depart(run, 'escaped', 'escape')] : []
    if (phase === 'lost') return [...events, { kind: 'lost', wave }]
    if (run.contract) {
      run.contracts++
      run.salvage++
    }
    run.contract = false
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
    // A barrage in the same moment can leave the nuke nothing to hit. It stays in hand.
    if (run.nuking && game.enemies.length) events.push(...detonate(run))
    else if (run.nuking) run.nuked = false
    run.nuking = false
    Officer.walk(hero, k.speed)
    const { rank } = run
    events.push(...fly(run), ...Officer.battle(run, k, combat, (...fired) => divert(run, ...fired)))
    if (run.rank !== rank) Officer.arm(run, kit(run))
    if (game.phase === 'running') suppress(run, events)
    if (game.tech.includes('shatter')) ground(game)
    run.frame++
    if (game.phase !== 'running') events.push(...finish(run))
    return events
  }

  return {
    create, engine, kit, outfit, rallied, choices, canBarrage, canReachUfo, order, step,
    canNuke, doomed, refund, repairs, partners, contract, salvageChoices, medals, rift
  }
})()

if (typeof module !== 'undefined') module.exports = Siege
