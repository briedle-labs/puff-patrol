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

for (const map of maps) test('on ' + map + ' a parked hero is lost by wave fifteen', () => {
  for (const army of ['Skirmish', 'Towers']) {
    const parked = play({ map, seed: 3, army: armies[army], ...tiers.parked })
    assert.ok(!parked.won && parked.wave < 15, army + ' ' + parked.wave)
  }
})

for (const army of ['Mixed arms', 'Towers', 'Squads']) test(army + ' can win Standard on Vega Rift', () => {
  const { won, wave, falls } = play({ seed: 3, army: armies[army], ...tiers.follows })
  assert.ok(won, `fell on wave ${wave + 1} after ${falls.length} losses`)
})

for (const map of maps) test('on ' + map + ' Veteran beats a careless hero before wave twenty', () => {
  for (const army of ['Mixed arms', 'Towers', 'Squads']) {
    assert.ok(play({ mode: 'veteran', map, seed: 1, army: armies[army], ...tiers.parked }).wave < 20, army)
  }
})
