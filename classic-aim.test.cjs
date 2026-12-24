const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const Progress = require('./progress.js')

const beforePriorities = '{"sector":"bloom","swarm":false,"tech":["battery","repair","drive"],' +
  '"towers":[["cannon",4,"siege"],null,null,["dart",1],null,null,null,null,null,null],' +
  '"gold":120,"lives":11,"wave":12,"pops":140,"charge":4,"swarms":2,"strikes":3,"totalDamage":12,' +
  '"waveDamage":1,"bestShot":6,"waveBest":5}'

const targets = s => s.towers.map(t => t?.target)

test('a save made before priorities restores on First, round-trips Last/Weakest, and saves First byte for byte', () => {
  const s = Progress.restore(JSON.parse(beforePriorities))
  assert.equal(JSON.stringify(Progress.snapshot(s)), beforePriorities)
  assert.ok(Game.aim(s,0,'last'))
  assert.ok(Game.aim(s,3,'weakest'))
  const roundTrip = Progress.restore(Progress.snapshot(s))
  assert.deepEqual([roundTrip.towers[0].target, roundTrip.towers[3].target], ['last', 'weakest'])
  assert.ok(Game.aim(s,0,'first'))
  assert.ok(Game.aim(s,3,'first'))
  assert.equal(JSON.stringify(Progress.snapshot(s)), beforePriorities)
})

test('a damaged priority falls back to First without losing the defense', () => {
  const s = Progress.restore(JSON.parse(beforePriorities))
  Game.aim(s,0,'last')
  Game.aim(s,3,'weakest')
  const data = JSON.parse(JSON.stringify(Progress.snapshot(s)))
  for (const bad of ['__proto__', 7]) {
    const aims = [...data.aims]
    aims[0] = bad
    aims[1] = 'last'
    const restored = Progress.restore({...data,aims})
    assert.deepEqual(targets(restored).filter(Boolean),['weakest'])
    assert.equal(restored.towers[1],null)
    assert.equal(restored.gold,120)
  }
  assert.ok(targets(Progress.restore({...data,aims:'last'})).every(t => t === undefined))
})
