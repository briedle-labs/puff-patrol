// Plays scripted commanders through whole campaigns and prints a table for each question.
//   node lab/siege-sim.cjs                          every section, a minute or two on four cores
//   node lab/siege-sim.cjs --seeds 7                more tries in every section, for final numbers
//   node lab/siege-sim.cjs --only campaigns,losses  choose sections by their names in `table` below
//   node lab/siege-sim.cjs --maps ember --modes veteran
const os = require('node:os')
const path = require('node:path')
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads')

const build = pad => ({ kind: 'build', pad })
const train = (pad, ...ids) => ids.map(id => ({ kind: 'upgrade', pad, id }))
const squad = (pad, ...ids) => [build(pad), ...train(pad, ...ids)]
const merge = (pad, from) => ({ kind: 'merge', pad, from })

const weapons = { gunner: ['nest', 'minigun'], demolition: ['mortar', 'rocket'], marksman: ['sniper', 'railgun'], chemical: ['flame', 'acid'], science: ['cryo', 'tesla'] }
const branches = Object.keys(weapons)
const branchOf = weapon => branches.find(branch => weapons[branch].includes(weapon))
const paths = { dart: ['volley', 'rail'], cannon: ['quake', 'siege'], frost: ['glacier', 'prism'], storm: ['arc', 'surge'] }
const towerOf = path => Object.keys(paths).find(type => paths[type].includes(path))

// The order a sensible player fills each map: the first bends, then cover behind the rift, then the rest.
// Ember Divide takes its two roads in turn.
const sites = {
  vega: [2, 1, 0, 5, 8, 6, 7, 3, 9, 4],
  bloom: [3, 1, 7, 5, 8, 6, 0, 9, 4, 2],
  ember: [1, 2, 5, 3, 4, 6, 7, 8, 9, 0]
}

// Ten squads or towers in the order they are bought, named by what they end up as, and what to do with credits
// once twelve waves are cleared: fill every site first (wide), raise the front first (tall), or take turns (even).
const armies = {
  'Mixed arms': ['even', 'quake tesla volley railgun glacier rocket nest surge acid minigun'],
  Vanguard: ['tall', 'minigun arc quake cryo rail mortar volley sniper surge flame'],
  Skirmish: ['wide', 'mortar volley prism minigun siege tesla railgun arc nest quake'],
  Workshop: ['even', 'acid quake arc rocket volley cryo surge railgun siege minigun'],
  Towers: ['even', 'quake volley arc glacier rail quake surge siege prism volley'],
  'Heavy towers': ['tall', 'siege volley arc prism quake surge rail volley arc quake'],
  Squads: ['even', 'mortar tesla minigun railgun nest rocket cryo sniper acid flame'],
  'Fire teams': ['wide', 'rocket mortar cryo minigun acid railgun flame nest tesla mortar']
}
const kinds = { mixed: ['Mixed arms', 'Vanguard', 'Skirmish', 'Workshop'], towers: ['Towers', 'Heavy towers'], squads: ['Squads', 'Fire teams'] }

function plan(map, [policy, list]) {
  const kit = (typeof list === 'string' ? list.split(' ') : list).map((end, i) => {
    const pad = sites[map][i], type = towerOf(end)
    return type
      ? { recruit: [{ kind: 'build', pad, id: type }, { kind: 'upgrade', pad, level: 2 }], arm: [{ kind: 'upgrade', pad, level: 3 }],
        four: { kind: 'evolve', pad, path: end, level: 4 }, five: { kind: 'upgrade', pad, level: 5 } }
      : { recruit: squad(pad, branchOf(end)), arm: train(pad, end), four: { kind: 'upgrade', pad, id: end, level: 4 }, five: { kind: 'upgrade', pad, id: end, level: 5 } }
  })
  const recruit = i => kit[i].recruit, arm = i => kit[i].arm
  const opening = [recruit(0)[0], recruit(1)[0], recruit(0)[1], recruit(1)[1], recruit(2), recruit(3), arm(0), arm(1), recruit(4), arm(2), arm(3), recruit(5), arm(4), arm(5)].flat()
  const fill = [6, 7, 8, 9].flatMap(i => [...recruit(i), ...arm(i)])
  const four = kit.map(({ four }) => four), five = kit.map(({ five }) => five)
  const late = {
    wide: [...fill, ...four, ...five],
    tall: [...five.slice(0, 2).flatMap((step, i) => [four[i], step]), ...four.slice(2, 4), ...fill.slice(0, 6), ...five.slice(2, 4), ...four.slice(4, 6), ...fill.slice(6), ...four.slice(6), ...five.slice(4)],
    even: [...[0, 1, 2, 3].flatMap(i => [...fill.slice(i * 3, i * 3 + 3), four[i]]), ...five.slice(0, 2), ...four.slice(4), ...five.slice(2)]
  }
  return [...opening, ...late[policy]]
}

