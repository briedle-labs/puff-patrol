const test = require('node:test')
const assert = require('node:assert/strict')
const { load, commander, armies, tiers, squad } = require('./lab/siege-sim.cjs')

const parts = load()
const { Forces } = parts
const maps = Object.keys(Forces.maps)
const play = options => commander(parts, options)

test('no first squad costs shields on Standard before the Captain', () => {
  for (const id of ['gunner', 'demolition', 'marksman', 'chemical', 'science']) {
    const { run } = play({ plan: [...squad(2, id), ...squad(1, id), ...squad(0, id)], waves: 4 })
    assert.equal(run.game.lives, 20, id)
  }
})

test('the bonus ship pays for diverted fire with salvage', () => {
  const [ignored, chased] = [false, true].map(ufo => play({ army: armies.Squads, ...tiers.follows, ufo, waves: 7 }))
  const earned = ({ run }) => run.salvage + run.game.tech.length
  assert.equal(earned(chased) - earned(ignored), 1)
})

test('the same commander and seed always play the same campaign', () => {
  for (const map of maps) {
    const [a, b] = [1, 2].map(() => play({ map, seed: 5, ...tiers.follows, waves: 6 }))
    assert.deepEqual(a, b)
  }
})
