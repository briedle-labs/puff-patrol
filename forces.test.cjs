const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const RULES = require('./rules.js')
const Forces = require('./forces.js')

const EXPECTED_TREE = {
  infantry: ['gunner', 'demolition', 'marksman', 'chemical', 'science'],
  gunner: ['nest', 'minigun'],
  demolition: ['mortar', 'rocket'],
  marksman: ['sniper', 'railgun'],
  chemical: ['flame', 'acid'],
  science: ['cryo', 'tesla'],
  nest: [],
  minigun: [],
  mortar: [],
  rocket: [],
  sniper: [],
  railgun: [],
  flame: [],
  acid: [],
  cryo: [],
  tesla: []
}

const BEAM_TYPES = new Set(['dart', 'cannon', 'frost', 'storm'])
const ALLOWED_UNIT_KEYS = new Set([
  'name', 'text', 'cost', 'type', 'level', 'next', 'damage', 'range', 'interval',
  'splash', 'targets', 'chain', 'reach', 'slow', 'duration', 'pierces', 'chillRadius', 'brittle', 'burn', 'ticks'
])

function vegaMinPadDistances() {
  const segs = []
  const route = RULES.sectors.vega.paths[0]
  let dist = 0
  for (let i = 0; i < route.length - 1; i++) {
    const [x1, y1] = route[i], [x2, y2] = route[i + 1]
    const len = Math.hypot(x2 - x1, y2 - y1)
    segs.push({ x1, y1, x2, y2, len, start: dist })
    dist += len
  }
  const points = []
  for (const seg of segs) {
    for (let d = 0; d < seg.len; d += 4) {
      if (seg.start + d < RULES.safeEntryPixels) continue
      const t = d / seg.len
      points.push([seg.x1 + (seg.x2 - seg.x1) * t, seg.y1 + (seg.y2 - seg.y1) * t])
    }
  }
  return RULES.sectors.vega.pads.map(([px, py]) =>
    Math.min(...points.map(([x, y]) => Math.hypot(x - px, y - py)))
  )
}

test('unit tree matches exact ids, levels, beam types, and allowed combat fields', () => {
  assert.deepEqual(Object.keys(Forces.units).sort(), Object.keys(EXPECTED_TREE).sort())
  const maxPadGap = Math.max(...vegaMinPadDistances())

  for (const [id, children] of Object.entries(EXPECTED_TREE)) {
    const unit = Forces.units[id]
    assert.deepEqual(unit.next, children, id + ' children')
    assert.equal(typeof unit.name, 'string')
    assert.ok(unit.name.length > 0 && unit.name.length <= 20, id + ' short name')
    assert.equal(typeof unit.text, 'string')
    assert.ok(unit.text.length >= 12, id + ' tactical text')
    assert.ok(Number.isInteger(unit.cost) && unit.cost > 0, id + ' positive integer cost')
    assert.ok(BEAM_TYPES.has(unit.type), id + ' beam type')
    const expectedLevel = id === 'infantry' ? 1 : children.length ? 2 : 3
    assert.equal(unit.level, expectedLevel, id + ' level')
    assert.ok(typeof unit.damage === 'number' && unit.damage > 0, id + ' damage')
    assert.ok(typeof unit.interval === 'number' && unit.interval > 0, id + ' interval')
    assert.ok(typeof unit.range === 'number' && unit.range > maxPadGap + 25, id + ' reaches road from every Vega pad')
    assert.equal('path' in unit, false, id + ' must not set path')

    for (const key of Object.keys(unit)) {
      assert.ok(ALLOWED_UNIT_KEYS.has(key), `${id} uses unexpected field ${key}`)
    }
    if (unit.burn !== undefined || unit.ticks !== undefined) {
      assert.ok(Number.isInteger(unit.burn) && unit.burn > 0, id + ' positive integer burn')
      assert.ok(Number.isInteger(unit.ticks) && unit.ticks > 0, id + ' positive integer ticks')
    }
    if (unit.brittle !== undefined) {
      assert.ok(unit.slow > 0 && unit.duration > 0, id + ' brittle requires slow and duration for game.js chill')
    }
    if (unit.chain !== undefined) {
      assert.ok(Number.isInteger(unit.chain) && unit.chain >= 2 && unit.reach > 0, id + ' chain requires reach')
    }
  }

  // Acid brittle must stay below Cryo slow so game.js preserves Cryo slow alongside Acid brittle.
  assert.ok(Forces.units.acid.slow < Forces.units.cryo.slow)
  assert.equal(Forces.units.cryo.brittle, undefined)
})