function load(root = path.join(__dirname, '..')) {
  return { Siege: require(path.join(root, 'siege.js')), Forces: require(path.join(root, 'forces.js')) }
}

function chance(seed) {
  let t = seed >>> 0
  return () => {
    t = t + 0x6D2B79F5 | 0
    let r = Math.imul(t ^ t >>> 15, t | 1)
    r ^= r + Math.imul(r ^ r >>> 7, r | 61)
    return ((r ^ r >>> 14) >>> 0) / 2 ** 32
  }
}

function commander({ Siege, Forces }, options) {
  const {
    mode = 'standard', map = 'vega', seed = 1, army = armies['Mixed arms'], hero = 'parked', barrage = false, strike = barrage, ufo = false,
    skills = null, tech = null, ban = null, contracts = false, nuke = false, waves = 30, delay = 1.5, tries = 3
  } = options
  let run = options.run || Siege.create(mode, seed, map)
  const engine = Siege.engine(mode)
  const { enemies } = Forces.rules(mode)
  const { pads } = engine.sector(run.game)
  const shopping = options.plan ? [...options.plan] : plan(map, army)
  const spots = []
  for (let x = 60; x <= 860; x += 40) for (let y = 90; y <= 530; y += 40) spots.push([x, y])
  const report = [], falls = []
  let due = [], random = chance(seed)

  // People act a moment after they see a reason to, and never twice after the same moment.
  const later = (kind, act) => { if (!due.some(d => d.kind === kind)) due.push({ kind, at: run.frame + delay * (.6 + random() * .8) * 60, act }) }
  const pick = list => list[Math.floor(random() * list.length)]

  // A step is done once the site holds the weapon at that level. The first open step that is not done comes next.
  function wanted({ kind, pad, id, level = 3 }) {
    const tower = run.game.towers[pad]
    if (kind === 'merge') return true
    if (kind === 'build') return !tower
    if (!tower || tower.platoon) return false
    if (!tower.unit) return !id && tower.level < level
    if (tower.unit === id) return tower.level > 2 && tower.level < level
    return !!id && Forces.units[tower.unit].next.includes(id)
  }

  // Closed for now, or waiting on an earlier step for the same site.
  function shut({ kind, pad, id, level }) {
    const tower = run.game.towers[pad]
    if (kind === 'build' || !tower) return false
    if (level > 3) return tower.level !== level - 1 || !Siege.elite(run, pad)?.open
    return !!id && !Forces.units[id].next.length && !engine.unlocked(run.game, Forces.advanced)
  }

  function manage() {
    for (let left; (left = Siege.choices(run)).length;) Siege.order(run, { kind: 'skill', id: skills?.find(id => left.includes(id)) || pick(left) })
    for (let left; (left = Siege.salvageChoices(run)).length;) {
      const id = tech?.find(id => left.includes(id)) || pick(left.filter(id => id !== ban))
      if (!Siege.order(run, { kind: 'tech', id })) break
    }
    for (let step; (step = shopping.find(step => wanted(step) && !shut(step)));) if (!Siege.order(run, step)) break
  }

  const inRange = (e, x, y, r) => e.distanceAlongPath > 66 && Math.hypot(e.x - x, e.y - y) <= r

  function bestSpot() {
    const kit = Siege.kit(run)
    const { game, hero: soldier } = run
    const squads = game.towers.flatMap((tower, pad) => {
      if (!tower) return []
      const [x, y] = pads[pad]
      const shot = engine.stats(tower, game)
      const busy = game.enemies.some(e => inRange(e, x, y, shot.range))
      const power = busy ? shot.damage / shot.interval * (shot.targets || shot.chain || (shot.splash ? 2 : 1)) : 0
      const pinned = tower.pin > 0 || game.enemies.some(e => e.aim?.pad === pad)
      return power ? [{ x, y, gain: power * (kit.local - kit.global), rescue: pinned ? power * kit.local : 0 }] : []
    })
    if (!squads.length) return null
    const value = ([x, y]) => {
      let sum = 0
      for (const s of squads) {
        const gap = Math.hypot(s.x - x, s.y - y)
        if (gap <= kit.ring) sum += s.gain
        if (gap <= 65) sum += s.rescue
      }
      if (game.enemies.some(e => inRange(e, x, y, kit.ring))) sum += kit.damage / kit.interval
      return sum
    }
    let best = value(soldier.target || [soldier.x, soldier.y]) * 1.15 + 1, to = null
    for (const spot of spots) {
      const v = value(spot) - Math.hypot(spot[0] - soldier.x, spot[1] - soldier.y) * .02
      if (v > best) [best, to] = [v, spot]
    }
    return to
  }

  // Walks to whichever squad has the most trouble in range, and to a pinned one that is close.
  function nearestFight() {
    const { game, hero: soldier } = run
    const [atX, atY] = soldier.target || [soldier.x, soldier.y]
    let best = 0, to = null
    game.towers.forEach((tower, pad) => {
      if (!tower) return
      const [x, y] = pads[pad]
      const { range } = engine.stats(tower, game)
      let trouble = 0
      for (const e of game.enemies) if (inRange(e, x, y, range)) trouble += enemies[e.type].lives * (1 + e.distanceAlongPath / (e.distanceAlongPath + e.remaining))
      const gap = Math.hypot(x - atX, y - atY)
      if (tower.pin > 0 && gap < 250) trouble *= 2
      if (gap < 60) trouble *= 1.3
      if (trouble > best) [best, to] = [trouble, gap < 60 ? null : [x, y + (y < 500 ? 40 : -40)]]
    })
    return to
  }

  function wantsBarrage() {
    const { strike } = Siege.kit(run)
    const { game, hero: soldier } = run
    if (!strike || run.queued || run.charge < strike.charge) return false
    const near = game.enemies.filter(e => inRange(e, soldier.x, soldier.y, strike.radius))
    return near.some(e => e.barrier > 0) || near.length >= 4 && !game.enemies.some(e => e.phases)
  }

  // A careful player drops it on a barrier or a crowd. A new one waits for a bigger crowd.
  function strikeSpot() {
    const { game } = run
    if (!Siege.canStrike(run)) return null
    const seen = game.enemies.filter(e => e.distanceAlongPath > 90)
    const boss = seen.find(e => e.barrier > 0) || seen.find(e => e.chief)
    if (boss) return { x: boss.x, y: boss.y }
    if (game.enemies.some(e => e.phases && e.hp < e.maxHp * .8)) return null
    let best = 4, spot = null
    for (const e of seen) {
      const near = seen.filter(o => Math.hypot(o.x - e.x, o.y - e.y) <= game.weapon.radius).length
      if (near > best) [best, spot] = [near, { x: e.x, y: e.y }]
    }
    return spot
  }

  function danger() {
    const late = run.game.enemies.filter(e => e.remaining < 220).reduce((sum, e) => sum + enemies[e.type].lives, 0)
    return late >= Math.min(8, run.game.lives)
  }

  function react() {
    const { frame, game } = run
    if (due.length) {
      const now = due.filter(d => d.at <= frame)
      if (now.length) due = due.filter(d => d.at > frame)
      for (const d of now) d.act()
    }
    if (frame % 15) return
    if (ufo && run.ufo?.status === 'flying' && !run.intercept) later('ufo', () => Siege.order(run, { kind: 'intercept' }))
    if (barrage && wantsBarrage()) later('barrage', () => wantsBarrage() && Siege.order(run, { kind: 'barrage' }))
    if (strike && strikeSpot()) later('strike', () => { const spot = strikeSpot(); if (spot) Siege.order(run, { kind: 'strike', ...spot }) })
    if (nuke && Siege.canNuke(run) && danger()) later('nuke', () => danger() && Siege.order(run, { kind: 'nuke' }))
    if (hero === 'moves' && frame % 30 === 0 || hero === 'follows' && frame % 120 === 0) {
      const spot = hero === 'moves' ? bestSpot() : nearestFight()
      if (spot) later('move', () => Siege.order(run, { kind: 'move', x: spot[0], y: spot[1] }))
    }
    if (hero !== 'parked' && frame % 60 === 0) manage()
  }

  function fight() {
    const { game } = run
    if (Siege.contract(run) && !run.contract && (Array.isArray(contracts) ? contracts.includes(game.wave + 1) : contracts === 'read' ? reads({ Forces }, run, Siege.contract(run)) : contracts)) Siege.order(run, { kind: 'contract' })
    if (Array.isArray(hero)) Siege.order(run, { kind: 'move', x: hero[0], y: hero[1] })
    due = []
    const { lives } = game, { gold } = game
    const full = !shopping.some(wanted)
    Siege.order(run, { kind: 'start' })
    let peak = 0
    while (game.phase === 'running') {
      react()
      Siege.step(run)
      if (game.enemies.length > peak) peak = game.enemies.length
    }
    return { wave: game.wave, seconds: run.frame / 60, lost: lives - game.lives, lives: game.lives, gold, full, peak }
  }

  let stuck = 0
  while (run.game.phase === 'ready' && run.game.wave < waves) {
    manage()
    options.before?.(run)
    const before = structuredClone(run)
    const row = fight()
    if (run.game.phase !== 'lost') {
      report.push(row)
      if (options.clean && row.lost > 0) break
      stuck = 0
      continue
    }
    falls.push(row.wave)
    if (stuck++ === tries) break
    run = Object.assign(before, { retries: before.retries + 1 })
    random = chance(seed * 1000 + falls.length)
  }
  const { game } = run
  const won = game.phase === 'won'
  return { run, report, falls, won, lives: game.phase === 'lost' ? 0 : game.lives, wave: game.phase === 'lost' ? game.wave - 1 : game.wave }
}

