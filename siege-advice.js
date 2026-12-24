const SiegeAdvice = (() => {
  const node = typeof module !== 'undefined'
  const campaign = node ? require('./siege.js') : Siege
  const forces = node ? require('./forces.js') : Forces
  const Hero = node ? require('./hero.js') : Drill
  const names = {
    red: 'Scout', blue: 'Fighter', yellow: 'Speeder', green: 'Gunship', carrier: 'Carrier', drone: 'Drone',
    bulwark: 'Bulwark', mender: 'Mender', blink: 'Blink', reaver: 'Reaver'
  }
  const good = .7
  const quick = 120

  const plural = (count, word) => count + ' ' + word + (count === 1 ? '' : 's')
  const either = list => list.length > 1 ? list.slice(0, -1).join(', ') + ' or ' + list.at(-1) : list[0]
  const both = list => list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : list[0]

  const landed = ({ armor }, shot) => shot.pierces ? shot.damage : Math.max(1, shot.damage - armor)

  // How well one shot handles each trick a ship can have, from 0 to 1, and how to say so.
  const tricks = {
    armor: {
      fits: (spec, shot, tech) => tech.includes('pierce') ? 1 : landed(spec, shot) / shot.damage,
      fact: ({ armor }) => 'armor ' + armor,
      weak: (spec, shot) => 'does ' + landed(spec, shot) + ' damage to them'
    },
    rush: {
      fits: ({ hp }, shot) => shot.slow || shot.damage >= hp / 5 ? 1 : .4,
      fact: () => 'sprint at half health',
      weak: () => 'can’t slow or stagger them'
    },
    heal: {
      fits: ({ heal }, shot) => shot.splash || shot.damage >= heal ? 1 : .5,
      fact: ({ heal }) => 'repair ' + heal + ' at a time',
      weak: (spec, shot) => 'hits for ' + shot.damage + ', less than one repair'
    },
    hatch: {
      fits: (spec, shot) => shot.splash || shot.chain || shot.targets || shot.chillRadius ? 1 : .5,
      fact: ({ hatch }) => 'each splits into ' + plural(hatch, 'drone'),
      weak: () => 'hits one ship at a time'
    },
    jump: {
      fits: (spec, shot) => shot.slow || shot.range >= 200 ? 1 : .5,
      fact: () => 'jump past a stretch of road',
      weak: (spec, shot) => 'reaches just ' + shot.range
    },
    speed: {
      fits: (spec, shot) => shot.slow || shot.interval <= .7 ? 1 : .45,
      fact: () => 'outrun slow reloads',
      weak: (spec, shot) => 'reloads in ' + shot.interval + 's'
    }
  }

  const trickOf = spec => Object.keys(tricks).find(key => key === 'speed' ? spec.speed > quick : spec[key])

  function road({ mode, game }) {
    const engine = campaign.engine(mode)
    const { paths, pads } = engine.sector(game)
    const bends = []
    const lengths = paths.map(path => {
      let length = 0
      path.forEach((point, i) => {
        if (i) length += Math.hypot(point[0] - path[i - 1][0], point[1] - path[i - 1][1])
        if (i && i < path.length - 1) bends.push({ at: length, x: point[0], y: point[1] })
      })
      return length
    })
    return { engine, lengths, bends, pads }
  }

  // Sites whose squad reaches one lane past a point.
  function covering(run, lane, from, reach) {
    const { engine, lengths, pads } = road(run)
    const spots = []
    for (let at = from; at < lengths[lane]; at += 40) spots.push(engine.locate(run.game, at, lane))
    const range = pad => reach ?? engine.stats(run.game.towers[pad], run.game).range
    return pads.flatMap(([x, y], pad) => (reach || run.game.towers[pad]) &&
      spots.filter(spot => Math.hypot(spot.x - x, spot.y - y) <= range(pad) - 20).length > 3 ? [pad] : [])
  }

  // Sites whose squad reaches the road between the rift and the base.
  function rear(run, reach) {
    const { at, lane } = forces.maps[run.game.sector].rift
    return covering(run, lane, at, reach)
  }

  function squadsOf({ mode, game }) {
    const engine = campaign.engine(mode)
    return game.towers.flatMap((tower, pad) => tower ? [{ pad, shot: engine.stats(tower, game) }] : [])
  }

  const power = ({ damage, interval, targets, chain, splash }) => damage / interval * (targets || chain || (splash ? 2 : 1))

  // The two trainings that land the hardest hits on this ship among those the player could buy next.
  function answers(run, spec, trick) {
    const { mode, game } = run
    const engine = campaign.engine(mode)
    return forces.units.infantry.next.map(unit => engine.stats({ unit }, game))
      .filter(shot => tricks[trick].fits(spec, shot, game.tech) >= good)
      .sort((a, b) => (trick === 'armor' ? landed(spec, b) - landed(spec, a) : power(b) - power(a)))
      .slice(0, 2).map(shot => shot.unit)
  }

  function judge(run, type, count, name) {
    const spec = forces.rules(run.mode).enemies[type]
    const trick = trickOf(spec)
    const squads = squadsOf(run)
    if (!trick || !squads.length) return null
    const { fits, fact, weak } = tricks[trick]
    const rated = squads.map(({ shot }) => ({ shot, fit: fits(spec, shot, run.game.tech), power: power(shot) }))
    const total = rated.reduce((sum, squad) => sum + squad.power, 0)
    const fit = rated.reduce((sum, squad) => sum + squad.fit * squad.power, 0) / total
    const worst = rated.reduce((a, b) => b.fit < a.fit || b.fit === a.fit && b.power > a.power ? b : a)
    const able = [...new Set(rated.filter(squad => squad.fit >= good).map(({ shot }) => shot.name))]
    const units = able.length ? [] : answers(run, spec, trick)
    const help = able.length
      ? 'Your ' + both(able.slice(0, 2)) + (able.length > 1 ? ' handle them. Keep your hero near.' : ' handles them. Keep your hero beside it.')
      : units.length ? either(units.map(id => forces.units[id].name)) + ' answers this.' : ''
    return {
      kind: trick, type, units, weight: count * spec.lives * (1 - fit),
      title: name + ': ' + fact(spec),
      text: (worst.fit < good ? 'Your ' + worst.shot.name + ' ' + weak(spec, worst.shot) + '. ' : '') + help
    }
  }

  function incoming({ mode, game }) {
    return campaign.engine(mode).fleet(game, game.wave + 1)
  }

  const sum = (groups, by) => groups.reduce((total, group) => total + by(group), 0)

  function riftThreat(run, groups) {
    const { enemies } = forces.rules(run.mode)
    const through = groups.filter(group => group.at)
    if (!through.length) return null
    const count = sum(through, group => group.count)
    const behind = rear(run)
    const squads = squadsOf(run)
    const share = sum(squads.filter(({ pad }) => behind.includes(pad)), ({ shot }) => power(shot)) / (sum(squads, ({ shot }) => power(shot)) || 1)
    const able = [...new Set(squads.filter(({ pad }) => behind.includes(pad)).map(({ shot }) => shot.name))]
    return {
      kind: 'rift', type: through[0].type, units: [], weight: sum(through, group => group.count * enemies[group.type].lives) * Math.max(0, 1 - share * 2),
      title: plural(count, 'ship') + (count === 1 ? ' arrives' : ' arrive') + ' at the rift',
      text: behind.length ? (able.length > 1 ? 'Your ' + both(able) + ' cover' : 'Only your ' + able[0] + ' covers') + ' that stretch. Walk there when they land.'
        : 'No squad covers the road behind it. Recruit ' +
          (run.game.gold >= forces.units.infantry.cost && run.game.towers.includes(null) ? 'at the glowing +.' : 'nearer your base.')
    }
  }

  // On a map with two roads, the one that carries more than the squads beside it can answer.
  function laneThreat(run, groups) {
    const { enemies } = forces.rules(run.mode)
    const { lengths } = road(run)
    const squads = squadsOf(run)
    if (lengths.length < 2 || !squads.length) return null
    const burden = ({ type, count }) => count * enemies[type].lives
    const loads = lengths.map((_, lane) => sum(groups, group => group.lane === undefined ? burden(group) / lengths.length : group.lane === lane ? burden(group) : 0))
    const guns = lengths.map((_, lane) => {
      const near = covering(run, lane, 0)
      return sum(squads.filter(({ pad }) => near.includes(pad)), ({ shot }) => power(shot))
    })
    const share = (list, lane) => list[lane] / (sum(list, v => v) || 1)
    const lane = share(loads, 1) - share(guns, 1) > share(loads, 0) - share(guns, 0) ? 1 : 0
    const gap = share(loads, lane) - share(guns, lane)
    if (gap < .15) return null
    const side = lane ? 'lower' : 'upper'
    return {
      kind: 'lane', lane, type: groups.find(group => group.lane === lane)?.type || groups[0].type, units: [], weight: loads[lane] * gap * 2,
      title: 'The ' + side + ' road needs more guns',
      text: guns[lane] ? 'It carries ' + Math.round(share(loads, lane) * 100) + '% of this fleet. Start your hero there or build beside it.' : 'Nothing covers it. Build beside it before you start.'
    }
  }

  // By now the player has met Gunships several times, and other tricks deserve the headline.
  const taught = 9

  function pinThreat(run, groups) {
    const { pin, enemies } = forces.rules(run.mode)
    const count = sum(groups.filter(group => group.type === pin.type), group => group.count)
    const squads = squadsOf(run)
    if (!count || run.game.wave + 1 < pin.from || !squads.length) return null
    const best = squads.reduce((a, b) => b.shot.sell > a.shot.sell ? b : a).shot
    return {
      kind: 'pin', type: pin.type, units: [], weight: count * enemies[pin.type].lives * (run.game.wave < taught ? .5 : .15),
      title: names[pin.type] + 's: pin your best defender',
      text: 'A pinned defender can’t fire for ' + pin.hold + 's. Stand your hero beside the ' + best.name + ' to stop it.'
    }
  }

  // What answers each mini-boss.
  const answersTo = {
    skipper: 'Chill it, or cover the road from end to end.',
    warden: 'Stand your hero beside your best site until it falls.',
    warlord: 'Slow him first, then save your heaviest hits.',
    queen: 'Hurt her early on the road, with a blast close by.',
    surgeon: 'Drop your strike on it before the ships around it.',
    evergreen: 'Keep it in someone’s range all the way round.',
    twins: 'Wear both down together. Your hero can’t hold both roads.',
    golem: 'Pierce it, or hit it with something that does far more than 24.',
    thief: 'Arm both roads. It never stays on one.'
  }

  function chiefThreat(run, groups) {
    const { chief } = groups.find(group => group.chief) || {}
    if (!chief) return null
    const { type, name, fact, lives } = forces.rules(run.mode).chiefs[chief]
    return { kind: 'chief', type, chief, units: [], weight: lives * 2, title: name + ': ' + fact, text: answersTo[chief] }
  }

  function bossThreat(run, groups, name) {
    const { enemies } = forces.rules(run.mode)
    const boss = groups.find(group => enemies[group.type].barrier)
    if (!boss) return null
    const { lives, barriers = 1 } = enemies[boss.type]
    return {
      kind: 'barrier', type: boss.type, units: [], weight: lives * 1.5,
      title: name + ': ' + (barriers > 1 ? plural(barriers, 'barrier') : 'raises a barrier'),
      text: campaign.kit(run).strike ? 'Your barrage breaks a barrier in one hit. Save it and walk close.'
        : 'Every squad has to hit it at once. Keep your hero near the most of them.'
    }
  }

  // The one thing worth planning for in the coming wave, or null when the squads already have it covered.
  function threat(run) {
    const { game } = run
    if (game.phase !== 'ready' || !game.towers.some(Boolean)) return null
    const offer = run.contract && campaign.contract(run)
    const groups = [...incoming(run), ...(offer ? offer.ships : [])]
    const counts = new Map()
    for (const { type, count, chief } of groups) if (!chief) counts.set(type, (counts.get(type) || 0) + count)
    const found = [
      ...[...counts].map(([type, count]) => judge(run, type, count, names[type] + 's')),
      riftThreat(run, groups), laneThreat(run, groups), pinThreat(run, groups), chiefThreat(run, groups), bossThreat(run, groups, campaign.briefing(run).name)
    ].filter(Boolean)
    const worst = found.reduce((a, b) => b.weight > (a?.weight ?? 3) ? b : a, null)
    if (!worst) return null
    const { weight, ...advice } = worst
    return advice
  }

  // One change worth trying after a loss, from what got through.
  function sharpens({ mode, game }, type) {
    const { enemies, upgrades } = forces.rules(mode)
    return enemies[type].armor > 0 && campaign.engine(mode).unlocked(game, upgrades.evolveAfter) && game.towers.some(tower => tower?.type === 'dart' && !tower.unit && tower.level === 3)
  }

  // `banked` is what was left unspent when the wave started.
  function counter(run, leaks, banked = run.game.gold) {
    const { game } = run
    const found = [...leaks].map(([type, count]) => judge(run, type, count, names[type] + 's')).filter(Boolean)
    const worst = found.reduce((a, b) => b.weight > (a?.weight ?? 0) ? b : a, null)
    if (worst?.units.length) return worst.title + '. Train ' + either(worst.units.map(id => forces.units[id].name)) + (sharpens(run, worst.type) ? ', or evolve a Pulse into a Railgun' : '') + '.'
    if (run.contract) return 'The contract added ships to this wave. Try it without them.'
    const { cost } = forces.units.infantry
    if (banked >= cost && game.towers.includes(null)) return 'You had ' + banked + ' credits left. Spend them before you start.'
    if (campaign.rift(run)?.open && rear(run).length < 2) return 'Little covered the road behind the rift. Build nearer your base.'
    const [boss] = [...leaks.keys()].filter(type => forces.rules(run.mode).enemies[type].barrier)
    if (boss && campaign.kit(run).strike) return 'Save a strike or your barrage for the barrier. It breaks in one hit.'
    const green = game.towers.filter(tower => tower?.level === 1).length
    if (game.wave > 5 && green > 2) return green + ' of your defenders are still level 1. Raise a few to level 3 before you build more.'
    return worst ? worst.title + '. ' + worst.text : 'Walk with the lead ships. Defenders in your ring fire ' + campaign.kit(run).local + ' times as fast.'
  }

  // How far down the road the hero stands.
  function along({ mode, game, hero }) {
    const { engine, lengths } = road({ mode, game })
    let best = Infinity, near = 0
    lengths.forEach((length, lane) => {
      for (let at = 0; at < length; at += 20) {
        const { x, y } = engine.locate(game, at, lane)
        const gap = Math.hypot(x - hero.x, y - hero.y)
        if (gap < best) [best, near] = [gap, at]
      }
    })
    return near
  }

  // A spot by the next bend from which the ring still holds the squad.
  function footprint(run) {
    const { hero, game } = run
    const { bends, pads } = road(run)
    const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
    const squads = game.towers.flatMap((tower, pad) => tower ? [{ x: pads[pad][0], y: pads[pad][1] }] : [])
    if (!squads.length) return null
    const squad = squads.reduce((a, b) => gap(b, hero) < gap(a, hero) ? b : a)
    const near = along(run)
    const ahead = bends.filter(({ at }) => at > near + 40)
    const bend = (ahead.length ? ahead : bends).reduce((a, b) => gap(b, squad) < gap(a, squad) ? b : a)
    const part = Math.min(1, (campaign.kit(run).ring - 12) / gap(bend, squad))
    const [x, y] = Hero.destination(squad.x + (bend.x - squad.x) * part, squad.y + (bend.y - squad.y) * part)
    return { x: Math.round(x), y: Math.round(y) }
  }

  // The open site a new squad should take. Once the rift is near, the road behind it comes first.
  // The nearest open site to a point. A road short of guns comes first, then the ground behind the rift.
  function site(run, [x, y], weak) {
    const { pads } = road(run)
    const { units, maps } = forces
    const { at, lane } = maps[run.game.sector].rift
    const open = pads.map((_, pad) => pad).filter(pad => !run.game.towers[pad])
    if (!open.length) return null
    const beside = weak === undefined ? [] : covering(run, weak, 0, units.infantry.range).filter(pad => open.includes(pad) && !covering(run, 1 - weak, 0, units.infantry.range * .7).includes(pad))
    const behind = !beside.length && campaign.rift(run) && rear(run).length < 2 ? rear(run, units.infantry.range).filter(pad => open.includes(pad)) : []
    const portal = behind.length && road(run).engine.locate(run.game, at, lane)
    const [toX, toY] = portal ? [portal.x, portal.y] : [x, y]
    const gap = pad => Math.hypot(pads[pad][0] - toX, pads[pad][1] - toY)
    return (beside.length ? beside : behind.length ? behind : open).reduce((a, b) => gap(b) <= gap(a) ? b : a)
  }

  // The latest earlier wave that began with nearly the most shields, so going back undoes the damage and little else.
  // `lead` says that carrying on is the worse bet: too few shields to spare, or two losses already.
  function wayBack({ shields, falls, waves }, full) {
    const most = Math.max(...waves.map(wave => wave.shields))
    if (!waves.length || most <= shields && falls < 2) return null
    const { wave, shields: then } = waves.findLast(wave => wave.shields >= most - full * .15)
    return then > shields || falls > 1 ? { wave, shields: then, lead: falls > 1 || shields <= full * .4 } : null
  }

  // What a squad cost to train, cheapest step first. Levels 4 and 5 repeat the weapon.
  function lineage(unit, level = 0) {
    const parent = Object.keys(forces.units).find(id => forces.units[id].next.includes(unit))
    return [...parent ? lineage(parent) : [], unit, ...Array(Math.max(0, level - 3)).fill(unit)]
  }

  function goal(run, won) {
    const { medals: { lean, volunteer } } = forces
    const drawn = campaign.medals(run)
    const open = drawn.filter(({ id }) => !won.includes(id))
    // A frugal win is a different campaign. Offer it first only to someone who nearly had it.
    const next = open.find(({ id }) => id !== 'lean' || run.spent < lean.spend * 1.3) || open[0]
    if (!next) return null
    const { totalDamage } = run.game
    const how = {
      flawless: 'You lost ' + plural(totalDamage, 'shield') + ' this time.',
      first: 'Win without retrying a wave.',
      lean: 'Spend ' + (run.spent - lean.spend) + ' fewer credits.',
      book: 'Win without a nuke.',
      volunteer: 'You finished ' + run.contracts + ' of ' + volunteer.contracts + ' contracts.'
    }
    return { id: next.id, text: 'Next, try ' + next.name + '. ' + how[next.id] }
  }

  // The mini-boss of the coming wave, whatever the biggest threat is.
  const chief = run => run.game.phase === 'ready' ? chiefThreat(run, incoming(run)) : null

  return { threat, chief, counter, footprint, along, site, rear, wayBack, lineage, goal }
})()

if (typeof module !== 'undefined') module.exports = SiegeAdvice