test('every upgrade advances its niche and sibling capstones offer distinct tradeoffs', () => {
  const dps = u => u.damage / u.interval
  const base = Forces.units.infantry
  for (const branchId of base.next) {
    const branch = Forces.units[branchId]
    const totalPower = dps(branch) * (branch.chain || 1) + (branch.burn ? branch.burn * 2 : 0)
    assert.ok(totalPower > dps(base) * 1.6, `${branchId} should clearly outperform infantry`)
    const [aId, bId] = branch.next
    const a = Forces.units[aId], b = Forces.units[bId]
    for (const leaf of [a, b]) {
      const leafPower = dps(leaf) * (leaf.targets || leaf.chain || 1) + (leaf.burn ? leaf.burn * 2 : 0)
      assert.ok(leafPower > dps(branch) * 1.5, `${leaf.name} should scale strongly over ${branch.name}`)
    }
    assert.notEqual(
      JSON.stringify([Boolean(a.targets), Boolean(a.splash), Boolean(a.pierces), Boolean(a.brittle), Boolean(a.chain), a.range > b.range + 40]),
      JSON.stringify([Boolean(b.targets), Boolean(b.splash), Boolean(b.pierces), Boolean(b.brittle), Boolean(b.chain), b.range > a.range + 40]),
      `${aId} and ${bId} must present distinct tactical roles`
    )
  }

  assert.ok(Forces.units.nest.targets > 1 && Forces.units.minigun.damage / Forces.units.minigun.interval > Forces.units.nest.damage / Forces.units.nest.interval * 2)
  assert.ok(Forces.units.mortar.splash > Forces.units.rocket.splash && Forces.units.rocket.pierces === true && !Forces.units.mortar.pierces)
  assert.ok(Forces.units.sniper.range > Forces.units.railgun.range + 50 && Forces.units.railgun.damage / Forces.units.railgun.interval > Forces.units.sniper.damage / Forces.units.sniper.interval)
  assert.ok(Forces.units.flame.splash > 0 && Forces.units.acid.pierces === true && Forces.units.acid.brittle > 0)
  assert.ok(Forces.units.cryo.chillRadius > 0 && Forces.units.cryo.slow > 0.5 && Forces.units.tesla.chain >= 5)
})

test('Forces.stats derives cumulative 75% sell prices, keeps upgrade null, and isolates output', () => {
  const inf = Forces.stats({ unit: 'infantry', type: 'dart', level: 1, cooldown: 0 })
  assert.equal(inf.name, 'Infantry')
  assert.equal(inf.sell, 30)
  assert.equal(inf.upgrade, null)
  assert.deepEqual(inf.next, ['gunner', 'demolition', 'marksman', 'chemical', 'science'])

  const mark = Forces.stats({ unit: 'marksman', type: 'dart', level: 2, cooldown: 0, target: 'weakest' }, null)
  assert.equal(mark.sell, Math.floor((40 + 70) * 0.75))
  assert.equal(mark.pierces, true)
  assert.deepEqual(mark.next, ['sniper', 'railgun'])

  const rail = Forces.stats({ unit: 'railgun', type: 'dart', level: 3, cooldown: 0, target: 'last' })
  assert.equal(rail.sell, Math.floor((40 + 70 + 150) * 0.75))
  assert.deepEqual(rail.next, [])

  const acid = Forces.stats({ unit: 'acid' })
  assert.equal(acid.sell, Math.floor((40 + 60 + 135) * 0.75))
  assert.equal(acid.burn, 11)
  assert.equal(acid.ticks, 6)
  assert.equal(acid.brittle, 0.35)

  // Mutating returned shot must not leak into subsequent stats calls.
  rail.damage = 9999
  rail.next.push('fake')
  const freshRail = Forces.stats({ unit: 'railgun' })
  assert.equal(freshRail.damage, 108)
  assert.deepEqual(freshRail.next, [])
})

