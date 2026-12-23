// Plays scripted commanders through whole Experimental campaigns and prints a table for each question.
//   node lab/siege-sim.cjs                          every section
//   node lab/siege-sim.cjs --only campaigns,waves   choose sections: campaigns, waves, behind, upgrades, contracts, signing, nuke,
//                                                 ranking, choices
//   node lab/siege-sim.cjs --root ../base           play another checkout with this one's commanders
const os = require('node:os')
const path = require('node:path')
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads')

const reaction = 1.25
const road = 1716
const post = [540, 300]

const build = pad => ({ kind: 'build', pad })
const train = (pad, ...ids) => ids.map(id => ({ kind: 'upgrade', pad, id }))
const squad = (pad, ...ids) => [build(pad), ...train(pad, ...ids)]
const merge = (pad, from) => ({ kind: 'merge', pad, from })

const openings = {
  mortar: [...squad(2, 'demolition'), ...squad(1, 'science'), ...squad(0, 'gunner')],
  rail: [...squad(2, 'marksman'), ...squad(1, 'gunner'), ...squad(0, 'science')]
}

const formations = {
  'Mortar front': [...openings.mortar, build(5), ...train(2, 'mortar'), ...train(1, 'tesla'), ...train(0, 'minigun'),
    ...train(5, 'marksman', 'sniper'), ...squad(3, 'demolition', 'mortar')],
  'Mortar + rear': [...openings.mortar, ...squad(5, 'marksman'), ...squad(8, 'gunner'), ...train(2, 'mortar'), ...train(1, 'tesla'),
    ...squad(6, 'demolition'), ...train(5, 'railgun'), ...train(8, 'nest'), ...train(6, 'mortar'), ...squad(7, 'marksman', 'railgun')],
  'Railgun front': [...openings.rail, build(5), ...train(2, 'railgun'), ...train(1, 'nest'), ...train(0, 'cryo'),
    ...train(5, 'demolition', 'rocket'), ...squad(3, 'marksman', 'railgun')],
  'Railgun + rear': [...openings.rail, ...squad(5, 'demolition'), ...squad(8, 'gunner'), ...train(2, 'railgun'), ...train(5, 'rocket'),
    ...squad(6, 'science'), ...train(1, 'nest'), ...train(8, 'minigun'), ...train(6, 'tesla'), ...squad(7, 'marksman', 'railgun')],
  'All gunners': [build(0), build(1), ...train(0, 'gunner'), ...train(1, 'gunner'), ...squad(2, 'gunner'), ...squad(5, 'gunner'),
    ...squad(8, 'gunner'), ...train(2, 'minigun'), ...train(5, 'nest'), ...train(1, 'nest'), ...train(8, 'minigun'), ...train(0, 'minigun'),
    ...squad(6, 'gunner', 'nest')],
  'Cheap and wide': [build(0), build(1), build(2), ...train(2, 'demolition'), ...train(1, 'science'), ...train(0, 'gunner'),
    ...squad(5, 'marksman'), ...squad(3, 'gunner'), ...squad(8, 'gunner'), ...squad(6, 'demolition'), ...squad(4, 'demolition'),
    ...squad(7, 'marksman'), ...squad(9, 'chemical'), ...train(2, 'mortar'), ...train(5, 'railgun'), ...train(0, 'minigun')],
  Chemical: [...squad(2, 'chemical'), ...squad(1, 'gunner'), ...squad(0, 'chemical'), ...squad(5, 'chemical'), ...squad(8, 'gunner'),
    ...train(2, 'acid'), ...train(5, 'flame'), ...squad(6, 'chemical'), ...train(1, 'minigun'), ...train(8, 'minigun'), ...train(6, 'flame'),
    ...train(0, 'flame')],
  Frost: [...squad(2, 'demolition'), ...squad(1, 'science'), ...squad(0, 'marksman'), ...squad(5, 'science'), ...train(1, 'cryo'),
    ...squad(8, 'gunner'), ...train(5, 'cryo'), ...train(2, 'rocket'), ...train(8, 'minigun'), ...squad(6, 'science', 'cryo'), ...train(0, 'railgun')],
  Bends: [...squad(2, 'demolition'), ...squad(1, 'gunner'), ...squad(5, 'science'), build(6), ...train(5, 'tesla'), ...train(2, 'rocket'),
    ...train(6, 'demolition', 'mortar'), ...squad(8, 'marksman', 'railgun'), ...train(1, 'minigun')]
}

