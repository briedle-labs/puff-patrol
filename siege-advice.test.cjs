const test = require('node:test')
const assert = require('node:assert/strict')
const Advice = require('./siege-advice.js')
const Siege = require('./siege.js')
const Forces = require('./forces.js')
const Command = require('./command.js')

const { units } = Forces
const modes = Object.keys(Forces.modes)

function planning(wave, squads = {}, { mode = 'standard', seed = 1 } = {}) {
  const run = Siege.create(mode, seed)
  run.game.wave = wave - 1
  for (const [pad, unit] of Object.entries(squads)) {
    run.game.towers[pad] = { unit, type: units[unit].type, level: units[unit].level, cooldown: 0 }
  }
  return run
}

test('An armored wave names the squad that struggles, its real damage and a training that works', () => {
  for (const mode of modes) {
    const { armor } = Forces.rules(mode).enemies.bulwark
    const { title, text, units: answers } = Advice.threat(planning(3, { 0: 'gunner', 2: 'gunner' }, { mode }))
    assert.equal(title, 'Bulwarks: armor ' + armor)
    assert.match(text, new RegExp('Your Gunner does ' + Math.max(1, units.gunner.damage - armor) + ' damage'))
    assert.ok(answers.length)
    for (const id of answers) assert.ok(units[id].pierces || units[id].damage - armor >= units[id].damage * .7, id)
  }
})

test('Squads that already answer a trick get the credit instead of a purchase', () => {
  const { text, units: answers } = Advice.threat(planning(3, { 0: 'gunner', 1: 'gunner', 2: 'demolition' }))
  assert.deepEqual(answers, [])
  assert.match(text, /Your Demolition handles them/)
})

test('Advice waits for a squad and stays quiet when nothing is dangerous', () => {
  assert.equal(Advice.threat(planning(3)), null)
  assert.equal(Advice.threat(planning(1, { 2: 'infantry' })), null)
})

test('An undefended rift is the threat until squads cover the road behind it', () => {
  const front = planning(6, { 0: 'mortar', 1: 'cryo', 2: 'rocket' })
  assert.equal(Advice.threat(front).kind, 'rift')
  assert.deepEqual(Advice.rear(front), [])
  const covered = planning(6, { 0: 'mortar', 7: 'rocket', 8: 'mortar', 5: 'cryo' })
  assert.notEqual(Advice.threat(covered)?.kind, 'rift')
  assert.ok(Advice.rear(covered).includes(8))
})

test('Every wave of both difficulties gives short, complete advice for any single squad type', () => {
  for (const mode of modes) for (const unit of Object.keys(units)) for (let wave = 1; wave <= 10; wave++) {
    const run = planning(wave, { 2: unit, 5: unit }, { mode })
    const before = structuredClone(run)
    const advice = Advice.threat(run)
    assert.deepEqual(run, before)
    if (!advice) continue
    assert.ok(advice.title.length < 45, advice.title)
    assert.ok(advice.text.length < 130, advice.text)
    assert.doesNotMatch(advice.title + advice.text, /undefined|NaN|null/)
  }
})

test('A loss offers one counter drawn from what got through', () => {
  const run = planning(4, { 0: 'gunner', 2: 'gunner' })
  Object.assign(run.game, { phase: 'lost', wave: 3, gold: 0 })
  assert.match(Advice.counter(run, new Map([['bulwark', 4], ['red', 1]])), /^Bulwarks: armor \d+\. Train /)
  assert.match(Advice.counter(run, new Map([['red', 9]])), /ring fire 1\.5 times/)
  run.game.gold = 90
  assert.match(Advice.counter(run, new Map([['red', 9]])), /90 credits/)
  run.contract = true
  assert.match(Advice.counter(run, new Map([['red', 9]])), /contract/)
})

test('The first footprint keeps the squad in the ring and is a real walk from every site', () => {
  const { pads } = Siege.engine('standard').sector(Siege.create().game)
  for (const pad of pads.keys()) {
    const run = planning(1, { [pad]: 'infantry' })
    const { x, y } = Advice.footprint(run)
    assert.ok(Command.inRing(run, Siege.kit(run), pad, [x, y]), 'site ' + pad)
    assert.ok(Math.hypot(x - run.hero.x, y - run.hero.y) > 50, 'site ' + pad)
    assert.equal(Siege.order(run, { kind: 'move', x, y }), true)
  }
  assert.equal(Advice.footprint(planning(1)), null)
})

test('New squads go near the hero until the rift needs cover', () => {
  assert.equal(Advice.site(planning(1), [280, 294]), 2)
  const run = planning(6, { 0: 'gunner', 2: 'gunner' })
  const pad = Advice.site(run, [184, 270])
  run.game.towers[pad] = { unit: 'infantry', type: 'dart', level: 1, cooldown: 0 }
  assert.deepEqual(Advice.rear(run), [pad])
  const full = planning(2, Object.fromEntries(run.game.towers.map((_, i) => [i, 'infantry'])))
  assert.equal(Advice.site(full, [184, 270]), null)
})

test('The next goal skips earned medals and saves a distant Lean for last', () => {
  const run = planning(1, { 2: 'gunner' })
  Object.assign(run.game, { phase: 'won', wave: 10, totalDamage: 3 })
  run.spent = 1500
  assert.deepEqual(Advice.goal(run, ['first']), { id: 'flawless', text: 'Next, try Flawless. You lost 3 shields this time.' })
  assert.equal(Advice.goal(run, ['first', 'flawless']).id, 'book')
  run.spent = Forces.medals.lean.spend + 40
  assert.equal(Advice.goal(run, ['first', 'flawless']).text, 'Next, try Lean. Spend 40 fewer credits.')
  assert.equal(Advice.goal(run, Object.keys(Forces.medals)), null)
})

test('Rebuilding follows the training a squad came from', () => {
  assert.deepEqual(Advice.lineage('mortar'), ['infantry', 'demolition', 'mortar'])
  assert.deepEqual(Advice.lineage('infantry'), ['infantry'])
})

test('The way back undoes the costly wave and leads only when carrying on is the worse bet', () => {
  const waves = [{ wave: 5, shields: 20 }, { wave: 6, shields: 18 }, { wave: 7, shields: 8 }]
  assert.deepEqual(Advice.wayBack({ shields: 5, falls: 1, waves }, 20), { wave: 6, shields: 18, lead: true })
  assert.deepEqual(Advice.wayBack({ shields: 12, falls: 1, waves }, 20), { wave: 6, shields: 18, lead: false })
  assert.equal(Advice.wayBack({ shields: 12, falls: 2, waves }, 20).lead, true)
  assert.equal(Advice.wayBack({ shields: 20, falls: 1, waves }, 20), null)
  assert.deepEqual(Advice.wayBack({ shields: 20, falls: 2, waves: waves.slice(0, 2) }, 20), { wave: 6, shields: 18, lead: true })
  assert.equal(Advice.wayBack({ shields: 3, falls: 3, waves: [] }, 20), null)
})
