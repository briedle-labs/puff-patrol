const test = require('node:test')
const assert = require('node:assert/strict')
const Advice = require('./siege-advice.js')
const Siege = require('./siege.js')
const Forces = require('./forces.js')
const Command = require('./command.js')

const { units } = Forces

function planning(wave, squads = {}, { mode = 'standard', seed = 1, map = 'vega' } = {}) {
  const run = Siege.create(mode, seed, map)
  run.game.wave = wave - 1
  for (const [pad, unit] of Object.entries(squads)) {
    run.game.towers[pad] = { unit, type: units[unit].type, level: units[unit].level, cooldown: 0 }
  }
  return run
}

test('an armored wave names the struggling squad and answers, or credits one that already handles it', () => {
  const { armor } = Forces.rules('standard').enemies.bulwark
  const { title, text, units: answers } = Advice.threat(planning(13, { 0: 'gunner', 2: 'gunner', 5: 'gunner', 7: 'gunner' }))
  assert.equal(title, 'Bulwarks: armor ' + armor)
  assert.match(text, new RegExp('Your Gunner does ' + Math.max(1, units.gunner.damage - armor) + ' damage'))
  assert.ok(answers.length && answers.every(id => units[id].pierces || units[id].damage - armor >= units[id].damage * .7))

  const covered = planning(13, { 0: 'gunner', 1: 'gunner', 5: 'gunner', 7: 'mortar' })
  covered.game.gold = 0
  const reply = Advice.counter(covered, new Map([['bulwark', 9]]))
  assert.match(reply, /Your Mortar handles them/)
  assert.doesNotMatch(reply, /Train/)
})

test('advice stays quiet without squads or real danger, and covers every wave trick without mutating the run', () => {
  assert.equal(Advice.threat(planning(3)), null)
  assert.equal(Advice.threat(planning(1, { 2: 'infantry' })), null)
  for (const [map, unit] of [['vega', 'gunner'], ['bloom', 'mortar'], ['ember', 'gunner']]) {
    for (let wave = 1; wave <= 30; wave++) {
      const run = planning(wave, { 2: unit, 5: unit }, { map })
      const before = structuredClone(run)
      const advice = Advice.threat(run)
      assert.deepEqual(run, before)
      if (advice) assert.doesNotMatch(advice.title + advice.text, /undefined|NaN|null/)
    }
  }
  const seen = []
  for (const map of Object.keys(Forces.maps)) {
    for (const [wave, groups] of Object.entries(Forces.rules().sectors[map].waves)) {
      const { chief } = groups.find(group => group.chief) || {}
      if (!chief) continue
      const note = Advice.chief(planning(Number(wave), { 2: 'gunner' }, { map }))
      assert.equal(note.chief, chief)
      assert.ok(note.title && note.text && !/undefined|NaN|null/.test(note.title + note.text))
      seen.push(chief)
    }
  }
  assert.equal(seen.length, Object.keys(Forces.chiefs).length)
  assert.equal(Advice.chief(planning(11)), null)
  const mid = planning(10, { 2: 'gunner' })
  mid.game.phase = 'running'
  assert.equal(Advice.chief(mid), null)
})

test('an undefended rift is the threat until squads cover the road behind it', () => {
  const front = planning(6, { 0: 'mortar', 1: 'cryo', 2: 'rocket' })
  assert.equal(Advice.threat(front).kind, 'rift')
  assert.deepEqual(Advice.rear(front), [])
  const covered = planning(6, { 0: 'mortar', 7: 'rocket', 8: 'mortar', 5: 'cryo' })
  assert.notEqual(Advice.threat(covered)?.kind, 'rift')
  assert.ok(Advice.rear(covered).includes(8))
})

test('on two roads the advice names the road short of guns and picks a site beside it', () => {
  const lopsided = planning(8, { 0: 'gunner', 2: 'gunner', 4: 'gunner' }, { map: 'ember' })
  const threat = Advice.threat(lopsided)
  assert.deepEqual([threat.kind, threat.title], ['lane', 'The upper road needs more guns'])
  const pad = Advice.site(lopsided, [165, 245], threat.lane)
  assert.ok(pad !== null && ![0, 2, 4].includes(pad))
  const even = planning(8, { 1: 'marksman', 3: 'marksman', 6: 'marksman' }, { map: 'ember' })
  assert.notEqual(Advice.threat(even)?.kind, 'lane')
})