// A player who reads the offer: declines one that would swell the wave too much for what it pays, or pays what the base has no use for.
function reads({ Forces }, run, { pay: { kind, amount }, load }) {
  const { lives, gold } = run.game
  if (kind === 'upgrade') return load < 1.6
  return load < .65 && (kind === 'gold' ? gold < amount : Forces.rules(run.mode).lives - lives >= amount / 2)
}

const tiers = {
  parked: { hero: 'parked' },
  follows: { hero: 'follows', barrage: true, ufo: true, nuke: true },
  sharp: { hero: 'moves', barrage: true, ufo: true, nuke: true, delay: 1.1 }
}

const names = Object.keys(armies)
const mean = list => list.reduce((sum, v) => sum + v, 0) / list.length
const percent = list => Math.round(mean(list.map(Number)) * 100) + '%'
const seeds = ({ seeds }, share = 1) => Array.from({ length: Math.max(1, Math.round(seeds * share)) }, (_, i) => i + 1)
const cross = (...lists) => lists.reduce((rows, list) => rows.flatMap(row => list.map(item => [...row, item])), [[]])
const brief = ({ won, wave, falls, lives, report, run }) =>
  ({ won, wave, falls, lives, retries: falls.length, idle: report.find(row => row.full && row.gold > 600)?.wave ?? null, spent: run.spent,
    units: run.game.towers.filter(Boolean).map(({ unit, type, path, level }) => (unit || path || type) + level), tech: run.game.tech, skills: run.skills,
    waves: report.map(({ seconds, lost, gold }) => [seconds, lost, gold]) })

