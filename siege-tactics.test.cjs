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
    assert.ok(rear.won && rear.lives < 17, rear.text)
  }
})

test('a sensible first plan with a hero who follows the fight wins Standard with some shields lost', () => {
  for (const delay of [1.25, 1.75]) {
    const { won, lives, seconds, text } = play('First plan', { ...tiers.follows, delay })
    assert.ok(won && lives >= 8 && lives <= 17, text)
    assert.ok(seconds >= 240, 'four minutes of combat')
  }
  assert.equal(play('First plan', { mode: 'veteran', ...tiers.follows }).won, false, 'Veteran asks for more')
})

test('most armies lose a shield on Standard even with perfect play', () => {
  assert.equal(play('First plan', tiers.sharp).lives, 20)
  for (const name of ['First plan, late rear', 'Mortar front', 'All gunners', 'Chemical', 'Frost', 'Platoons']) {
    const { won, lives, text } = play(name, tiers.sharp)
    assert.ok(won && lives < 20, name + ' ' + text)
  }
})

test('a run that reaches wave seven with six shields can still finish Standard', () => {
  for (const name of ['First plan', 'Mortar + rear', 'All gunners', 'Bends']) {
    const { won, text } = play(name, { ...tiers.follows, enter: { wave: 7, lives: 6 } })
    assert.ok(won, name + ' ' + text)
  }
})

test('Veteran beats every hands-off plan', () => {
  for (const name of Object.keys(armies)) assert.equal(play(name, { mode: 'veteran' }).won, false, name)
})

test('five different armies win on Veteran with a moving hero and barrages, none of them untouched', () => {
  for (const name of ['Mortar + rear', 'Chemical', 'Frost', 'Bends', 'Platoons']) {
    const { won, lives, text } = play(name, veteran)
    assert.ok(won && lives < 20, name + ' ' + text)
  }
})

test('Veteran can be won without contracts by armies whose hero only follows the fight', () => {
  for (const name of ['Mortar + rear', 'Railgun + rear', 'Bends']) {
    const { won, run, text } = play(name, { mode: 'veteran', ...tiers.follows, live: true, delay: 1.25 })
    assert.ok(won && !run.contracts, name + ' ' + text)
  }
})

test('no single branch wins Veteran untouched', () => {
  const sites = [2, 1, 0, 5, 8, 6]
  for (const [branch, weapon] of [['marksman', 'railgun'], ['science', 'tesla'], ['demolition', 'rocket']]) {
    const plan = [...sites.flatMap(pad => squad(pad, branch)), ...sites.map(pad => ({ kind: 'upgrade', pad, id: weapon }))]
    assert.ok(commander(parts, { plan, ...veteran }).lives < 20, branch)
  }
})

test('merging squads wins one Veteran campaign and loses another', () => {
  const both = (front, back) => Object.values(pairs(front, back)).map(plan => commander(parts, { plan, ...veteran, live: true }).won)
  assert.deepEqual(both('science', 'gunner'), [true, false])
  assert.deepEqual(both('chemical', 'chemical'), [false, true])
})

test('a nuke and a rebuild still finish Standard, though not for free', () => {
  for (const nukeAt of [6, 7, 8]) {
    const { won, run } = play('Mortar + rear', { ...tiers.follows, live: true, ufo: false, nukeAt })
    assert.ok(won && run.nuked && run.game.lives < 17)
  }
})

test('the right contract saves an army and the wrong one sinks it', () => {
  const wins = (name, seed) => [false, true].map(contracts => play(name, { ...veteran, live: true, seed, contracts }).won)
  assert.deepEqual(wins('Cheap and wide', 2), [false, true])
  assert.deepEqual(wins('All gunners', 2), [true, false])
})

test('no first squad costs shields on Standard before the Captain', () => {
  for (const id of ['gunner', 'demolition', 'marksman', 'chemical', 'science']) {
    const { report } = commander(parts, { plan: [...squad(2, id), ...squad(1, id), ...squad(0, id)], waves: 4 })
    assert.equal(report.at(-1).lives, 20, id)
  }
})

test('the wave-seven ship pays for diverted fire with salvage', () => {
  const [ignored, chased] = [false, true].map(ufo => play('Mortar + rear', { ...veteran, ufo, tech: [], waves: 7 }))
  assert.equal(ignored.run.salvage, 0)
  assert.equal(chased.run.salvage, 1)
  assert.ok(chased.run.game.lives <= ignored.run.game.lives)
  assert.equal(Siege.salvageChoices(chased.run).length, 3)
})