// What a first-time player builds: a squad at each glowing site, one of most kinds, weapons once they open.
const firstPlans = {
  'First plan': [...squad(2, 'gunner'), ...squad(0, 'demolition'), ...squad(1, 'science'), ...squad(5, 'marksman'), ...squad(8, 'gunner'),
    ...train(0, 'mortar'), ...train(5, 'railgun'), ...squad(6, 'demolition'), ...train(2, 'minigun'), ...train(8, 'nest'), ...train(6, 'rocket'),
    ...train(1, 'tesla')],
  'First plan, late rear': [...squad(2, 'demolition'), ...squad(0, 'gunner'), ...squad(1, 'marksman'), ...squad(3, 'gunner'),
    ...train(2, 'mortar'), ...squad(5, 'science'), ...squad(8, 'marksman'), ...train(1, 'sniper'), ...squad(6, 'gunner'), ...train(5, 'cryo'),
    ...train(8, 'railgun'), ...train(0, 'minigun')]
}

const armies = {
  ...firstPlans,
  ...formations,
  Platoons: [...squad(2, 'marksman'), ...squad(1, 'marksman'), ...squad(0, 'gunner'), merge(2, 1),
  ...squad(1, 'science'), ...squad(5, 'demolition'), ...squad(6, 'demolition'), merge(5, 6), ...train(1, 'tesla'), ...squad(8, 'gunner'),
  ...train(0, 'minigun'), ...train(8, 'nest'), ...squad(6, 'demolition', 'mortar')]
}

function load(root = path.join(__dirname, '..')) {
  return { Siege: require(path.join(root, 'siege.js')), Forces: require(path.join(root, 'forces.js')) }
}

