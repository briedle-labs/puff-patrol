const test = require('node:test')
const assert = require('node:assert/strict')
const { load, commander, armies, tiers, pairs, squad } = require('./lab/siege-sim.cjs')

const parts = load()
const { Siege } = parts
const play = (name, options) => commander(parts, { plan: armies[name], ...options })
const veteran = { mode: 'veteran', ...tiers.sharp }

test('a front-only plan with a parked hero falls after the rift opens, and rear squads hold it', () => {
  for (const opening of ['Mortar', 'Railgun']) {
    const front = play(opening + ' front', {})
    assert.equal(front.won, false)
    assert.ok(front.wave > 5)
    assert.equal(front.report[3].lives, 20, 'the waves before the Captain are safe')
    const rear = play(opening + ' + rear', {})
    assert.ok(rear.won && rear.lives > 10, rear.text)
  }
})

test('a hero who moves saves the same front-only squads, even with a person\'s delay', () => {
  for (const delay of [1, 1.5]) {
    const { won, lives, seconds } = play('Mortar front', { ...tiers.moving, delay })
    assert.ok(won && lives > 10)
    assert.ok(seconds >= 240, 'four minutes of combat')
  }
})

test('Veteran beats every hands-off plan', () => {
  for (const name of Object.keys(armies)) assert.equal(play(name, { mode: 'veteran' }).won, false, name)
})

test('four different armies win on Veteran with a moving hero and barrages, none of them untouched', () => {
  for (const name of ['Mortar + rear', 'Chemical', 'Bends', 'Platoons']) {
    const { won, lives, text } = play(name, veteran)
    assert.ok(won && lives < 20, name + ' ' + text)
  }
})

test('merging squads wins one Veteran campaign and loses another', () => {
  const both = (front, back) => Object.values(pairs(front, back)).map(plan => commander(parts, { plan, ...veteran, live: true }).won)
  assert.deepEqual(both('chemical', 'science'), [true, false])
  assert.deepEqual(both('demolition', 'demolition'), [false, true])
})

test('the nuke and contracts each save a lost campaign and cost a safe one', () => {
  const wins = (name, options, change) => [options, { ...options, ...change }].map(o => play(name, o).won)
  assert.deepEqual(wins('Cheap and wide', { ...tiers.sharp }, { nuke: true }), [false, true])
  assert.deepEqual(wins('Mortar + rear', { ...veteran, delay: 1 }, { nuke: true }), [true, false])
  assert.deepEqual(wins('Cheap and wide', { ...tiers.sharp }, { contracts: true }), [false, true])
  assert.deepEqual(wins('Platoons', { ...veteran, delay: 1.5, seed: 3 }, { contracts: true }), [true, false])
})

test('no first squad costs shields on Standard before the Captain', () => {
  for (const id of ['gunner', 'demolition', 'marksman', 'chemical', 'science']) {
    const { report } = commander(parts, { plan: [...squad(2, id), ...squad(1, id), ...squad(0, id)], waves: 4 })
    assert.equal(report.at(-1).lives, 20, id)
  }
})

test('the wave-seven ship still trades shields for salvage', () => {
  const [ignored, chased] = [false, true].map(ufo => play('Mortar + rear', { ...veteran, ufo, tech: [], waves: 7 }))
  assert.equal(ignored.run.salvage, 0)
  assert.equal(chased.run.salvage, 1)
  assert.ok(chased.run.game.lives < ignored.run.game.lives)
  assert.equal(Siege.salvageChoices(chased.run).length, 3)
})