// Progress past a loss counts, so two armies that both lose can still be told apart.
const points = ({ won, wave, retries }) => (won ? 40 : wave) - Math.min(retries, 10) / 2

const groupBy = (rows, key) => {
  const groups = new Map()
  for (const row of rows) groups.set(key(row), [...(groups.get(key(row)) || []), row])
  return groups
}

const fielded = ({ mode }) => mode === 'standard' ? ['parked', 'follows', 'sharp'] : ['parked', 'follows', 'sharp']
const campaignJobs = shape => cross(shape.modes, shape.maps, names, seeds(shape)).flatMap(([mode, map, name, seed]) =>
  fielded({ mode }).filter(tier => tier !== 'parked' || seed <= Math.ceil(shape.seeds / 2)).map(tier => ({ mode, map, name, seed, tier })))
const playCampaign = (play, { mode, map, name, seed, tier }) => brief(play({ mode, map, seed, army: armies[name], ...tiers[tier] }))

// The same six-squad line each time with one weapon family leading it, or one opening pair, or nothing else at all.
const spine = ['quake', 'tesla', 'volley', 'railgun', 'rocket', 'glacier', 'nest', 'surge', 'mortar', 'minigun']
const lead = end => ['even', spine.filter(other => other !== end).slice(0, 7).toSpliced(1, 0, end).toSpliced(3, 0, end).toSpliced(5, 0, end)]
const lines = {
  ...Object.fromEntries([...Object.values(weapons), ...Object.values(paths)].flat().map(end => ['three ' + end, lead(end)])),
  ...Object.fromEntries([...Object.entries(weapons), ...Object.entries(paths)].map(([kind, ends]) => ['only ' + kind, ['even', Array.from({ length: 10 }, (_, i) => ends[i % 2])]])),
  ...Object.fromEntries(['wide', 'tall', 'even'].map(policy => ['buys ' + policy, [policy, armies['Mixed arms'][1]]]))
}