function commander({ Siege, Forces }, options) {
  const {
    mode = 'standard', seed = 1, plan = [], hero = 'parked', barrage = false, live = hero === 'moves', ufo = false,
    skills = ['signals', 'point'], tech = Object.keys(Forces.salvage), contracts = false, nuke = false, nukeAt = null, waves = 10, delay = reaction
  } = options
  const run = options.run || Siege.create(mode, seed)
  const engine = Siege.engine(mode)
  const { enemies } = Forces.rules(mode)
  const { pads } = engine.sector(run.game)
  const spots = []
  for (let x = 60; x <= 860; x += 40) for (let y = 90; y <= 530; y += 40) spots.push([x, y])
  const shopping = [...plan]
  const report = []
  const offers = []
  const due = []

  // People act a moment after they see a reason to.
  const later = (kind, act) => { if (!due.some(d => d.kind === kind)) due.push({ kind, at: run.frame + delay * 60, act }) }

  function manage() {
    for (const id of skills) Siege.order(run, { kind: 'skill', id })
    for (const id of tech) if (Siege.salvageChoices(run).includes(id)) Siege.order(run, { kind: 'tech', id })
    while (shopping.length && Siege.order(run, shopping[0])) shopping.shift()
  }

  function bestSpot() {
    const kit = Siege.kit(run)
    const { game, hero: soldier } = run
    const squads = game.towers.flatMap((tower, pad) => {
      if (!tower) return []
      const [x, y] = pads[pad]
      const shot = engine.stats(tower, game)
      const busy = game.enemies.some(e => e.distanceAlongPath > 66 && Math.hypot(e.x - x, e.y - y) <= shot.range)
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
      if (game.enemies.some(e => e.distanceAlongPath > 66 && Math.hypot(e.x - x, e.y - y) <= kit.ring)) sum += kit.damage / kit.interval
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
      for (const e of game.enemies) {
        if (e.distanceAlongPath > 66 && Math.hypot(e.x - x, e.y - y) <= range) trouble += enemies[e.type].lives * (1 + e.distanceAlongPath / road)
      }
      const gap = Math.hypot(x - atX, y - atY)
      if (tower.pin > 0 && gap < 250) trouble *= 2
      if (gap < 60) trouble *= 1.3
      if (trouble > best) [best, to] = [trouble, gap < 60 ? null : [x, y + 40]]
    })
    return to
  }

  function wantsBarrage() {
    const { strike } = Siege.kit(run)
    if (!strike || run.queued || run.game.charge < strike.charge) return false
    const near = run.game.enemies.filter(e => e.distanceAlongPath > 66 && Math.hypot(e.x - run.hero.x, e.y - run.hero.y) <= strike.radius)
    return near.some(e => e.barrier > 0) || near.length >= 3 && !run.game.enemies.some(e => e.phases)
  }

  function danger() {
    const late = run.game.enemies.filter(e => e.distanceAlongPath > road * .86).reduce((sum, e) => sum + enemies[e.type].lives, 0)
    return late >= Math.min(6, run.game.lives)
  }

  function react() {
    const { frame, game } = run
    for (const d of due.filter(d => d.at <= frame)) {
      due.splice(due.indexOf(d), 1)
      d.act()
    }
    if (frame % 15) return
    if (ufo && run.ufo?.status === 'flying' && !run.intercept) {
      later('ufo', () => Siege.order(run, { kind: 'intercept' }))
    }
    if (barrage && wantsBarrage()) later('barrage', () => wantsBarrage() && Siege.order(run, { kind: 'barrage' }))
    // nukeAt fires it 12 seconds into that wave, needed or not.
    if (Siege.canNuke(run) && (nuke && danger() || nukeAt === game.wave && frame >= 720)) later('nuke', () => {
      const lost = Siege.doomed(run)
      if (!Siege.order(run, { kind: 'nuke' })) return
      shopping.unshift(...lost.flatMap(pad => lineage(run.game.towers[pad]?.unit, pad)))
    })
    if (hero === 'moves' && frame % 30 === 0 || hero === 'follows' && frame % 120 === 0) {
      const spot = hero === 'moves' ? bestSpot() : nearestFight()
      if (spot) later('move', () => Siege.order(run, { kind: 'move', x: spot[0], y: spot[1] }))
    }
    if (live && frame % 60 === 0) manage()
  }

  function lineage(unit, pad) {
    if (!unit) return []
    const parent = Object.keys(Forces.units).find(id => Forces.units[id].next.includes(unit))
    return [...lineage(parent, pad), parent ? { kind: 'upgrade', pad, id: unit } : build(pad)]
  }

  function fit(id) {
    const { seed, salvage } = run
    Object.assign(run, { seed: 0, salvage: 1 })
    while (!Siege.salvageChoices(run).includes(id)) run.seed++
    Siege.order(run, { kind: 'tech', id })
    Object.assign(run, { seed, salvage })
  }

  function fight() {
    const { game } = run
    manage()
    const offer = Siege.contract(run)
    if (offer && (Array.isArray(contracts) ? contracts.includes(game.wave + 1) : contracts)) Siege.order(run, { kind: 'contract' })
    if (offer) offers.push({ wave: game.wave + 1, name: offer.name })
    if (Array.isArray(hero)) Siege.order(run, { kind: 'move', x: hero[0], y: hero[1] })
    if (hero === 'rear') Siege.order(run, { kind: 'move', x: post[0], y: post[1] })
    const row = { wave: game.wave + 1, lives: game.lives, gold: game.gold }
    const seen = new Map()
    due.length = 0
    if (options.fit && game.wave === (options.fitWave ?? 6) - 1) fit(options.fit)
    if (options.enter?.wave === game.wave + 1) game.lives = options.enter.lives
    if (!Siege.order(run, { kind: 'start' })) return false
    while (game.phase === 'running') {
      react()
      options.react?.(run)
      if (Siege.step(run).some(e => e.kind === 'rift')) seen.set('rift', Forces.rift.at / road)
      if (run.frame % 4 === 0) for (const e of game.enemies) seen.set(e, e.distanceAlongPath / road)
    }
    report.push({ wave: row.wave, seconds: run.frame / 60, lost: row.lives - game.lives, lives: game.lives, gold: row.gold, far: Math.max(0, ...seen.values()) })
    return true
  }

  while (run.game.phase === 'ready' && run.game.wave < waves) if (!fight()) break
  const { game } = run
  const won = game.phase === 'won'
  return {
    run, report, offers, won, lives: won ? game.lives : 0, wave: game.wave, left: shopping.length,
    seconds: report.reduce((sum, w) => sum + w.seconds, 0),
    text: won ? game.lives + '♥' : game.phase === 'lost' ? 'w' + game.wave : 'open'
  }
}

const tiers = {
  parked: { hero: 'parked' },
  moving: { hero: 'moves' },
  follows: { hero: 'follows', barrage: true, ufo: true, delay: 1.5 },
  sharp: { hero: 'moves', barrage: true }
}

const reactions = [1.25, 1.5, 1.75]
const tries = [1, 2, 3, 4, 5, 6]
const points = ({ won, lives, wave }) => won ? 10 + lives / 4 : wave - 1
const mean = list => list.reduce((sum, v) => sum + v, 0) / list.length
const names = Object.keys(armies)
const short = ({ won, lives, wave }) => won ? String(lives) : 'w' + wave
const count = (list, test) => list.filter(test).length