test('a loss picks the highest-priority counter from leaks, contracts, unspent gold or level-1 defenders', () => {
  const run = planning(4, { 0: 'gunner', 2: 'gunner' })
  Object.assign(run.game, { phase: 'lost', wave: 3, gold: 0 })
  assert.match(Advice.counter(run, new Map([['bulwark', 4], ['red', 1]])), /^Bulwarks: armor \d+\. Train /)
  assert.match(Advice.counter(run, new Map([['carrier', 3]])), /^Carriers: each splits into 3 drones\. Train /)
  assert.match(Advice.counter(run, new Map([['red', 9]])), /ring fire 1\.4 times/)
  run.game.gold = 90
  assert.match(Advice.counter(run, new Map([['red', 9]])), /90 credits/)
  run.contract = true
  assert.match(Advice.counter(run, new Map([['red', 9]])), /contract/)

  const evolve = planning(13, { 0: 'gunner' })
  evolve.game.towers[2] = { type: 'dart', level: 3, cooldown: 0 }
  assert.match(Advice.counter(evolve, new Map([['bulwark', 4]])), /evolve a Pulse into a Railgun/)

  const green = planning(9, { 0: 'infantry', 2: 'infantry', 5: 'infantry', 6: 'infantry' })
  Object.assign(green.game, { phase: 'lost', wave: 9, gold: 0 })
  assert.match(Advice.counter(green, new Map()), /^4 of your defenders are still level 1/)
})

test('the first footprint keeps the squad in the ring and is a legal move', () => {
  for (const pad of [0, 5]) {
    const run = planning(1, { [pad]: 'infantry' })
    const { x, y } = Advice.footprint(run)
    assert.ok(Command.inRing(run, Siege.kit(run), pad, [x, y]))
    assert.equal(Siege.order(run, { kind: 'move', x, y }), true)
  }
  assert.equal(Advice.footprint(planning(1)), null)
})

test('new squads go near the hero until the rift needs cover', () => {
  assert.equal(Advice.site(planning(1), [280, 294]), 2)
  const run = planning(6, { 0: 'gunner', 2: 'gunner' })
  const pad = Advice.site(run, [184, 270])
  run.game.towers[pad] = { unit: 'infantry', type: 'dart', level: 1, cooldown: 0 }
  assert.deepEqual(Advice.rear(run), [pad])
  const full = planning(2, Object.fromEntries(run.game.towers.map((_, i) => [i, 'infantry'])))
  assert.equal(Advice.site(full, [184, 270]), null)
})

test('the next goal skips earned medals and saves a distant Lean for last', () => {
  const run = planning(1, { 2: 'gunner' })
  Object.assign(run.game, { phase: 'won', wave: 30, totalDamage: 3 })
  run.spent = 12000
  assert.deepEqual(Advice.goal(run, ['first']), { id: 'flawless', text: 'Next, try Flawless. You lost 3 shields this time.' })
  assert.equal(Advice.goal(run, ['first', 'flawless']).id, 'book')
  run.spent = Forces.medals.lean.spend + 40
  assert.equal(Advice.goal(run, ['first', 'flawless']).text, 'Next, try Lean. Spend 40 fewer credits.')
  assert.equal(Advice.goal(run, Object.keys(Forces.medals)), null)
})

test('rebuilding follows the training lineage of a squad', () => {
  assert.deepEqual(Advice.lineage('infantry'), ['infantry'])
  assert.deepEqual(Advice.lineage('mortar', 5), ['infantry', 'demolition', 'mortar', 'mortar', 'mortar'])
})

test('the way back undoes the costly wave and leads only when carrying on is the worse bet', () => {
  const waves = [{ wave: 5, shields: 20 }, { wave: 6, shields: 18 }, { wave: 7, shields: 8 }]
  assert.deepEqual(Advice.wayBack({ shields: 5, falls: 1, waves }, 20), { wave: 6, shields: 18, lead: true })
  assert.deepEqual(Advice.wayBack({ shields: 12, falls: 1, waves }, 20), { wave: 6, shields: 18, lead: false })
  assert.equal(Advice.wayBack({ shields: 12, falls: 2, waves }, 20).lead, true)
  assert.equal(Advice.wayBack({ shields: 20, falls: 1, waves }, 20), null)
  assert.deepEqual(Advice.wayBack({ shields: 20, falls: 2, waves: waves.slice(0, 2) }, 20), { wave: 6, shields: 18, lead: true })
  assert.equal(Advice.wayBack({ shields: 3, falls: 3, waves: [] }, 20), null)
})