const solo = (id, path) => pad => [{ kind: 'build', pad, id }, { kind: 'upgrade', pad, level: 2 }, { kind: 'upgrade', pad, level: 3 }, { kind: 'evolve', pad, path, level: 4 }]
const soloists = {
  Pulse: solo('dart', 'rail'), Cannon: solo('cannon', 'siege'), Cryo: solo('frost', 'prism'), Tesla: solo('storm', 'surge'),
  ...Object.fromEntries([['Minigun', 'gunner', 'minigun'], ['Mortar', 'demolition', 'mortar'], ['Railgun', 'marksman', 'railgun'], ['Flame', 'chemical', 'flame'], ['Shock Team', 'science', 'tesla']]
    .map(([name, ...ids]) => [name, pad => squad(pad, ...ids)]))
}

const table = {
  campaigns: {
    title: 'Campaigns won and average last wave cleared. A lost wave is retried three times. The hero parks, follows the fight like a new player, or moves and times barrages well',
    share: 'campaigns',
    finish: (results, shape) => [['mode', 'map', 'parked', '', 'follows', '', 'sharp', '', 'parked cleared 15', 'retries'],
      ...cross(shape.modes, shape.maps).map(([mode, map]) => {
        const rows = tier => results.filter(({ job }) => job.mode === mode && job.map === map && job.tier === tier).map(({ row }) => row)
        return [mode, map, ...['parked', 'follows', 'sharp'].flatMap(tier => [percent(rows(tier).map(r => r.won)), mean(rows(tier).map(r => r.wave)).toFixed(1)]),
          percent(rows('parked').map(r => r.wave >= 15)), mean(rows('follows').map(r => r.retries)).toFixed(1)]
      })]
  },
  armies: {
    title: 'Campaigns won by army, following hero on Standard and moving hero on Veteran',
    share: 'campaigns',
    finish: (results, shape) => [['army', ...cross(shape.modes, shape.maps).map(pair => pair.join(' '))], ...names.map(name => [name,
      ...cross(shape.modes, shape.maps).map(([mode, map]) => percent(results.filter(({ job }) => job.name === name && job.mode === mode && job.map === map &&
        job.tier === (mode === 'standard' ? 'follows' : 'sharp')).map(({ row }) => row.won)))])]
  },
  mix: {
    title: 'Campaigns won and average last wave cleared by kind of army, same heroes',
    share: 'campaigns',
    finish: (results, shape) => [['army', ...cross(shape.modes, shape.maps).map(pair => pair.join(' '))], ...Object.entries(kinds).map(([kind, list]) => [kind,
      ...cross(shape.modes, shape.maps).map(([mode, map]) => {
        const rows = results.filter(({ job }) => list.includes(job.name) && job.mode === mode && job.map === map && job.tier === (mode === 'standard' ? 'follows' : 'sharp')).map(({ row }) => row)
        return percent(rows.map(r => r.won)) + ' ' + mean(rows.map(r => r.wave)).toFixed(1)
      })])]
  },
  losses: {
    title: 'Share of all lost waves by wave (%), same heroes. The last column is the largest',
    share: 'campaigns',
    finish: (results, shape) => [['mode', 'map', 'losses', ...Array.from({ length: 30 }, (_, i) => i + 1), 'most'],
      ...cross(shape.modes, shape.maps).map(([mode, map]) => {
        const falls = results.filter(({ job }) => job.mode === mode && job.map === map && job.tier === (mode === 'standard' ? 'follows' : 'sharp')).flatMap(({ row }) => row.falls)
        const share = Array.from({ length: 30 }, (_, i) => Math.round(falls.filter(wave => wave === i + 1).length / (falls.length || 1) * 100))
        return [mode, map, falls.length, ...share.map(v => v || '.'), Math.max(...share)]
      })]
  },
  waves: {
    title: 'Average wave: seconds / shields lost / credits in hand at the start, following hero on Standard',
    share: 'campaigns',
    finish: (results, shape) => [['map', ...Array.from({ length: 30 }, (_, i) => i + 1)], ...shape.maps.map(map => {
      const rows = results.filter(({ job }) => job.mode === 'standard' && job.map === map && job.tier === 'follows').map(({ row }) => row)
      return [map, ...Array.from({ length: 30 }, (_, i) => {
        const played = rows.filter(({ waves }) => waves[i]).map(({ waves }) => waves[i])
        return played.length ? [0, 1, 2].map(k => mean(played.map(w => w[k])).toFixed(k === 1 ? 1 : 0)).join('/') : '-'
      })]
    })]
  },
  weapons: {
    title: 'Weapons in the armies that won, and the wave from which credits pile up past 600 with nothing left to buy',
    share: 'campaigns',
    finish: results => {
      const won = results.filter(({ row }) => row.won).map(({ row }) => row)
      const idle = results.map(({ row }) => row.idle).filter(Boolean)
      return [['weapon', 'winning armies', 'at level 4 or 5'], ...[...Object.values(weapons), ...Object.values(paths)].flat().map(id => [id, percent(won.map(({ units }) => units.some(u => u.startsWith(id)))),
        percent(won.map(({ units }) => units.includes(id + 4) || units.includes(id + 5)))]), ['first idle wave', Math.min(...idle, 31), idle.length + ' campaigns']]
    }
  },
  lines: {
    title: 'Average score (last wave cleared, 40 for a win, less half a point per retry) for a line that leans on one weapon, one branch or one way to spend',
    jobs: shape => cross(Object.keys(lines), shape.maps, shape.modes, seeds(shape, .5)).map(([line, map, mode, seed]) => ({ line, map, mode, seed })),
    row: (play, { line, map, mode, seed }) => brief(play({ mode, map, seed, army: lines[line], ...tiers[mode === 'standard' ? 'follows' : 'sharp'] })),
    finish: (results, shape) => [['line', ...shape.modes, ...shape.maps, 'won'], ...Object.keys(lines).map(line => {
      const rows = test => results.filter(({ job }) => job.line === line && test(job)).map(({ row }) => row)
      const score = list => mean(list.map(points)).toFixed(1)
      return [line, ...shape.modes.map(mode => score(rows(job => job.mode === mode))), ...shape.maps.map(map => score(rows(job => job.map === map))), percent(rows(() => true).map(r => r.won))]
    })]
  },
  upgrades: {
    title: 'Average score of campaigns that did and did not claim each alien upgrade, or make each hero choice, among all with a moving or following hero',
    share: 'campaigns',
    finish: (results, shape) => {
      const rows = results.filter(({ job, row }) => job.tier !== 'parked' && row.wave >= 20).map(({ row }) => row)
      const score = list => list.length ? percent(list.map(r => r.won)) : '-'
      return [['choice', 'won with', 'won without', 'times taken'], ...[...shape.upgrades.map(id => [id, r => r.tech.includes(id)]), ...shape.skills.map(id => [id, r => r.skills.includes(id)])]
        .map(([id, has]) => [id, score(rows.filter(has)), score(rows.filter(r => !has(r))), rows.filter(has).length])]
    }
  },
  alone: {
    title: 'Standard waves one defender clears before a shield is lost, upgraded as fast as it can pay and built on its best site. The hero stays away, or follows and calls barrages',
    jobs: shape => cross(shape.maps, Object.keys(soloists), ['away', 'follows']).map(([map, line, hero]) => ({ map, line, hero })),
    row: (play, { map, line, hero }) => Math.max(...sites[map].map(pad => {
      const { report } = play({ map, plan: soloists[line](pad), ...(hero === 'away' ? { hero: [880, 560] } : tiers.follows), strike: false, ufo: false, nuke: false, clean: true, tries: 0, waves: 14 })
      return report.filter(({ lost }) => !lost).length
    })),
    finish: (results, { maps }) => [['defender', ...maps.flatMap(map => [map + ' away', 'follows'])], ...Object.keys(soloists).map(line =>
      [line, ...cross(maps, ['away', 'follows']).map(([map, hero]) => results.find(({ job }) => job.map === map && job.line === line && job.hero === hero).row)])]
  },
  contracts: {
    title: 'Campaigns won when every contract is declined, every one signed, or only those worth their pay',
    jobs: shape => cross(shape.modes, shape.maps, names, seeds(shape, .5), [false, true, 'read']).map(([mode, map, name, seed, sign]) => ({ mode, map, name, seed, sign })),
    row: (play, { mode, map, name, seed, sign }) => brief(play({ mode, map, seed, army: armies[name], ...tiers[mode === 'standard' ? 'follows' : 'sharp'], contracts: sign })),
    finish: (results, shape) => [['mode', 'map', 'declines', '', 'signs', '', 'reads', ''], ...cross(shape.modes, shape.maps).map(([mode, map]) => [mode, map, ...[false, true, 'read'].flatMap(sign => {
      const rows = results.filter(({ job }) => job.mode === mode && job.map === map && job.sign === sign).map(({ row }) => row)
      return [percent(rows.map(r => r.won)), mean(rows.map(r => r.wave)).toFixed(1)]
    })])]
  }
}
const jobsOf = { campaigns: { jobs: campaignJobs, row: playCampaign } }