test('Forces.stats applies split, winter, and scope salvage without mutating game state', () => {
  const techGame = ids => ({ tech: ids.slice() })
  const snapshot = techGame(['split', 'winter', 'scope'])
  const before = structuredClone(snapshot)

  // Scope boosts every unit equally.
  for (const id of Object.keys(Forces.units)) {
    const plain = Forces.stats({ unit: id })
    const scoped = Forces.stats({ unit: id }, techGame(['scope']))
    assert.equal(scoped.range, plain.range + 30, id + ' scope bonus')
  }

  // Split boosts dart direct-fire units (+1 target) and chain units (+2 jumps), not splash cannons.
  assert.equal(Forces.stats({ unit: 'infantry' }, techGame(['split'])).targets, 2)
  assert.equal(Forces.stats({ unit: 'nest' }, techGame(['split'])).targets, 4)
  assert.equal(Forces.stats({ unit: 'railgun' }, techGame(['split'])).targets, 2)
  assert.equal(Forces.stats({ unit: 'acid' }, techGame(['split'])).targets, 2)
  assert.equal(Forces.stats({ unit: 'science' }, techGame(['split'])).chain, 4)
  assert.equal(Forces.stats({ unit: 'tesla' }, techGame(['split'])).chain, 7)
  assert.equal(Forces.stats({ unit: 'mortar' }, techGame(['split'])).targets, undefined)

  // Winter adds slow/duration to splash blasts and widens/extends frost units.
  const winterMortar = Forces.stats({ unit: 'mortar' }, techGame(['winter']))
  assert.equal(winterMortar.slow, 0.3)
  assert.equal(winterMortar.duration, 1.4)
  const winterFlame = Forces.stats({ unit: 'flame' }, techGame(['winter']))
  assert.equal(winterFlame.slow, 0.3)
  const winterScience = Forces.stats({ unit: 'science' }, techGame(['winter']))
  assert.equal(winterScience.chillRadius, 90)
  assert.equal(winterScience.duration, 2.1)
  const winterCryo = Forces.stats({ unit: 'cryo' }, techGame(['winter']))
  assert.equal(winterCryo.chillRadius, Forces.units.cryo.chillRadius + 28)
  assert.equal(winterCryo.duration, 3)

  // Unrelated unit is untouched by winter; game.tech is never mutated.
  assert.equal(Forces.stats({ unit: 'minigun' }, snapshot).slow, undefined)
  assert.deepEqual(snapshot, before)
})

test('Forces.stats and Forces.rules reject invalid inputs at the boundary', () => {
  for (const badTower of [null, undefined, {}, { unit: '' }, { unit: 'dart' }, { unit: 'missing' }, { unit: '__proto__' }]) {
    assert.throws(() => Forces.stats(badTower), /Unknown unit/)
  }
  for (const badMode of ['hard', 'classic', '', null, 123, '__proto__']) {
    assert.throws(() => Forces.rules(badMode), /Unknown campaign mode/)
  }
})

test('modes, waves, salvage, and flyover satisfy content metadata contracts', () => {
  assert.deepEqual(Object.keys(Forces.modes).sort(), ['standard', 'veteran'])
  for (const mode of Object.values(Forces.modes)) {
    assert.ok(mode.name && mode.text)
  }

  assert.deepEqual(Object.keys(Forces.salvage).sort(), ['scope', 'split', 'winter'])
  for (const item of Object.values(Forces.salvage)) {
    assert.ok(item.name && item.text)
  }

  assert.equal(Forces.flyover.wave, 7)
  assert.ok(Forces.flyover.hp > 0 && Forces.flyover.enterAt > 0 && Forces.flyover.duration >= 12)

  assert.equal(Forces.waves.length, 10)
  for (const wave of Forces.waves) {
    assert.ok(wave.name && wave.text)
    assert.equal(/\bpad\s*\d/i.test(wave.text), false, 'wave tips must not prescribe specific pads')
  }
  assert.match(Forces.waves[4].text, /grant|capstone/i)
  assert.match(Forces.waves[6].text, /optional/i)
})

