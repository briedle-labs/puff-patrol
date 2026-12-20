const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const RULES = require('./rules.js')
const Progress = require('./progress.js')

function memory() {
  const data = new Map()
  return { getItem:k => data.get(k), setItem:(k,v) => data.set(k,v), removeItem:k => data.delete(k) }
}

test('reload returns to the planned defense, retry keeps the unspent credits', () => {
  const disk = memory()
  const log = Progress.create(() => disk)
  const s = Game.newGame('bloom')
  log.checkpoint(s)
  Game.build(s, 0, 'cannon')
  Game.build(s, 1, 'dart')
  log.save(s)
  Game.start(s, true)
  for (let i = 0; i < 150; i++) Game.tick(s,1/60)
  assert.equal(s.phase, 'running')
  assert.ok(s.pops)
  log.save(s)
  const reloaded = Progress.create(() => disk)
  const ready = reloaded.load()
  assert.equal(ready.phase, 'ready')
  assert.equal(ready.sector, 'bloom')
  assert.equal(ready.pops, 0)
  assert.equal(ready.gold, 0)
  assert.equal(ready.towers[0].type, 'cannon')
  assert.deepEqual(ready.enemies, [])
  assert.deepEqual(reloaded.retry(), Game.newGame('bloom'))
  log.clear()
  assert.equal(Progress.create(() => disk).load(), null)
})

test('loading rebuilds weapons, shields and levels without extra repairs or stale cooldowns', () => {
  const disk = memory()
  const log = Progress.create(() => disk)
  const s = Game.newGame('ember')
  s.wave = 9
  for (const id of ['battery','repair','drive']) Game.discover(s,id)
  Game.build(s,5,'dart')
  Game.upgrade(s,5)
  Object.assign(s,{lives:11,totalDamage:13,pops:300,charge:7,strikes:11,swarms:3,bestShot:8,waveBest:6,swarm:true})
  log.checkpoint(s)
  s.towers[5].cooldown = .2
  const ready = Progress.create(() => disk).load()
  assert.deepEqual(ready.towers[5], {type:'dart',level:2,cooldown:0})
  assert.equal(ready.lives,11)
  assert.equal(ready.weapon.charge,8)
  assert.equal(ready.charge,7)
  assert.equal(ready.totalDamage,13)
  assert.equal(ready.strikes,11)
  assert.equal(ready.swarms,3)
  assert.equal(ready.bestShot,8)
  assert.equal(ready.waveBest,6)
  assert.deepEqual(ready.tech,s.tech)
  assert.equal(Game.start(ready),true)
  assert.equal(ready.wave,10)
})

test('unavailable storage still allows a fresh start and an in-memory retry', () => {
  const log = Progress.create(() => { throw new Error('Storage disabled') })
  assert.equal(log.load(),null)
  const s = Game.newGame()
  Game.build(s, 1, 'dart')
  log.checkpoint(s)
  Game.sell(s,1)
  assert.equal(log.save(s),false)
  assert.equal(log.retry().gold,90)
  assert.equal(log.retry().towers[1].type,'dart')
  log.clear()
  assert.equal(log.retry(),null)
})

test('stale rules, invalid JSON and impossible checkpoints leave the game playable', () => {
  const disk = memory()
  const log = Progress.create(() => disk)
  const s = Game.newGame()
  Game.build(s,0,'cannon')
  log.checkpoint(s)
  assert.equal(log.load().gold,60)
  RULES.gold += 1
  try { assert.equal(Progress.create(() => disk).load(),null) }
  finally { RULES.gold -= 1 }
  assert.equal(Progress.create(() => ({ getItem:() => '{' })).load(),null)
  for (const changes of [
    {sector:'bad'}, {sector:'__proto__'}, {towers:[]}, {tech:['nova']},
    {gold:-10}, {lives:0}, {wave:3.4}, {charge:999}, {swarm:1}, {tech:null}
  ]) {
    assert.equal(Progress.restore({...Progress.snapshot(s), ...changes}),null)
  }
  for (const tower of [['cannon',4],['toString',1],[null,2],'foo']) {
    const data = Progress.snapshot(s)
    data.towers[0] = tower
    assert.equal(Progress.restore(data),null)
  }
})

test('a replay cannot erase a better star rating or endless record', () => {
  const disk = memory()
  const log = Progress.create(() => disk)
  log.record('bloom',3,12)
  log.record('bloom',0,15)
  log.record('bloom',1,12)
  log.clear()
  const reloaded = Progress.create(() => disk)
  assert.deepEqual(reloaded.record('bloom'),{stars:3,cleared:15})
  assert.deepEqual(reloaded.record('ember'),{stars:0,cleared:0})
  const custom = Progress.create(() => disk,'remix')
  assert.deepEqual(custom.record('bloom'),{stars:0,cleared:0})
})

test('an evolved defense reloads with the same branch and can retry before the purchase', () => {
  const storage = memory()
  const log = Progress.create(() => storage)
  const s = Game.newGame('ember')
  s.wave = 12
  s.gold = 510
  Game.build(s,1,'cannon')
  Game.upgrade(s,1)
  Game.upgrade(s,1)
  log.checkpoint(s)
  assert.ok(Game.evolve(s,1,'siege'))
  log.save(s)
  const reopened = Progress.create(() => storage)
  const planned = reopened.load()
  assert.equal(Game.stats(planned.towers[1],planned).name,'Siege')
  assert.equal(planned.gold,0)
  const again = reopened.retry()
  assert.equal(again.gold,240)
  assert.ok(Game.evolve(again,1,'quake'))
  assert.equal(Game.stats(again.towers[1],again).name,'Quake')
})

test('a 12-wave save can enter the new campaign but edited rules still start fresh', () => {
  const storage = memory()
  const s = Game.newGame('bloom')
  s.wave = 18
  s.lives = 9
  Game.build(s,0,'dart')
  const rules = structuredClone(RULES)
  delete rules.upgrades
  delete rules.evolutions
  rules.waves.length = 12
  for (const id of ['bulwark','mender','blink','reaver','regent','titan']) delete rules.enemies[id]
  for (const sector of Object.values(rules.sectors)) {
    delete sector.reinforcements
    for (const key in sector.waves) if (Number(key) > 12) delete sector.waves[key]
  }
  function load() {
    const data = { rules,planned:Progress.snapshot(s),unspent:Progress.snapshot(s) }
    storage.setItem('xeno-watch:run:1',JSON.stringify(data))
    return Progress.create(() => storage).load()
  }
  const resumed = load()
  assert.equal(resumed.wave,12)
  assert.equal(resumed.towers[0].type,'dart')
  assert.equal(resumed.gold,90)
  assert.equal(resumed.lives,9)
  assert.ok(Game.start(resumed))
  assert.equal(resumed.wave,13)
  s.wave = 6
  assert.equal(load().wave,6)
  rules.waves[3][0].count++
  assert.equal(load(),null)
})
