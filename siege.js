const Siege = (() => {
  const node = typeof module !== 'undefined'
  const Engine = node ? require('./game.js') : Game
  const Hero = node ? require('./hero.js') : Drill
  const Officer = node ? require('./command.js') : Command
  const Raid = node ? require('./mothership.js') : Mothership
  const forces = node ? require('./forces.js') : Forces
  const dt = 1 / 60
  const { board } = Officer
  const uplink = 160
  const { ranks } = forces
  const tiers = [...Officer.tiers, ...[2, 3].map(tier => Object.keys(forces.skills).filter(id => forces.skills[id].tier === tier))]

  const campaigns = Object.fromEntries(Object.keys(forces.modes).map(mode => {
    const rules = forces.rules(mode)
    return [mode, { engine: Engine.withRules(rules), rules }]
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

  // Each ten waves uses its own salts, and the first ten keep the ones saves already rely on.
  function contractsOf({ seed, game: { sector } }) {
    const pools = forces.contracts[sector]
    return new Map(forces.draws.flatMap(({ waves, count, pool }, i) => {
      const salt = i * 7
      const offers = draw(seed, salt + 3, pools[pool], count)
      return draw(seed, salt + 1, waves, count).map((wave, j) => [wave, offers[j]])
    }))
  }

  function create(mode = 'standard', seed = Math.floor(Math.random() * 2 ** 32), map = 'vega') {
    if (!Object.hasOwn(forces.maps, map)) throw new Error('Unknown Siege map: ' + map)
    const [x, y] = forces.maps[map].post
    const game = engine(mode).newGame(map)
    const run = {
      mode, seed: seed >>> 0, game,
      hero: { x, y, target: null, cooldown: 0 }, rank: 0, merit: 0, skills: [],
      frame: 0, paused: false, queued: false,
      ufo: null, intercept: false, salvage: 0, weapon: {}, charge: 0, contract: false, contracts: 0,
      nukes: 0, nuked: false, ruins: [], nuking: false, striking: null, endless: false, spent: 0, retries: 0, tally: game.towers.map(() => null)
    }
    arm(run)
    return run
  }

  function kit(run) {
    const k = outfit(run, run.skills)
    if (combined(run, k)) k.local += forces.combined
    const { tech } = run.game
    const battery = tech.includes('battery'), nova = tech.includes('nova')
    if (!k.strike || !battery && !nova) return k
    const numbers = campaign(run.mode).rules.tech
    const strike = { ...k.strike }
    if (battery) strike.charge = Math.round(strike.charge * numbers.battery.barrage)
    if (nova) Object.assign(strike, { damage: Math.round(strike.damage * numbers.nova.barrage), radius: strike.radius + numbers.nova.extraRadius })
    return { ...k, strike }
  }

  // Combined arms: a tower and a squad in the ring together both fire faster.
  function combined(run, k = outfit(run, run.skills)) {
    const { towers } = run.game
    let tower = false, squad = false
    for (const pad of Officer.rallied(run, k)) towers[pad].unit ? squad = true : tower = true
    return tower && squad
  }

  // The barrage has a weapon and a charge of its own beside the orbital strike's in run.game.
  function arm(run, k = kit(run)) {
    const { charge, damage, radius } = k.strike || { ...ranks[1].strike, radius: k.ring }
    run.weapon = { charge, damage, radius, fixed: true }
    run.charge = Math.min(run.charge, charge)
    return k
  }

  // Lets the engine fire the barrage as if it were the strike, then puts the strike back.
  function withBarrage(run, act) {
    const { game } = run
    const { weapon, charge, strikes } = game
    Object.assign(game, { weapon: run.weapon, charge: run.charge })
    const result = act(engine(run.mode))
    run.charge = game.charge
    Object.assign(game, { weapon, charge, strikes })
    return result
  }

  function outfit({ rank }, skills) {
    const k = Officer.outfit(rank, skills, forces.skills, ranks)
    // Drones come free with every Carrier, so they earn neither credits nor merit.
    k.unsung = 'drone'
    const { thunder, tempo } = forces.skills
    if (skills.includes('thunder')) k.strike = { ...k.strike, damage: Math.round(k.strike.damage * thunder.damage), radius: k.strike.radius + thunder.radius }
    if (skills.includes('tempo')) k.strike = { ...k.strike, charge: Math.round(k.strike.charge * tempo.charge) }
    return k
  }

  function rallied(run) {
    return Officer.rallied(run, kit(run))
  }

  function open({ game: { phase } }) {
    return phase === 'ready' || phase === 'running'
  }

  function choices(run) {
    const { rank, skills } = run
    return open(run) && skills.length < Officer.unlocked(rank, ranks) ? [...tiers[skills.length]] : []
  }

  function canBarrage(run) {
    const { strike } = kit(run)
    return !!strike && !run.queued && engine(run.mode).strikeCount({ ...run.game, weapon: strike, charge: run.charge }, run.hero) > 0
  }

  // Whether the orbital strike is charged, and with a spot, whether it would hit anything there.
  function canStrike(run, spot) {
    const { game, mode } = run
    const ready = game.phase === 'running' && !run.striking && game.charge >= game.weapon.charge
    return ready && (!spot || engine(mode).strikeCount(game, spot) > 0)
  }

  function upcoming({ game: { phase, wave } }) {
    return phase === 'ready' ? wave + 1 : wave
  }

  // The name and lesson of the wave being planned or fought. Endless rounds repeat the last ones.
  function briefing(run) {
    const waves = forces.waves(run.game.sector)
    const { repeat } = campaign(run.mode).rules.endless
    const wave = upcoming(run) - 1
    return waves[wave < waves.length ? wave : waves.length - repeat + (wave - waves.length) % repeat]
  }

  function rift(run) {
    const { mode, game } = run
    const { at, lane, announce } = forces.maps[game.sector].rift
    if (upcoming(run) < announce) return null
    const { locate, fleet } = engine(mode)
    return { ...locate(game, at, lane), open: game.phase === 'running' && fleet(game, game.wave).some(group => group.at) }
  }

  // `load` is the hull the contract adds, as a share of what the wave already brings.
  function contract(run) {
    const offer = run.game.phase === 'ready' && contractsOf(run).get(upcoming(run))
    if (!offer) return null
    const { engine: { fleet }, rules: { enemies } } = campaign(run.mode)
    const hull = ships => ships.reduce((sum, { type, count, might = 1 }) => sum + count * enemies[type].hp * might, 0)
    return { ...structuredClone(offer), load: hull(offer.ships) * forces.heavy[offer.pay.kind] / hull(fleet(run.game, upcoming(run))) }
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
    const { game, nukes, nuking } = run
    return nukes > 0 && !nuking && game.phase === 'running' && game.enemies.length > 0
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

  // The map's own goals, a star each, on top of the medals.
  function goals({ mode, game }) {
    const { type, count } = engine(mode).sector(game).goal
    const progress = { swarms: game.swarms, shot: game.bestShot, strikes: game.strikes }[type]
    const won = game.phase === 'won' || game.wave > forces.waves().length
    return [
      { id: 'clear', count: 1, progress: Number(won), done: won },
      { id: 'shields', count: 1, progress: Number(!game.totalDamage), done: game.totalDamage === 0 },
      { id: type, count, progress, done: progress >= count }
    ]
  }

  function partners({ mode, game }, pad) {
    const { reach, level } = forces.platoon
    const squad = game.towers[pad]
    if (game.phase !== 'ready' || !squad?.unit || squad.level !== level || squad.platoon) return []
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
    const ahead = [...contractsOf(run).keys()].filter(wave => wave > cleared).length
    const missed = contracts + ahead < forces.medals.volunteer.contracts
    const lost = { flawless: game.totalDamage > 0, first: retries > 0, lean: spent > forces.medals.lean.spend, book: nuked, volunteer: missed }
    return Object.entries(forces.medals).map(([id, { name, text }]) =>
      ({ id, name, text, state: lost[id] ? 'lost' : game.phase === 'won' || run.endless ? 'earned' : 'open' }))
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

  function enlist(run, pad, id, tower, { cost, level } = forces.units[id]) {
    const { game } = run
    if (game.gold < cost) return false
    game.gold -= cost
    run.spent += cost
    game.towers[pad] = { ...tower, unit: id, type: forces.units[id].type, level }
    return true
  }

  const discount = ({ mode, game }) => game.tech.includes('alloy') ? campaign(mode).rules.tech.alloy.discount : 0

  // Level 4 or 5 of an advanced squad or an evolved tower, open or not, or null when there is none.
  function elite(run, pad) {
    const { mode, game } = run
    const tower = game.towers[pad]
    const level = tower?.level + 1
    if (!tower || level < 4 || level > 5) return null
    const { evolveCost, evolveAfter, masterCost, masterAfter } = campaign(mode).rules.upgrades
    const wave = level === 4 ? evolveAfter : masterAfter
    const cost = tower.unit ? forces.price(tower.unit, level) : level === 4 ? evolveCost : masterCost
    return { level, cost: Math.round(cost * (1 - discount(run))), open: engine(mode).unlocked(game, wave), wave }
  }

  // The engine charges full price, so a discount is lent first and kept only if the purchase goes through.
  function purchase(run, price, act) {
    const { game } = run
    const { gold } = game
    const off = price ? price - Math.round(price * (1 - discount(run))) : 0
    game.gold += off
    if (!act(engine(run.mode), game)) {
      game.gold = gold
      return false
    }
    run.spent += gold - game.gold
    return true
  }

  const orders = {
    build(run, { pad, id = 'infantry' }) {
      if (!Number.isInteger(pad) || run.game.towers[pad] !== null) return false
      if (id === 'infantry' ? !enlist(run, pad, id, { cooldown: 0 }) : !purchase(run, 0, (engine, game) => engine.build(game, pad, id))) return false
      run.tally[pad] = null
      run.ruins = run.ruins.filter(ruin => ruin.pad !== pad)
      return true
    },
    upgrade(run, { pad, id }) {
      const { mode, game } = run
      const tower = Number.isInteger(pad) && game.towers[pad]
      if (!tower) return false
      const { engine, rules } = campaign(mode)
      if (!tower.unit) return id === undefined && purchase(run, tower.level === 4 && rules.upgrades.masterCost, (engine, game) => engine.upgrade(game, pad))
      if (tower.unit === id) {
        const next = elite(run, pad)
        return !!next?.open && enlist(run, pad, id, tower, next)
      }
      if (tower.platoon || !forces.units[tower.unit].next.includes(id)) return false
      const advanced = !forces.units[id].next.length
      return (!advanced || engine.unlocked(game, forces.advanced)) && enlist(run, pad, id, tower)
    },
    evolve(run, { pad, path }) {
      const { evolveCost } = campaign(run.mode).rules.upgrades
      return Number.isInteger(pad) && purchase(run, evolveCost, (engine, game) => engine.evolve(game, pad, path))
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
      arm(run)
      return true
    },
    tech(run, { id }) {
      const { mode, game } = run
      const mended = game.lives + repairs(run)
      if (!salvageChoices(run).includes(id) || !engine(mode).grant(game, id)) return false
      run.salvage--
      if (id === 'repair') game.lives = mended
      return true
    },
    contract(run) {
      if (!contract(run)) return false
      run.contract = !run.contract
      return true
    },
    start(run, { swarm = false }) {
      const { mode, game } = run
      const extra = run.contract && contract(run)
      if (typeof swarm !== 'boolean' || !engine(mode).start(game, swarm)) return false
      const hp = forces.flyover.waves[game.wave]
      if (extra) reinforce(game, extra)
      run.tally = game.tally = game.towers.map(() => null)
      run.frame = 0
      run.ufo = hp ? { ...Raid.position(0), hp, maxHp: hp, status: 'incoming' } : null
      arm(run)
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
    // The strike lands on the next step, so it can be aimed during a pause.
    strike(run, { x, y }) {
      if (!Number.isFinite(x) || !Number.isFinite(y) || !canStrike(run, { x, y })) return false
      run.striking = { x, y }
      return true
    },
    nuke(run) {
      if (!canNuke(run)) return false
      run.nukes--
      run.nuking = true
      return true
    },
    intercept(run) {
      if (!airborne(run)) return false
      run.intercept = !run.intercept
      return true
    },
    endless(run) {
      if (!engine(run.mode).continueEndless(run.game)) return false
      run.endless = true
      return true
    }
  }

  function reinforce(game, { ships, pay: { kind } }) {
    const late = ships.flatMap(({ count, ...ship }) => Array(count).fill({ ...ship, might: (ship.might || 1) * forces.heavy[kind], unpaid: true }))
    game.queue.splice(Math.ceil(game.queue.length / 2), 0, ...late)
    game.waveTotal = game.queue.length
  }

  function order(run, action) {
    return (open(run) || action?.kind === 'endless') && Object.hasOwn(orders, action?.kind) && orders[action.kind](run, action)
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
    run.nuked = true
    game.gold += refund(run)
    for (const pad of pads) {
      const { cooldown, pin, ...lost } = game.towers[pad]
      run.ruins.push({ pad, ...lost })
      game.towers[pad] = null
    }
    game.enemies = game.enemies.filter(ship => {
      if (ship.chief || enemies[ship.type].barrier) {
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

  function pinDown(run, pad, events, hold = campaign(run.mode).rules.pin.hold) {
    const { mode, game } = run
    const { engine: { sector }, rules } = campaign(mode)
    const [x, y] = sector(game).pads[pad]
    game.towers[pad].pin = game.tech.includes('ward') ? rules.tech.ward.hold : hold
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
    const pick = (ship, range = pin.range) => towers.reduce((best, _, pad) =>
      open(pad) && !aimedAt.has(pad) && gap(pad, ship) <= range && (best === null || worth(pad) > worth(best)) ? pad : best, null)

    // A large wing takes turns, so it never silences the whole base.
    const most = pin.most[Math.min(pin.most.length, Math.ceil(wave / 10)) - 1]
    const held = () => aimedAt.size + towers.filter(tower => tower?.pin > 0).length

    for (const ship of game.enemies) {
      const own = ship.chief && rules.chiefs[ship.chief].pin
      if (ship.type !== pin.type || ship.distanceAlongPath < rules.safeEntryPixels) continue
      if (ship.aim) {
        const { aim } = ship
        aim.left = Math.max(0, aim.left - dt)
        if (aim.left && open(aim.pad)) continue
        if (open(aim.pad)) pinDown(run, aim.pad, events, own?.hold)
        delete ship.aim
        ship.rest = own?.rest ?? pin.rest
        continue
      }
      if (ship.rest > 0) {
        ship.rest -= dt
        continue
      }
      const pad = own || held() < most ? pick(ship, own?.range) : null
      if (pad === null) continue
      const left = own?.aim ?? pin.aim
      ship.aim = { pad, left, total: left }
      aimedAt.add(pad)
      events.push({ kind: 'aiming', pad, x: ship.x, y: ship.y })
    }
    if (!pin.barriers || game.tech.includes('ward')) return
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
    const { unit, path, type } = run.game.towers[pad]
    const row = run.tally[pad] ??= { unit: unit || path || type, damage: 0, kills: 0 }
    row.damage += hp - ufo.hp
    events.push({ kind: 'shot', pad, x, y, from: null, radius: shot.splash || shot.chillRadius })
    if (!ufo.hp) {
      run.salvage++
      events.push(depart(run, 'down', 'down'))
    }
    return true
  }

  // What a cleared wave leaves behind besides its credits: a boss's spoils, a nuke, and the supplies the hero chose.
  function supply(run) {
    const { mode, game, skills } = run
    const { lives, spoils } = campaign(mode).rules
    const { medic, quartermaster } = forces.skills
    const spoil = spoils[game.wave]
    if (spoil) {
      game.gold += spoil.gold
      game.lives += Math.floor((lives - game.lives) * spoil.repair)
    }
    if (skills.includes('medic')) game.lives = Math.min(lives, game.lives + medic.shields)
    if (skills.includes('quartermaster')) game.gold += quartermaster.gold
    if (forces.drafts.includes(game.wave)) run.salvage++
    if (nukeAfter(game.wave)) run.nukes = Math.min(forces.nuke.hold, run.nukes + 1)
  }

  function nukeAfter(wave) {
    return wave % 10 === forces.nuke.after
  }

  function finish(run) {
    const { game: { phase, wave, towers }, hero } = run
    hero.target = null
    hero.cooldown = 0
    for (const tower of towers) if (tower) delete tower.pin
    const events = airborne(run) ? [depart(run, 'escaped', 'escape')] : []
    if (phase === 'lost') return [...events, { kind: 'lost', wave }]
    if (run.contract) {
      const { kind, amount } = contractsOf(run).get(wave).pay
      run.contracts++
      if (kind === 'upgrade') run.salvage += amount
      else if (kind === 'gold') run.game.gold += amount
      else run.game.lives = Math.min(campaign(run.mode).rules.lives, run.game.lives + amount)
    }
    run.contract = false
    supply(run)
    events.push({ kind: 'cleared', wave })
    if (phase === 'won') events.push({ kind: 'won' })
    return events
  }

  function step(run) {
    const { mode, game, hero } = run
    if (game.phase !== 'running' || run.paused) return []
    const combat = engine(mode)
    const k = arm(run)
    const events = run.queued ? withBarrage(run, engine => Officer.barrage(run, k, engine)) : []
    run.queued = false
    if (run.striking) events.push(...combat.strike(game, run.striking))
    run.striking = null
    // A barrage in the same moment can leave the nuke nothing to hit. It stays in hand.
    if (run.nuking && game.enemies.length) events.push(...detonate(run))
    else if (run.nuking) run.nukes++
    run.nuking = false
    Officer.walk(hero, k.speed)
    events.push(...fly(run))
    const fought = Officer.battle(run, k, combat, (...fired) => divert(run, ...fired), ranks)
    run.charge += fought.filter(({ kind }) => kind === 'pop').length
    events.push(...fought)
    if (events.some(({ kind }) => kind === 'barrier')) {
      game.charge = game.weapon.charge
      run.charge = Infinity
    }
    arm(run)
    if (game.phase === 'running') suppress(run, events)
    if (game.tech.includes('shatter')) ground(game)
    run.frame++
    if (game.phase !== 'running') events.push(...finish(run))
    return events
  }

  return {
    create, engine, kit, combined, arm, outfit, rallied, choices, canBarrage, canStrike, canReachUfo, order, step,
    canNuke, doomed, refund, repairs, partners, elite, contract, contractsOf, salvageChoices, medals, goals, rift, briefing, ranks, tiers
  }
})()

if (typeof module !== 'undefined') module.exports = Siege