// Two pairs of trained squads either merge and refill the empty sites, or take four advanced weapons.
function pairs(front, back) {
  const weapon = { gunner: 'minigun', demolition: 'rocket', marksman: 'railgun', chemical: 'acid', science: 'cryo' }
  const opening = [...squad(2, front), ...squad(1, front), ...squad(0, 'gunner'), ...squad(5, back), ...squad(6, back), ...squad(8, 'gunner')]
  const closing = [...train(0, 'minigun'), ...train(8, 'nest')]
  return {
    merged: [...opening, merge(2, 1), merge(5, 6), ...squad(1, 'science', 'cryo'), ...squad(6, 'demolition', 'mortar'), ...closing],
    advanced: [...opening, ...train(2, weapon[front]), ...train(5, weapon[back]), ...train(1, weapon[front]), ...train(6, weapon[back]), ...closing]
  }
}

// One six-squad line. Rankings swap a weapon or an opening into it and leave the rest alone.
const line = [[2, 'demolition', 'mortar'], [1, 'science', 'tesla'], [0, 'gunner', 'minigun'], [5, 'marksman', 'railgun'], [8, 'gunner', 'nest'], [6, 'demolition', 'rocket']]
const weapons = { gunner: ['nest', 'minigun'], demolition: ['mortar', 'rocket'], marksman: ['sniper', 'railgun'], chemical: ['flame', 'acid'], science: ['cryo', 'tesla'] }
const branches = Object.keys(weapons)

function lineup(swaps) {
  const sites = line.map((site, i) => swaps[i] ? [site[0], ...swaps[i]] : site)
  return [...sites.slice(0, 5).flatMap(([pad, branch]) => squad(pad, branch)), ...sites.slice(0, 2).flatMap(([pad, , weapon]) => train(pad, weapon)),
    ...squad(sites[5][0], sites[5][1]), ...sites.slice(2).flatMap(([pad, , weapon]) => train(pad, weapon))]
}

const contexts = {
  'standard follows': { mode: 'standard', ...tiers.follows, ufo: false },
  'veteran sharp': { mode: 'veteran', ...tiers.sharp }
}
const strong = ({ won, lives }) => won && lives >= 15