test('Forces.rules returns isolated rules for both modes without mutating stock RULES', () => {
  const stockBefore = structuredClone(RULES)
  const stdA = Forces.rules('standard')
  const stdB = Forces.rules()
  const vet = Forces.rules('veteran')

  assert.notEqual(stdA, stdB)
  assert.deepEqual(stdA, stdB)
  assert.equal(stdA.unitStats, Forces.stats)
  assert.equal(vet.unitStats, Forces.stats)

  for (const [label, r] of [['standard', stdA], ['veteran', vet]]) {
    assert.equal(r.lives, 20, label + ' lives')
    assert.equal(r.firstSector, 'vega', label + ' sector')
    assert.deepEqual(r.drafts, [], label + ' no tech drafts')
    assert.equal(r.waves.length, 10, label + ' 10 waves')
    assert.equal(r.upgrades.evolveAfter, 5, label + ' evolveAfter')
    assert.ok(r.upgrades.evolveCost > 0, label + ' wave 5 grant')
    assert.ok(r.upgrades.masterAfter > 10, label + ' masterAfter beyond 10')
    assert.equal(r.upgrades.evolvedStrike, 1, label + ' evolvedStrike')
    assert.equal(r.upgrades.masterStrike, 1, label + ' masterStrike')

    // Vega Rift route and pad numbering stay identical to stock RULES.
    assert.deepEqual(r.sectors.vega.paths, RULES.sectors.vega.paths, label + ' vega paths')
    assert.deepEqual(r.sectors.vega.pads, RULES.sectors.vega.pads, label + ' vega pads')
    assert.ok(r.sectors.vega.hull >= 1, label + ' explicit hull')
    for (let w = 1; w <= 10; w++) {
      assert.ok(r.sectors.vega.reinforcements[w] >= 1, `${label} wave ${w} reinforcement`)
    }

    // Only stock enemy IDs; only boss (W5) and titan (W10) carry barriers.
    for (const [id, spec] of Object.entries(r.enemies)) {
      assert.ok(Object.hasOwn(RULES.enemies, id), `${label} unknown stock enemy ${id}`)
      if (id === 'boss') {
        assert.ok(spec.barrier > 0 && (spec.barriers || 1) === 1, label + ' boss single barrier')
        assert.ok(spec.lives >= 6 && spec.lives <= 10, label + ' boss non-fatal leak around 8')
      } else if (id === 'titan') {
        assert.ok(spec.barrier > 0 && spec.barriers === 2, label + ' titan two barriers')
        assert.ok(spec.escort && spec.count >= 2 && Object.hasOwn(r.enemies, spec.escort), label + ' titan escorts')
        assert.equal(spec.lives, 20, label + ' titan fatal leak')
      } else {
        assert.equal(spec.barrier, undefined, `${label} ${id} must not be a barrier boss`)
      }
    }

    // Every wave uses valid engine grammar and places bosses only on waves 5 and 10.
    r.waves.forEach((groups, i) => {
      const waveNum = i + 1
      assert.ok(Array.isArray(groups) && groups.length > 0, `${label} wave ${waveNum} non-empty`)
      let spawnSec = 0
      for (const g of groups) {
        assert.ok(Object.hasOwn(r.enemies, g.type), `${label} wave ${waveNum} valid enemy ${g.type}`)
        assert.ok(Number.isInteger(g.count) && g.count > 0, `${label} wave ${waveNum} count`)
        assert.ok(typeof g.gap === 'number' && g.gap > 0, `${label} wave ${waveNum} gap`)
        spawnSec += g.count * g.gap
        if (waveNum !== 5) assert.notEqual(g.type, 'boss')
        if (waveNum !== 10) assert.notEqual(g.type, 'titan')
      }
      assert.ok(spawnSec >= 12 && spawnSec <= 25, `${label} wave ${waveNum} spawn window (${spawnSec.toFixed(1)}s) fits 18-36s target`)
    })
    assert.ok(r.waves[4].some(g => g.type === 'boss' && g.count === 1), label + ' wave 5 boss')
    assert.ok(r.waves[9].some(g => g.type === 'titan' && g.count === 1), label + ' wave 10 titan')
  }

  assert.deepEqual(RULES, stockBefore)
})

