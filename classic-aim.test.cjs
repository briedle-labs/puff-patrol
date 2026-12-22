const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const RULES = require('./rules.js')
const Progress = require('./progress.js')

const beforePriorities = '{"sector":"bloom","swarm":false,"tech":["battery","repair","drive"],' +
  '"towers":[["cannon",4,"siege"],null,null,["dart",1],null,null,null,null,null,null],' +
  '"gold":120,"lives":11,"wave":12,"pops":140,"charge":4,"swarms":2,"strikes":3,"totalDamage":12,' +
  '"waveDamage":1,"bestShot":6,"waveBest":5}'

function memory() {
  const data = new Map()
  return { getItem:k => data.get(k) ?? null, setItem:(k,v) => data.set(k,v), removeItem:k => data.delete(k) }
}

const targets = s => s.towers.map(t => t?.target)

test('a save made before priorities restores with every tower on First and saves back byte for byte', () => {
  const s = Progress.restore(JSON.parse(beforePriorities))
  assert.deepEqual(s.towers[0], {type:'cannon',level:4,cooldown:0,path:'siege'})
  assert.deepEqual(s.towers[3], {type:'dart',level:1,cooldown:0})
  assert.equal(JSON.stringify(Progress.snapshot(s)), beforePriorities)
  assert.ok(Game.aim(s,0,'last'))
  assert.notEqual(JSON.stringify(Progress.snapshot(s)), beforePriorities)
  assert.ok(Game.aim(s,0,'first'))
  assert.equal(JSON.stringify(Progress.snapshot(s)), beforePriorities)
})

test('Last and Weakest return after a reload, a retry and a visit to another map', () => {
  const disk = memory()
  const log = Progress.create(() => disk)
  const s = Progress.restore(JSON.parse(beforePriorities))
  Game.aim(s,0,'last')
  log.checkpoint(s)
  Game.aim(s,3,'weakest')
  log.save(s)
  log.checkpoint(Game.newGame('vega'))

  const reopened = Progress.create(() => disk)
  assert.equal(reopened.load().sector,'vega')
  const bloom = reopened.defense('bloom')
  assert.deepEqual(bloom.towers, s.towers)
  reopened.save(bloom)
  const again = reopened.retry()
  assert.equal(again.towers[0].target,'last')
  assert.equal('target' in again.towers[3],false)
})

test('a damaged priority falls back to First without losing the defense', () => {
  const s = Progress.restore(JSON.parse(beforePriorities))
  Game.aim(s,0,'last')
  Game.aim(s,3,'weakest')
  const data = JSON.parse(JSON.stringify(Progress.snapshot(s)))
  for (const bad of ['random','__proto__','toString','Last',7,true,{},['last']]) {
    const aims = [...data.aims]
    aims[0] = bad
    aims[1] = 'last'
    aims[40] = 'last'
    const restored = Progress.restore({...data,aims})
    assert.deepEqual(targets(restored).filter(Boolean),['weakest'],JSON.stringify(bad))
    assert.deepEqual(restored.towers[0],{type:'cannon',level:4,cooldown:0,path:'siege'})
    assert.equal(restored.towers[1],null)
    assert.equal(restored.gold,120)
  }
  for (const aims of [null,'last',3,{0:'last'}]) {
    assert.ok(targets(Progress.restore({...data,aims})).every(t => t === undefined),JSON.stringify(aims))
  }
})
