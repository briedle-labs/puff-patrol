const test = require('node:test')
const assert = require('node:assert/strict')
const { load, commander, armies, tiers } = require('./lab/siege-sim.cjs')

const parts = load()
const play = options => commander(parts, options)

test('the same commander and seed always play the same campaign', () => {
  const [a, b] = [1, 2].map(() => play({ map: 'vega', seed: 5, ...tiers.follows, waves: 6 }))
  assert.deepEqual(a, b)
})

test('an active commander wins Standard on Vega Rift while a parked hero loses early', () => {
  const parked = play({ map: 'vega', seed: 3, army: armies.Towers, ...tiers.parked })
  assert.ok(!parked.won && parked.wave < 15, String(parked.wave))
  const { won, wave, falls } = play({ seed: 3, army: armies['Mixed arms'], ...tiers.follows })
  assert.ok(won, `fell on wave ${wave + 1} after ${falls.length} losses`)
})