function shapeOf({ Forces }, { modes, maps, seeds }) {
  return { modes: modes || Object.keys(Forces.modes), maps: maps || Object.keys(Forces.maps), seeds, upgrades: Object.keys(Forces.salvage), skills: Object.keys(Forces.skills) }
}

function print(title, rows) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map(row => String(row[i] ?? '').length)))
  console.log('\n' + title + '\n' + rows.map(row => row.map((cell, i) => String(cell).padEnd(widths[i])).join('  ').trimEnd()).join('\n'))
}

function crew(root, jobs, size = os.availableParallelism()) {
  const rows = []
  let next = 0
  return Promise.all(Array.from({ length: Math.min(jobs.length, size) }, () => new Promise((done, fail) => {
    const worker = new Worker(__filename, { workerData: { root } })
    const hand = () => next < jobs.length ? worker.postMessage({ ...jobs[next], i: next++ }) : worker.terminate().then(done)
    worker.on('message', ({ i, row }) => {
      rows[i] = { ...jobs[i], row }
      hand()
    }).on('error', fail)
    hand()
  }))).then(() => rows)
}

async function report(root, wanted, picked) {
  const shape = shapeOf(load(root), picked)
  const sources = [...new Set(wanted.map(section => table[section].share || section))]
  const results = await crew(root, sources.flatMap(source => (jobsOf[source] || table[source]).jobs(shape).map(job => ({ source, job }))))
  for (const section of wanted) print(table[section].title, table[section].finish(results.filter(({ source }) => source === (table[section].share || section)), shape))
}

module.exports = { load, commander, armies, kinds, lines, sites, plan, tiers, build, train, squad, merge }

if (!isMainThread && workerData?.root) {
  const parts = load(workerData.root)
  const play = options => commander(parts, options)
  parentPort.on('message', ({ source, job, i }) => parentPort.postMessage({ i, row: (jobsOf[source] || table[source]).row(play, job) }))
} else if (require.main === module) {
  const args = process.argv.slice(2)
  const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback
  const list = name => option(name)?.split(',')
  const began = performance.now()
  report(path.resolve(option('--root', path.join(__dirname, '..'))), list('--only') || Object.keys(table), { modes: list('--modes'), maps: list('--maps'), seeds: Number(option('--seeds', 2)) })
    .then(() => console.log(`\n${((performance.now() - began) / 1000).toFixed(1)}s`))
}
