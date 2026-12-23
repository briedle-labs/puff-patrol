// Plays scripted commanders through whole Experimental campaigns and prints one table.
//   node lab/siege-sim.cjs                          every section
//   node lab/siege-sim.cjs --seeds 1,2,3,4          choose the campaigns, so their contracts and upgrades
//   node lab/siege-sim.cjs --only campaigns,waves   choose sections: campaigns, waves, upgrades, choices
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
    ...squad(7, 'marksman'), ...squad(9, 'chemical')],
  Chemical: [...squad(2, 'chemical'), ...squad(1, 'gunner'), ...squad(0, 'chemical'), ...squad(5, 'chemical'), ...squad(8, 'gunner'),
    ...train(2, 'acid'), ...train(5, 'flame'), ...squad(6, 'chemical'), ...train(1, 'minigun'), ...train(8, 'minigun'), ...train(6, 'flame'),
    ...train(0, 'flame')],
  Bends: [...squad(2, 'demolition'), ...squad(1, 'gunner'), ...squad(5, 'science'), build(6), ...train(5, 'tesla'), ...train(2, 'rocket'),
    ...train(6, 'demolition', 'mortar'), ...squad(8, 'marksman', 'railgun'), ...train(1, 'minigun')]
}

const armies = {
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
    skills = ['signals', 'point'], tech = Object.keys(Forces.salvage), contracts = false, nuke = false, waves = 10, delay = reaction
  } = options
  const run = options.run || Siege.create(mode, seed)
  const engine = Siege.engine(mode)
  const { enemies } = Forces.rules(mode)
  const { pads } = engine.sector(run.game)
  const spots = []
  for (let x = 60; x <= 860; x += 40) for (let y = 90; y <= 530; y += 40) spots.push([x, y])
  const shopping = [...plan]
  const report = []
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
    if (nuke && Siege.canNuke(run) && danger()) later('nuke', () => {
      const lost = Siege.doomed(run)
      if (!Siege.order(run, { kind: 'nuke' })) return
      shopping.unshift(...lost.flatMap(pad => lineage(run.game.towers[pad]?.unit, pad)))
    })
    if (hero === 'moves' && frame % 30 === 0) {
      const spot = bestSpot()
      if (spot) later('move', () => Siege.order(run, { kind: 'move', x: spot[0], y: spot[1] }))
    }
    if (live && frame % 60 === 0) manage()
  }

  function lineage(unit, pad) {
    if (!unit) return []
    const parent = Object.keys(Forces.units).find(id => Forces.units[id].next.includes(unit))
    return [...lineage(parent, pad), parent ? { kind: 'upgrade', pad, id: unit } : build(pad)]
  }

  function fight() {
    const { game } = run
    manage()
    if (contracts && Siege.contract(run) && !run.contract) Siege.order(run, { kind: 'contract' })
    if (Array.isArray(hero)) Siege.order(run, { kind: 'move', x: hero[0], y: hero[1] })
    if (hero === 'rear') Siege.order(run, { kind: 'move', x: post[0], y: post[1] })
    const row = { wave: game.wave + 1, lives: game.lives, gold: game.gold }
    const seen = new Map()
    due.length = 0
    if (options.fit && game.wave === 5) engine.grant(game, options.fit)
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
    run, report, won, lives: won ? game.lives : 0, wave: game.wave, left: shopping.length,
    seconds: report.reduce((sum, w) => sum + w.seconds, 0),
    text: won ? game.lives + '♥' : game.phase === 'lost' ? 'w' + game.wave : 'open'
  }
}

const tiers = {
  parked: { hero: 'parked' },
  moving: { hero: 'moves' },
  sharp: { hero: 'moves', barrage: true }
}
const everything = { ...tiers.sharp, ufo: true, contracts: true, nuke: true }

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

const reactions = [1, 1.25, 1.5]
const points = ({ won, lives, wave }) => won ? 10 + lives / 4 : wave - 1
const mean = list => list.reduce((sum, v) => sum + v, 0) / list.length
const names = Object.keys(armies)