test('economy stays affordable early, scarce late, and strictly tighter on Veteran', () => {
  function waveBudgetCurve(r) {
    let gold = r.gold
    const beforeWave = []
    r.waves.forEach((groups, i) => {
      const w = i + 1
      beforeWave.push(gold)
      for (const g of groups) {
        const e = r.enemies[g.type]
        gold += g.count * e.gold
        if (e.hatch) gold += g.count * e.hatch * r.enemies.drone.gold
        if (e.escort) gold += g.count * e.count * (e.barriers || 1) * r.enemies[e.escort].gold
      }
      gold += r.waveBonus + (w === r.upgrades.evolveAfter ? r.upgrades.evolveCost : 0)
    })
    return beforeWave
  }

  const std = Forces.rules('standard')
  const vet = Forces.rules('veteran')
  const stdCurve = waveBudgetCurve(std)
  const vetCurve = waveBudgetCurve(vet)
  const cheapestSpec = Math.min(...Forces.units.infantry.next.map(id => Forces.units[id].cost))
  const priciestSpec = Math.max(...Forces.units.infantry.next.map(id => Forces.units[id].cost))
  const cheapestCapstone = Math.min(...Object.values(Forces.units).filter(u => u.level === 3).map(u => u.cost))

  // Wave 1 affords several infantry or immediate placement + specialization.
  assert.ok(std.gold >= Forces.units.infantry.cost * 3)
  assert.ok(std.gold >= Forces.units.infantry.cost + priciestSpec)
  assert.ok(vet.gold >= Forces.units.infantry.cost * 2)
  assert.ok(vet.gold >= Forces.units.infantry.cost + cheapestSpec)

  // Wave 5 payout immediately funds at least one capstone before Wave 6.
  assert.ok(stdCurve[5] - stdCurve[4] >= cheapestCapstone * 1.5)
  assert.ok(vetCurve[5] - vetCurve[4] >= cheapestCapstone * 1.5)

  // Total pre-wave-10 budget is scarce (well below maxing all 10 pads at ~2400g).
  assert.ok(stdCurve[9] >= 1150 && stdCurve[9] <= 1450, 'standard scarce wave 10 budget: ' + stdCurve[9])
  assert.ok(vetCurve[9] >= 1000 && vetCurve[9] <= 1280, 'veteran scarce wave 10 budget: ' + vetCurve[9])

  // Veteran is strictly tighter on economy at every single wave and fields tougher enemies.
  for (let i = 0; i < 10; i++) {
    assert.ok(vetCurve[i] < stdCurve[i], `wave ${i + 1} veteran (${vetCurve[i]}) < standard (${stdCurve[i]})`)
  }
  assert.ok(vet.sectors.vega.hull > std.sectors.vega.hull)
  assert.ok(vet.enemies.bulwark.armor > std.enemies.bulwark.armor)
  assert.ok(vet.enemies.boss.barrier > std.enemies.boss.barrier)
  assert.ok(vet.enemies.titan.barrier > std.enemies.titan.barrier)
})

test('browser script execution exposes global Forces without polluting global scope or mutating RULES', () => {
  const rulesSrc = fs.readFileSync(path.join(__dirname, 'rules.js'), 'utf8')
  const forcesSrc = fs.readFileSync(path.join(__dirname, 'forces.js'), 'utf8')
  const context = vm.createContext({})
  vm.runInContext(rulesSrc + '\n' + forcesSrc + '\nglobalThis.__out = { RULES, Forces }', context)
  assert.equal(typeof context.__out.Forces.rules, 'function')
  assert.equal(typeof context.__out.Forces.stats, 'function')
  const r = context.__out.Forces.rules('standard')
  assert.equal(r.waves.length, 10)
  assert.deepEqual(Object.keys(context), ['__out'])
})
