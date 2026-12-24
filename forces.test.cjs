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

const maps = ['vega', 'bloom', 'ember']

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

  assert.ok(Forces.units.acid.slow < Forces.units.cryo.slow)
  assert.equal(Forces.units.cryo.brittle, undefined)
})

test('every upgrade advances its niche and sibling capstones offer distinct tradeoffs', () => {
  const dps = u => u.damage / u.interval
  const base = Forces.units.infantry
  for (const branchId of base.next) {
    const branch = Forces.units[branchId]
    const totalPower = dps(branch) * (branch.chain || (branch.splash ? 2 : 1)) + (branch.burn ? branch.burn * 2 : 0)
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

  assert.ok(Forces.units.nest.targets > 1 && Forces.units.minigun.damage / Forces.units.minigun.interval > Forces.units.nest.damage / Forces.units.nest.interval * 1.5)
  assert.ok(Forces.units.mortar.splash > Forces.units.rocket.splash && Forces.units.rocket.pierces === true && !Forces.units.mortar.pierces)
  assert.ok(Forces.units.sniper.range > Forces.units.railgun.range + 50 && Forces.units.railgun.damage / Forces.units.railgun.interval > Forces.units.sniper.damage / Forces.units.sniper.interval)
  assert.ok(Forces.units.flame.splash > 0 && Forces.units.acid.pierces === true && Forces.units.acid.brittle > 0)
  assert.ok(Forces.units.cryo.chillRadius > 0 && Forces.units.cryo.slow > 0.5 && Forces.units.tesla.chain >= 5)
})

test('Forces.stats derives cumulative 75% sell prices, keeps upgrade null, and isolates output', () => {
  const sell = (...ids) => Math.floor(ids.reduce((sum, id) => sum + Forces.units[id].cost, 0) * 0.75)
  const inf = Forces.stats({ unit: 'infantry', type: 'dart', level: 1, cooldown: 0 })
  assert.equal(inf.name, 'Infantry')
  assert.equal(inf.sell, sell('infantry'))
  assert.equal(inf.upgrade, null)
  assert.deepEqual(inf.next, ['gunner', 'demolition', 'marksman', 'chemical', 'science'])

  const mark = Forces.stats({ unit: 'marksman', type: 'dart', level: 2, cooldown: 0, target: 'weakest' }, null)
  assert.equal(mark.sell, sell('infantry', 'marksman'))
  assert.equal(mark.pierces, true)
  assert.deepEqual(mark.next, ['sniper', 'railgun'])

  const rail = Forces.stats({ unit: 'railgun', type: 'dart', level: 3, cooldown: 0, target: 'last' })
  assert.equal(rail.sell, sell('infantry', 'marksman', 'railgun'))
  assert.deepEqual(rail.next, [])

  const acid = Forces.stats({ unit: 'acid' })
  assert.equal(acid.sell, sell('infantry', 'chemical', 'acid'))
  assert.equal(acid.burn, Forces.units.acid.burn)
  assert.equal(acid.ticks, 6)
  assert.equal(acid.brittle, 0.35)

  rail.damage = 9999
  rail.next.push('fake')
  const freshRail = Forces.stats({ unit: 'railgun' })
  assert.equal(freshRail.damage, Forces.units.railgun.damage)
  assert.deepEqual(freshRail.next, [])
})

test('Forces.stats applies split, winter, and scope salvage without mutating game state', () => {
  const techGame = ids => ({ tech: ids.slice() })
  const snapshot = techGame(['split', 'winter', 'scope'])
  const before = structuredClone(snapshot)

  for (const id of Object.keys(Forces.units)) {
    const plain = Forces.stats({ unit: id })
    const scoped = Forces.stats({ unit: id }, techGame(['scope']))
    assert.equal(scoped.range, plain.range + 24, id + ' scope bonus')
  }

  assert.equal(Forces.stats({ unit: 'infantry' }, techGame(['split'])).targets, 2)
  assert.equal(Forces.stats({ unit: 'nest' }, techGame(['split'])).targets, 4)
  assert.equal(Forces.stats({ unit: 'railgun' }, techGame(['split'])).targets, 2)
  assert.equal(Forces.stats({ unit: 'acid' }, techGame(['split'])).targets, 2)
  assert.equal(Forces.stats({ unit: 'science' }, techGame(['split'])).chain, 4)
  assert.equal(Forces.stats({ unit: 'tesla' }, techGame(['split'])).chain, 7)
  assert.equal(Forces.stats({ unit: 'mortar' }, techGame(['split'])).targets, undefined)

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

test('levels 4 and 5 hit harder, keep their role and cost less for each credit than nothing', () => {
  for (const [id, unit] of Object.entries(Forces.units)) {
    const at = level => Forces.stats({ unit: id, level })
    if (unit.next.length) {
      assert.deepEqual(at(5), Forces.stats({ unit: id }), id + ' has no level past its own')
      continue
    }
    const [three, four, five] = [3, 4, 5].map(at)
    assert.deepEqual([three.level, four.level, five.level], [3, 4, 5])
    assert.ok(three.damage < four.damage && four.damage < five.damage, id)
    assert.notDeepEqual({ ...three, level: 5, damage: five.damage, burn: five.burn, sell: five.sell }, five, id + ' gains more than damage')
    assert.equal(three.interval, five.interval)
    assert.equal(five.sell, Math.floor((Forces.units.infantry.cost + Forces.units[Object.keys(Forces.units).find(p => Forces.units[p].next.includes(id))].cost +
      Forces.price(id, 3) + Forces.price(id, 4) + Forces.price(id, 5)) * 0.75))
  }
})

test('Plasma Cores light explosive blasts and heat fires that already burn', () => {
  const tech = { tech: ['plasma'] }
  assert.equal(Forces.stats({ unit: 'mortar' }).burn, undefined)
  assert.ok(Forces.stats({ unit: 'mortar' }, tech).burn > 0 && Forces.stats({ unit: 'mortar' }, tech).ticks > 0)
  for (const id of ['flame', 'acid', 'chemical']) assert.ok(Forces.stats({ unit: id }, tech).burn > Forces.stats({ unit: id }).burn, id)
  assert.equal(Forces.stats({ unit: 'railgun' }, tech).burn, undefined)
})

test('modes, waves, salvage, and flyover satisfy content metadata contracts', () => {
  assert.deepEqual(Object.keys(Forces.modes).sort(), ['standard', 'veteran'])
  for (const mode of Object.values(Forces.modes)) {
    assert.ok(mode.name && mode.text)
  }

  assert.deepEqual(Object.keys(Forces.salvage), ['split', 'winter', 'battery', 'shatter', 'repair', 'nova', 'drive', 'scope', 'pierce', 'plasma', 'anchor', 'ward', 'alloy'])
  for (const item of Object.values(Forces.salvage)) {
    assert.ok(item.name && item.text)
  }

  assert.deepEqual(Object.keys(Forces.flyover.waves), ['7', '17', '27'])
  assert.ok(Object.values(Forces.flyover.waves).every(hp => hp > 0) && Forces.flyover.enterAt > 0 && Forces.flyover.duration >= 12)

  const told = new Set()
  for (const map of maps) {
    const waves = Forces.waves(map)
    assert.equal(waves.length, 30)
    assert.equal(new Set(waves.map(({ name }) => name)).size, 30, map + ' never repeats a name')
    for (const { name, text } of waves) {
      assert.ok(name && name.length <= 20, name)
      assert.ok(text.length > 40 && text.length < 160, name + ' ' + text.length)
      assert.doesNotMatch(text, /\bpad\s*\d/i, 'wave tips must not prescribe specific pads')
      assert.ok(!told.has(text), 'each lesson is told once: ' + name)
      told.add(text)
    }
    for (const wave of [5, 15, 25]) assert.match(waves[wave - 1].text, /nuke/)
    for (const wave of [3, 6, 9]) assert.match(waves[wave - 1].text, /draft/)
    assert.match(waves[11].text, /[Ee]volutions and level 4/)
    assert.match(waves[19].text, /Level 5/)
    assert.match(waves[29].text, /ends the game/)
  }
  assert.throws(() => Forces.waves('mars'), /Unknown map/)
})

test('Forces.rules returns frozen rules for both modes without mutating stock RULES', () => {
  const stockBefore = structuredClone(RULES)
  const stdA = Forces.rules('standard')
  const stdB = Forces.rules()
  const vet = Forces.rules('veteran')

  assert.equal(stdA, stdB)
  assert.ok(Object.isFrozen(stdA.sectors.bloom.waves[3]))
  assert.equal(stdA.unitStats, Forces.stats)
  assert.equal(vet.unitStats, Forces.stats)

  for (const [label, r] of [['standard', stdA], ['veteran', vet]]) {
    assert.equal(r.lives, 20, label + ' lives')
    assert.equal(r.firstSector, 'vega', label + ' sector')
    assert.deepEqual(r.drafts, [], label + ' no tech drafts')
    assert.equal(r.waves.length, 30, label + ' 30 waves')
    assert.deepEqual(Object.keys(r.sectors), maps)
    assert.deepEqual(r.upgrades, RULES.upgrades, label + ' towers evolve as they always have')
    assert.deepEqual([r.towers, r.evolutions, r.strike, r.swarm], [RULES.towers, RULES.evolutions, RULES.strike, RULES.swarm])

    for (const map of maps) {
      assert.deepEqual(r.sectors[map].paths, RULES.sectors[map].paths, label + map + ' paths')
      assert.deepEqual(r.sectors[map].pads, RULES.sectors[map].pads, label + map + ' pads')
      assert.ok(r.sectors[map].hull >= 1, label + ' explicit hull')
      for (let w = 1; w <= 30; w++) assert.ok(r.sectors[map].reinforcements[w] > 0, `${label} ${map} wave ${w} reinforcement`)
    }

    for (const [id, spec] of Object.entries(RULES.enemies)) {
      if (label === 'standard') assert.deepEqual(r.enemies[id], id === 'drone' ? { ...spec, gold: 0 } : spec, id)
      else {
        assert.deepEqual([r.enemies[id].hp, r.enemies[id].lives, r.enemies[id].speed], [spec.hp, spec.lives, spec.speed], id)
        assert.ok(r.enemies[id].gold <= spec.gold, id)
      }
    }

    for (const map of maps) for (let wave = 1; wave <= 30; wave++) {
      const groups = r.sectors[map].waves[wave]
      const name = `${label} ${map} wave ${wave}`
      const { at, lane, announce } = Forces.maps[map].rift
      let spawnSec = 0
      for (const g of groups) {
        assert.ok(Object.hasOwn(r.enemies, g.type) && Number.isInteger(g.count) && g.count > 0 && g.gap > 0, name)
        spawnSec += g.count * g.gap
        if (g.at) assert.deepEqual([g.at, g.lane], [at, lane], name)
        if (g.at) assert.ok(wave > announce, name + ' uses the rift before its warning')
      }
      assert.ok(spawnSec >= 6 && spawnSec <= 36, `${name} spawn window (${spawnSec.toFixed(1)}s) fits the pace`)
      const bosses = groups.filter(g => r.enemies[g.type].barrier).map(g => g.type)
      assert.deepEqual(bosses, { 5: ['boss'], 12: ['boss'], 20: ['regent'], 30: ['titan'] }[wave] || [], name)
      if (wave === 5) assert.deepEqual(groups.filter(g => g.type === 'boss').map(g => g.toll), [6], 'the Captain never ends a game alone')
      if (label === 'veteran') continue
      const count = list => list.filter(g => !g.chief && !(wave === 5 && g.type === 'boss')).reduce((all, g) => ({ ...all, [g.type]: (all[g.type] || 0) + g.count }), {})
      assert.deepEqual(count(groups), count(RULES.sectors[map].waves?.[wave] ?? RULES.waves[wave - 1]), name + ' is the original fleet')
    }
  }

  assert.deepEqual(RULES, stockBefore)
})

test('Veteran is poorer, tougher and larger', () => {
  const std = Forces.rules('standard'), vet = Forces.rules('veteran')
  assert.ok(vet.gold < std.gold && vet.waveBonus < std.waveBonus)
  assert.ok(vet.gold >= Forces.units.infantry.cost + Math.max(...Forces.units.infantry.next.map(id => Forces.units[id].cost)))
  for (const map of maps) {
    assert.ok(vet.sectors[map].hull > std.sectors[map].hull)
    const ships = r => Object.values(r.sectors[map].waves).flat().reduce((sum, g) => sum + g.count, 0)
    assert.ok(ships(vet) > ships(std))
  }
  assert.ok(vet.enemies.bulwark.armor > std.enemies.bulwark.armor)
  for (const id of ['boss', 'regent', 'titan']) assert.ok(vet.enemies[id].barrier > std.enemies[id].barrier)
})

test('browser script execution exposes global Forces without polluting global scope or mutating RULES', () => {
  const rulesSrc = fs.readFileSync(path.join(__dirname, 'rules.js'), 'utf8')
  const forcesSrc = fs.readFileSync(path.join(__dirname, 'forces.js'), 'utf8')
  const context = vm.createContext({})
  vm.runInContext(rulesSrc + '\n' + forcesSrc + '\nglobalThis.__out = { RULES, Forces }', context)
  assert.equal(typeof context.__out.Forces.rules, 'function')
  assert.equal(typeof context.__out.Forces.stats, 'function')
  const r = context.__out.Forces.rules('standard')
  assert.equal(r.waves.length, 30)
  assert.deepEqual(Object.keys(context), ['__out'])
})
