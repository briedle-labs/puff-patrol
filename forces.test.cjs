const test = require('node:test')
const assert = require('node:assert/strict')
const RULES = require('./rules.js')
const Forces = require('./forces.js')

test('Forces.stats derives cumulative 75% sell prices, keeps upgrade null, and isolates output', () => {
  const sell = (...ids) => Math.floor(ids.reduce((sum, id) => sum + Forces.units[id].cost, 0) * 0.75)
  const inf = Forces.stats({ unit: 'infantry', type: 'dart', level: 1, cooldown: 0 })
  assert.equal(inf.sell, sell('infantry'))
  assert.equal(inf.upgrade, null)
  const rail = Forces.stats({ unit: 'railgun', type: 'dart', level: 3, cooldown: 0 })
  assert.equal(rail.sell, sell('infantry', 'marksman', 'railgun'))
  assert.deepEqual(rail.next, [])
  rail.damage = 9999
  rail.next.push('fake')
  assert.equal(Forces.stats({ unit: 'railgun' }).damage, Forces.units.railgun.damage)
  assert.deepEqual(Forces.stats({ unit: 'railgun' }).next, [])
})

test('Forces.stats applies split, winter, scope, and plasma tech without mutating game state', () => {
  const techGame = ids => ({ tech: ids.slice() })
  const snapshot = techGame(['split', 'winter', 'scope'])
  const before = structuredClone(snapshot)

  assert.equal(Forces.stats({ unit: 'infantry' }, techGame(['scope'])).range, Forces.units.infantry.range + 24)
  assert.equal(Forces.stats({ unit: 'nest' }, techGame(['split'])).targets, 4)
  assert.equal(Forces.stats({ unit: 'tesla' }, techGame(['split'])).chain, 7)
  assert.equal(Forces.stats({ unit: 'mortar' }, techGame(['split'])).targets, undefined)

  const winterMortar = Forces.stats({ unit: 'mortar' }, techGame(['winter']))
  assert.deepEqual([winterMortar.slow, winterMortar.duration], [0.3, 1.4])
  const winterScience = Forces.stats({ unit: 'science' }, techGame(['winter']))
  assert.deepEqual([winterScience.chillRadius, winterScience.duration], [90, 2.1])
  const winterCryo = Forces.stats({ unit: 'cryo' }, techGame(['winter']))
  assert.deepEqual([winterCryo.chillRadius, winterCryo.duration], [Forces.units.cryo.chillRadius + 28, 3])

  const plasma = techGame(['plasma'])
  assert.equal(Forces.stats({ unit: 'mortar' }).burn, undefined)
  assert.ok(Forces.stats({ unit: 'mortar' }, plasma).burn > 0 && Forces.stats({ unit: 'mortar' }, plasma).ticks > 0)
  assert.ok(Forces.stats({ unit: 'flame' }, plasma).burn > Forces.stats({ unit: 'flame' }).burn)
  assert.equal(Forces.stats({ unit: 'railgun' }, plasma).burn, undefined)
  assert.equal(Forces.stats({ unit: 'minigun' }, snapshot).slow, undefined)
  assert.deepEqual(snapshot, before)
})

test('levels 4 and 5 scale advanced weapons and leave lower tiers unchanged', () => {
  assert.deepEqual(Forces.stats({ unit: 'gunner', level: 5 }), Forces.stats({ unit: 'gunner' }))
  for (const id of ['mortar', 'flame', 'tesla']) {
    const [three, four, five] = [3, 4, 5].map(level => Forces.stats({ unit: id, level }))
    assert.deepEqual([three.level, four.level, five.level], [3, 4, 5])
    assert.ok(three.damage < four.damage && four.damage < five.damage, id)
    if (three.burn) assert.ok(five.burn > three.burn)
    assert.ok(five.sell > four.sell && four.sell > three.sell)
  }
  assert.equal(Forces.price('tesla', 3), Forces.units.tesla.cost)
  assert.ok(Forces.price('tesla', 4) > Forces.units.tesla.cost)
})

test('Forces.stats, Forces.rules, and Forces.waves reject invalid inputs at the boundary', () => {
  for (const badTower of [null, {}, { unit: 'dart' }, { unit: '__proto__' }]) {
    assert.throws(() => Forces.stats(badTower), /Unknown unit/)
  }
  for (const badMode of ['hard', null, '__proto__']) {
    assert.throws(() => Forces.rules(badMode), /Unknown campaign mode/)
  }
  assert.throws(() => Forces.waves('mars'), /Unknown map/)
})

test('Forces.rules returns frozen cached rulebooks for both modes without mutating stock RULES', () => {
  const stockBefore = structuredClone(RULES)
  const std = Forces.rules('standard')
  const vet = Forces.rules('veteran')
  assert.equal(std, Forces.rules())
  assert.ok(Object.isFrozen(std.sectors.bloom.waves[3]))
  assert.equal(std.unitStats, Forces.stats)
  assert.equal(std.enemies.drone.gold, 0)
  assert.ok(vet.gold < std.gold && vet.enemies.bulwark.armor > std.enemies.bulwark.armor)
  for (const rules of [std, vet]) {
    assert.equal(rules.waves.length, 30)
    for (const wave of rules.waves) for (const { type } of wave) assert.ok(rules.enemies[type], type)
    for (const map of Object.keys(Forces.maps)) {
      assert.equal(Forces.waves(map).length, 30)
      for (const wave of Object.values(rules.sectors[map].waves)) {
        for (const { type } of wave) assert.ok(rules.enemies[type], `${map}:${type}`)
      }
    }
  }
  assert.deepEqual(RULES, stockBefore)
})
