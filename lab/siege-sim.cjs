// Plays scripted commanders through whole Experimental campaigns and prints one table.
//   node lab/siege-sim.cjs                    every section, on three seeds
//   node lab/siege-sim.cjs --seeds 1,2,3,4    choose the campaigns
//   node lab/siege-sim.cjs --waves            also show where each wave's ships died
const path = require('node:path')

const reaction = 1.25
const post = [540, 300]

const build = pad => ({ kind: 'build', pad })
const train = (pad, ...ids) => ids.map(id => ({ kind: 'upgrade', pad, id }))
const squad = (pad, ...ids) => [build(pad), ...train(pad, ...ids)]
const merge = (pad, from) => ({ kind: 'merge', pad, from })

const rear = [...squad(8, 'marksman', 'railgun'), ...squad(6, 'demolition', 'mortar'), ...squad(7, 'gunner', 'nest')]

const fronts = {
  mortar: [...squad(2, 'demolition'), ...squad(1, 'science'), ...squad(0, 'gunner'), build(5),
    ...train(2, 'mortar'), ...train(1, 'tesla'), ...train(0, 'minigun'), ...train(5, 'marksman', 'sniper')],
  rail: [...squad(2, 'marksman'), ...squad(1, 'gunner'), ...squad(0, 'science'), build(5),
    ...train(2, 'railgun'), ...train(1, 'nest'), ...train(0, 'cryo'), ...train(5, 'demolition', 'rocket')]
}

const formations = {
  'Mortar front': fronts.mortar,
  'Mortar + rear': [...fronts.mortar, ...rear],
  'Railgun front': fronts.rail,
  'Railgun + rear': [...fronts.rail, ...rear],
  'All gunners': [build(0), build(1), ...train(0, 'gunner'), ...train(1, 'gunner'), ...squad(2, 'gunner'), ...squad(3, 'gunner'),
    ...squad(5, 'gunner'), ...train(0, 'minigun'), ...train(1, 'nest'), ...train(2, 'minigun'), ...squad(8, 'gunner', 'nest'), ...train(5, 'minigun')],
  'Cheap and wide': [build(0), build(1), build(2), build(3), ...train(2, 'demolition'), ...train(1, 'science'), ...train(0, 'gunner'),
    ...squad(5, 'marksman'), ...train(3, 'gunner'), ...squad(4, 'demolition'), ...squad(6, 'demolition'), ...squad(8, 'gunner'),
    ...squad(7, 'marksman'), ...squad(9, 'chemical')],
  Chemical: [...squad(2, 'chemical'), ...squad(0, 'chemical'), ...squad(1, 'gunner'), build(5), ...train(2, 'acid'), ...train(0, 'flame'),
    ...train(1, 'minigun'), ...train(5, 'marksman', 'railgun'), ...squad(8, 'chemical', 'flame'), ...squad(6, 'gunner', 'minigun')],
  Bends: [...squad(2, 'demolition'), ...squad(1, 'gunner'), ...squad(5, 'science'), build(6), ...train(5, 'tesla'), ...train(2, 'rocket'),
    ...train(6, 'demolition', 'mortar'), ...squad(8, 'marksman', 'railgun'), ...train(1, 'minigun')]
}

const armies = { ...formations, Platoons: [...squad(2, 'marksman'), ...squad(1, 'marksman'), ...squad(0, 'gunner'), merge(2, 1),
  ...squad(1, 'science'), ...squad(5, 'demolition'), ...squad(6, 'demolition'), merge(5, 6), ...train(1, 'tesla'), ...train(0, 'minigun'),
  ...squad(8, 'marksman', 'railgun'), ...squad(6, 'demolition', 'mortar')] }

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

  function danger(length) {
    const late = run.game.enemies.filter(e => e.distanceAlongPath > length * .86).reduce((sum, e) => sum + enemies[e.type].lives, 0)
    return late >= Math.min(6, run.game.lives)
  }

  function react(length) {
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
    if (nuke && Siege.canNuke(run) && danger(length)) later('nuke', () => {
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
    const row = { wave: game.wave + 1, lives: game.lives, gold: game.gold, seen: new Map() }
    due.length = 0
    if (!Siege.order(run, { kind: 'start' })) return false
    options.before?.(run)
    while (game.phase === 'running') {
      react(1716)
      options.react?.(run)
      Siege.step(run)
      if (run.frame % 4 === 0) for (const e of game.enemies) row.seen.set(e, e.distanceAlongPath / 1716)
    }
    const reach = [...row.seen.values()]
    report.push({ wave: row.wave, seconds: run.frame / 60, lost: row.lives - game.lives, lives: game.lives, gold: row.gold, tally: run.tally,
      half: reach.filter(d => d > .5).length, far: Math.max(0, ...reach) })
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

function pad(cells, widths) {
  return cells.map((cell, i) => i ? String(cell).padStart(widths[i]) : String(cell).padEnd(widths[i])).join('  ')
}

function print(title, rows) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map(row => String(row[i]).length)))
  console.log('\n' + title + '\n' + rows.map(row => pad(row, widths)).join('\n'))
}

module.exports = { load, commander, formations, armies, fronts, rear, tiers, build, train, squad, merge, print }

if (require.main === module) {
  const args = process.argv.slice(2)
  const seeds = args.includes('--seeds') ? args[args.indexOf('--seeds') + 1].split(',').map(Number) : [1, 2, 3]
  const parts = load()
  const play = options => commander(parts, options)
  const cells = options => seeds.map(seed => play({ ...options, seed }).text).join(' ')
  const began = performance.now()

  for (const mode of Object.keys(parts.Forces.modes)) {
    print(`${mode}: end of the campaign on seeds ${seeds.join(', ')} (shields kept, or the wave that fell)`, [
      ['army', ...Object.keys(tiers)],
      ...Object.entries(armies).map(([name, plan]) => [name, ...Object.values(tiers).map(tier => cells({ mode, plan, ...tier }))])
    ])
  }
  if (args.includes('--waves')) {
    for (const mode of Object.keys(parts.Forces.modes)) for (const tier of ['parked', 'sharp']) {
      print(`${mode}, ${tier}, by wave: seconds/shields lost/ships past halfway/furthest %`, [
        ['army', ...Array.from({ length: 10 }, (_, i) => i + 1), 'total'],
        ...Object.entries(armies).map(([name, plan]) => {
          const { report, seconds } = play({ mode, plan, seed: seeds[0], ...tiers[tier] })
          return [name, ...Array.from({ length: 10 }, (_, i) => report[i])
            .map(w => w ? [Math.round(w.seconds), w.lost, w.half, Math.round(w.far * 100)].join('/') : '-'), Math.round(seconds)]
        })
      ])
    }
  }
  console.log(`\n${((performance.now() - began) / 1000).toFixed(1)}s`)
}