// Each section splits into jobs that return one table row, so the jobs can share the processor.
const sections = {
  campaigns: {
    title: `Shields kept, or the wave that fell. The hero parks, follows the fight like a new player (${reactions.join('s, ')}s to react), or moves perfectly (1s, 1.25s, 1.5s)`,
    head: ['mode', 'army', 'parked', 'follows', 'sharp'],
    jobs: ({ modes }) => modes.flatMap(mode => names.map(name => [mode, name])),
    row: (play, [mode, name]) => {
      const cells = (tier, delays) => delays.map(delay => short(play({ mode, plan: armies[name], ...tier, delay }))).join(' ')
      return [mode, name, cells(tiers.parked, [1]), cells(tiers.follows, reactions), cells(tiers.sharp, [1, 1.25, 1.5])]
    }
  },
  waves: {
    title: 'Following hero, by wave: seconds, shields lost, how far the leading ship got (%)',
    head: ['mode', 'army', ...Array.from({ length: 10 }, (_, i) => i + 1), 'seconds', 'spent'],
    jobs: ({ modes }) => modes.flatMap(mode => names.map(name => [mode, name])),
    row: (play, [mode, name]) => {
      const { report, seconds, run } = play({ mode, plan: armies[name], ...tiers.follows })
      return [mode, name, ...Array.from({ length: 10 }, (_, i) => report[i])
        .map(w => w ? [Math.round(w.seconds), w.lost, Math.round(w.far * 100)].join('/') : '-'), Math.round(seconds), run.spent]
    }
  },
  behind: {
    title: `Standard, entering wave 7 with 6 shields, following hero (${reactions.join('s, ')}s)`,
    head: ['army', 'result'],
    jobs: () => names,
    row: (play, name) => [name, reactions.map(delay =>
      short(play({ plan: armies[name], ...tiers.follows, delay, enter: { wave: 7, lives: 6 } }))).join(' ')]
  },
  upgrades: {
    title: 'One alien upgrade claimed before wave 5 or wave 8, among the armies any upgrade helps',
    head: ['upgrade', 'best or tied', 'alone', 'within a shield', 'best for'],
    jobs: ({ modes }) => [...Object.keys(contexts), 'veteran follows'].flatMap(context => [5, 8].flatMap(wave => names.map(name => [context, wave, name]))),
    row: (play, [context, fitWave, name], { upgrades }) => {
      const base = contexts[context] || { mode: 'veteran', ...tiers.follows, ufo: false }
      return [`${name} (${context}, ${fitWave})`, ...[null, ...upgrades].map(fit => {
        const result = play({ ...base, plan: armies[name], fit, fitWave })
        return result.won ? result.lives : result.wave - 11
      })]
    },
    finish: (rows, { upgrades }) => {
      const helped = rows.filter(([, none, ...rest]) => Math.max(...rest) > none).map(([name, none, ...rest]) => ({ name, none, rest, top: Math.max(...rest) }))
      return upgrades.map((id, i) => {
        const best = helped.filter(({ rest, top }) => rest[i] === top)
        const alone = best.filter(({ rest, top }) => count(rest, v => v === top) === 1)
        const near = helped.filter(({ rest, top, none }) => top > 0 && rest[i] > none && rest[i] >= top - 1)
        return [id, best.length + '/' + helped.length, alone.length, near.length, [...alone, ...best].slice(0, 2).map(({ name }) => name).join(', ')]
      })
    }
  },
  contracts: {
    title: 'Signing one contract against declining it. A strong line keeps 15 shields without it',
    head: ['contract', 'wave', 'strong lines: helped', 'cost', 'same', 'weak lines: helped', 'cost', 'same'],
    jobs: ({ offers }) => offers,
    row: (play, { name, wave, seed }) => {
      const rows = Object.values(contexts).flatMap(context => names.filter(army => !army.endsWith('front')).map(army => {
        const base = { ...context, plan: armies[army], tech: ['scope', 'pierce', 'split', 'winter', 'shatter', 'drive', 'repair'] }
        const without = play(base)
        // This late the shields are worth more than the firepower, unless none are missing.
        if (wave > 7 && without.lives < 20) base.tech = ['repair', ...base.tech]
        return { good: strong(without), change: points(play({ ...base, seed, contracts: [wave] })) - points(without) }
      }))
      return [name, wave, ...[true, false].flatMap(good => {
        const group = rows.filter(row => row.good === good)
        return [count(group, r => r.change > 0), count(group, r => r.change < 0), count(group, r => !r.change)]
      })]
    },
    finish: rows => [...rows, ['total', '', ...rows[0].slice(2).map((_, i) => rows.reduce((sum, row) => sum + row[i + 2], 0))]]
  },
  signing: {
    title: `Veteran campaigns won of ${tries.length} seeds, declining every contract and signing every one. This hero also buys in combat`,
    head: ['army', 'follows: declines', 'signs', 'sharp: declines', 'signs'],
    jobs: () => names,
    row: (play, name) => [name, ...[tiers.follows, tiers.sharp].flatMap(tier => [false, true].map(contracts =>
      count(tries, seed => play({ mode: 'veteran', plan: armies[name], ...tier, live: true, delay: [1, 1.25, 1.5][seed % 3], seed, contracts }).won)))],
    finish: rows => [...rows, ['total', ...[1, 2, 3, 4].map(i => rows.reduce((sum, row) => sum + row[i], 0))]]
  },
  nuke: {
    title: 'Standard, following hero who also rebuilds in combat: no nuke, or a nuke 12 seconds into that wave',
    head: ['army', 'none', 'wave 6', 'wave 7', 'wave 8'],
    jobs: () => names,
    row: (play, name) => [name, ...[null, 6, 7, 8].map(nukeAt => short(play({ plan: armies[name], ...tiers.follows, ufo: false, live: true, nukeAt })))]
  },
  ranking: {
    title: 'Average score (waves cleared, or 10 + a point per 4 shields) after swapping one piece into the same six-squad line',
    head: ['piece', 'standard follows', 'veteran sharp'],
    jobs: () => [...branches.flatMap(branch => weapons[branch].map(weapon => ['weapon ' + weapon, line.map((_, i) => ({ [i]: [branch, weapon] }))])),
      ...branches.flatMap(a => branches.map(b => ['opening ' + a + ', ' + b, [{ 0: [a, weapons[a][1]], 1: [b, weapons[b][1]] }]])),
      ...branches.map(branch => ['only ' + branch, [Object.fromEntries(line.map((_, i) => [i, [branch, weapons[branch][1]]]))]])],
    row: (play, [name, swaps]) => [name, ...Object.values(contexts).map(context =>
      mean(swaps.map(swap => points(play({ ...context, plan: lineup(swap) })))).toFixed(1))],
    finish: rows => ['weapon', 'opening', 'only'].flatMap(kind => rows.filter(([name]) => name.startsWith(kind))
      .sort((a, b) => b[1] - -b[2] - a[1] - a[2]))
  },
  choices: {
    title: 'Turning a choice on: campaigns saved and campaigns thrown away',
    head: ['choice', 'context', 'without', 'with', 'loss to win', 'win to loss', 'for example'],
    jobs: () => ['platoons', 'battalion', 'marksman'].flatMap(choice => Object.keys(contexts).map(context => [choice, context])),
    row: (play, [choice, context]) => {
      const skills = { battalion: ['signals', 'order'], marksman: ['marksman', 'point'] }[choice]
      const cases = choice === 'platoons'
        ? branches.flatMap(a => branches.map(b => {
          const { merged, advanced } = pairs(a, b)
          return [a + '/' + b, { plan: advanced }, { plan: merged }]
        }))
        : names.map(name => [name, { plan: armies[name] }, { plan: armies[name], skills }])
      const played = cases.map(([name, off, on]) => [name, ...[off, on].map(extra => play({ ...contexts[context], ...extra }))])
      const saved = played.filter(([, a, b]) => !a.won && b.won), thrown = played.filter(([, a, b]) => a.won && !b.won)
      const show = list => list.length ? `${list[0][0]} ${short(list[0][1])} → ${short(list[0][2])}` : ''
      return [choice, context, ...[1, 2].map(i => mean(played.map(row => points(row[i]))).toFixed(2)), saved.length, thrown.length,
        [show(saved), show(thrown)].filter(Boolean).join(', ')]
    }
  }
}