// Each section splits into jobs that return one table row, so the jobs can share the processor.
const sections = {
  campaigns: {
    title: seeds => `Shields kept, or the wave that fell. One column per reaction time (${reactions.join('s, ')}s), then per seed (${seeds.join(', ')})`,
    head: ['mode', 'army', 'parked', 'moving', 'moving + barrage', '+ UFO, contracts, nuke by seed'],
    jobs: ({ modes }) => modes.flatMap(mode => names.map(name => [mode, name])),
    row: (play, [mode, name], seeds) => {
      const plan = armies[name]
      const react = tier => reactions.map(delay => play({ mode, plan, delay, ...tier }).text).join(' ')
      return [mode, name, play({ mode, plan }).text, react(tiers.moving), react(tiers.sharp),
        seeds.map(seed => play({ mode, plan, seed, ...everything }).text).join(' ')]
    }
  },
  waves: {
    title: () => 'Moving hero with barrages, by wave: seconds, shields lost, how far the leading ship got (%)',
    head: ['mode', 'army', ...Array.from({ length: 10 }, (_, i) => i + 1), 'seconds', 'spent'],
    jobs: ({ modes }) => modes.flatMap(mode => names.map(name => [mode, name])),
    row: (play, [mode, name]) => {
      const { report, seconds, run } = play({ mode, plan: armies[name], ...tiers.sharp })
      return [mode, name, ...Array.from({ length: 10 }, (_, i) => report[i])
        .map(w => w ? [Math.round(w.seconds), w.lost, Math.round(w.far * 100)].join('/') : '-'), Math.round(seconds), run.spent]
    }
  },
  upgrades: {
    title: () => 'One alien upgrade from wave 6: average score (waves cleared, or 10 + a point per 4 shields), armies where it is best or tied',
    head: ['upgrade', 'standard parked', 'best', 'standard sharp', 'best', 'veteran sharp', 'best'],
    contexts: [['standard', 'parked'], ['standard', 'sharp'], ['veteran', 'sharp']],
    jobs: ({ upgrades }) => ['none', ...upgrades],
    row: (play, id) => [id, ...sections.upgrades.contexts.map(([mode, tier]) => names.map(name =>
      points(play({ mode, plan: armies[name], ...tiers[tier], fit: id === 'none' ? null : id }))))],
    finish: rows => {
      const best = rows[0].slice(1).map((list, c) => list.map((_, army) => Math.max(...rows.map(row => row[c + 1][army]))))
      const matters = best.map((list, c) => list.map((top, army) => rows.some(row => row[c + 1][army] < top)))
      return rows.map(([id, ...lists]) => [id, ...lists.flatMap((list, c) => [mean(list).toFixed(2),
        list.filter((v, army) => matters[c][army] && v === best[c][army]).length + '/' + matters[c].filter(Boolean).length])])
    }
  },
  choices: {
    title: () => 'Turning a choice on: campaigns saved and campaigns thrown away',
    head: ['choice', 'mode', 'hero', 'without', 'with', 'loss to win', 'win to loss', 'for example'],
    jobs: ({ modes }) => ['platoons', 'nuke', 'contracts', 'battalion', 'marksman'].flatMap(choice =>
      modes.flatMap(mode => ['parked', 'sharp'].map(tier => [choice, mode, tier]))),
    row: (play, [choice, mode, tier], seeds) => {
      const branches = ['gunner', 'demolition', 'marksman', 'chemical', 'science']
      const cases = choice === 'platoons'
        ? branches.flatMap(a => branches.map(b => {
          const { merged, advanced } = pairs(a, b)
          return [a + '/' + b, { plan: advanced }, { plan: merged }]
        }))
        : names.flatMap(name => (choice in { nuke: 1, contracts: 1 } ? reactions : [reaction]).map((delay, i) => {
          const base = { plan: armies[name], delay, seed: seeds[i % seeds.length], live: tier === 'sharp' || choice === 'nuke' }
          const on = { nuke: { nuke: true }, contracts: { contracts: true }, battalion: { skills: ['signals', 'order'] },
            marksman: { skills: ['marksman', 'point'] } }[choice]
          return [name, base, { ...base, ...on }]
        }))
      const played = cases.map(([name, off, on]) => [name, ...[off, on].map(extra => play({ mode, ...tiers[tier], ...extra }))])
      const saved = played.filter(([, a, b]) => !a.won && b.won), thrown = played.filter(([, a, b]) => a.won && !b.won)
      const show = list => list.length ? `${list[0][0]} ${list[0][1].text} → ${list[0][2].text}` : ''
      return [choice, mode, tier, ...[1, 2].map(i => mean(played.map(row => points(row[i]))).toFixed(2)), saved.length, thrown.length,
        [show(saved), show(thrown)].filter(Boolean).join(', ')]
    }
  }
}

function print(title, rows) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map(row => String(row[i]).length)))
  console.log('\n' + title + '\n' + rows.map(row => row.map((cell, i) => String(cell).padEnd(widths[i])).join('  ').trimEnd()).join('\n'))
}

function report(seeds, wanted) {
  const { Forces } = load()
  const shape = { modes: Object.keys(Forces.modes), upgrades: Object.keys(Forces.salvage) }
  const jobs = wanted.flatMap(section => sections[section].jobs(shape).map((job, i) => ({ section, job, i })))
  const rows = Object.fromEntries(wanted.map(section => [section, []]))
  let next = 0
  const crew = Array.from({ length: Math.min(jobs.length, os.availableParallelism(), 6) }, () => new Promise((done, fail) => {
    const worker = new Worker(__filename, { workerData: { seeds } })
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
      print(title(seeds), [head, ...finish(rows[section])])
    }
  })
}

module.exports = { load, commander, armies, tiers, pairs, build, train, squad, merge }

if (!isMainThread && workerData?.seeds) {
  const parts = load()
  parentPort.on('message', ({ section, job, i }) =>
    parentPort.postMessage({ section, i, row: sections[section].row(options => commander(parts, options), job, workerData.seeds) }))
} else if (require.main === module) {
  const args = process.argv.slice(2)
  const list = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1].split(',') : fallback
  const began = performance.now()
  report(list('--seeds', [1, 2, 3]).map(Number), list('--only', Object.keys(sections)))
    .then(() => console.log(`\n${((performance.now() - began) / 1000).toFixed(1)}s`))
}