// Every contract on every wave it can appear, each with a seed that offers it.
function everyOffer(Siege) {
  const found = new Map()
  for (let seed = 1; seed <= 60; seed++) for (let wave = 1; wave <= 10; wave++) {
    const run = Siege.create('standard', seed)
    run.game.wave = wave - 1
    const name = Siege.contract(run)?.name
    if (name && !found.has(name + wave)) found.set(name + wave, { name, wave, seed })
  }
  return [...found.values()].sort((a, b) => a.wave - b.wave || a.name.localeCompare(b.name))
}

function shapeOf({ Siege, Forces }) {
  return { modes: Object.keys(Forces.modes), upgrades: Object.keys(Forces.salvage), offers: everyOffer(Siege) }
}

function print(title, rows) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map(row => String(row[i]).length)))
  console.log('\n' + title + '\n' + rows.map(row => row.map((cell, i) => String(cell).padEnd(widths[i])).join('  ').trimEnd()).join('\n'))
}

function report(root, wanted) {
  const shape = shapeOf(load(root))
  const jobs = wanted.flatMap(section => sections[section].jobs(shape).map((job, i) => ({ section, job, i })))
  const rows = Object.fromEntries(wanted.map(section => [section, []]))
  let next = 0
  const crew = Array.from({ length: Math.min(jobs.length, os.availableParallelism(), 6) }, () => new Promise((done, fail) => {
    const worker = new Worker(__filename, { workerData: { root } })
    const hand = () => next < jobs.length ? worker.postMessage(jobs[next++]) : worker.terminate().then(done)
    worker.on('message', ({ section, i, row }) => {
      rows[section][i] = row
      hand()
    }).on('error', fail)
    hand()
  }))
  return Promise.all(crew).then(() => {
    for (const section of wanted) {
      const { title, head, finish = list => list } = sections[section]
      print(title, [head, ...finish(rows[section], shape)])
    }
  })
}

module.exports = { load, commander, armies, tiers, pairs, build, train, squad, merge }

if (!isMainThread && workerData?.root) {
  const parts = load(workerData.root), shape = shapeOf(parts)
  parentPort.on('message', ({ section, job, i }) =>
    parentPort.postMessage({ section, i, row: sections[section].row(options => commander(parts, options), job, shape) }))
} else if (require.main === module) {
  const args = process.argv.slice(2)
  const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback
  const began = performance.now()
  report(path.resolve(option('--root', path.join(__dirname, '..'))), option('--only', Object.keys(sections).join()).split(','))
    .then(() => console.log(`\n${((performance.now() - began) / 1000).toFixed(1)}s`))
}
