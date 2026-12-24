const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const RULES = require('./rules.js')
const Progress = require('./progress.js')

function memory() {
  const data = new Map()
  return { getItem:k => data.get(k), setItem:(k,v) => data.set(k,v), removeItem:k => data.delete(k) }
}

test('reload returns to the planned defense, retry keeps unspent credits, and clear removes it', () => {
  const disk = memory()
  const log = Progress.create(() => disk)
  const s = Game.newGame('bloom')
  log.checkpoint(s)
  Game.build(s, 0, 'cannon')
  Game.build(s, 1, 'dart')
  log.save(s)
  Game.start(s, true)
  for (let i = 0; i < 150; i++) Game.tick(s,1/60)
  assert.equal(log.save(s), false)
  const reloaded = Progress.create(() => disk)
  const ready = reloaded.load()
  assert.deepEqual([ready.phase, ready.sector, ready.pops, ready.gold, ready.towers[0].type], ['ready', 'bloom', 0, 0, 'cannon'])
  assert.deepEqual(reloaded.retry(), Game.newGame('bloom'))
  log.clear()
  assert.equal(Progress.create(() => disk).load(), null)
})

test('loading rebuilds weapons and shields without extra repairs or stale cooldowns', () => {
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
  assert.deepEqual([ready.lives, ready.weapon.charge, ready.charge, ready.totalDamage, ready.swarms], [11, 8, 7, 13, 3])
  assert.deepEqual(ready.tech, s.tech)
})

test('unavailable storage still allows in-memory retry and separate maps for this tab', () => {
  const log = Progress.create(() => { throw new Error('Storage disabled') })
  assert.equal(log.load(),null)
  const vega = Game.newGame('vega')
  Game.build(vega, 1, 'dart')
  log.checkpoint(vega)
  const bloom = Game.newGame('bloom')
  Game.build(bloom, 2, 'cannon')
  log.checkpoint(bloom)
  Game.sell(bloom,2)
  assert.equal(log.save(bloom),false)
  assert.deepEqual([log.retry().sector, log.retry().towers[2].type], ['bloom', 'cannon'])
  const copy = log.defense('vega')
  assert.equal(copy.towers[1].type,'dart')
  copy.towers[1] = null
  assert.equal(log.defense('vega').towers[1].type,'dart')
  assert.equal(log.defense('__proto__'),null)
  log.clear()
  assert.deepEqual([log.retry().sector, log.retry().towers[2], log.defense('vega').towers[1].type], ['bloom', null, 'dart'])
})

test('stale rules, invalid JSON and impossible checkpoints leave the game playable', () => {
  const disk = memory()
  const log = Progress.create(() => disk)
  const s = Game.newGame()
  Game.build(s,0,'cannon')
  log.checkpoint(s)
  RULES.gold += 1
  try { assert.equal(Progress.create(() => disk).load(),null) }
  finally { RULES.gold -= 1 }
  assert.equal(Progress.create(() => ({ getItem:() => '{' })).load(),null)
  for (const changes of [{sector:'__proto__'}, {towers:[]}, {tech:['nova']}, {gold:-10}, {lives:0}, {charge:999}, {swarm:1}]) {
    assert.equal(Progress.restore({...Progress.snapshot(s), ...changes}),null)
  }
  for (const tower of [['cannon',4], ['toString',1], 'foo']) {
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
  assert.deepEqual(Progress.create(() => disk).record('bloom'),{stars:3,cleared:15})
  assert.deepEqual(Progress.create(() => disk,'remix').record('bloom'),{stars:0,cleared:0})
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
    storage.setItem('xeno-watch:run:1',JSON.stringify({ rules,planned:Progress.snapshot(s),unspent:Progress.snapshot(s) }))
    return Progress.create(() => storage).load()
  }
  const resumed = load()
  assert.deepEqual([resumed.wave, resumed.towers[0].type, resumed.gold, resumed.lives], [12, 'dart', 90, 9])
  s.wave = 6
  assert.equal(load().wave,6)
  rules.waves[3][0].count++
  assert.equal(load(),null)
})

test('each map keeps its own save and a damaged neighbor cannot corrupt a healthy map', () => {
  const disk = memory()
  const saves = Progress.create(() => disk)
  for (const [i, [sector, tower]] of [['vega','cannon'],['bloom','dart'],['ember','storm']].entries()) {
    const s = Game.newGame(sector)
    s.wave = i + 1
    saves.checkpoint(s)
    assert.ok(Game.build(s,0,tower))
    saves.save(s)
  }
  const opened = Progress.create(() => disk)
  assert.equal(opened.load().sector,'ember')
  assert.equal(opened.defense('vega').towers[0].type,'cannon')
  opened.clear()
  const again = Progress.create(() => disk)
  again.load()
  assert.deepEqual([again.defense('vega').towers[0].type, again.defense('ember').towers[0]], ['cannon', null])

  const key = 'xeno-watch:run:1'
  const data = JSON.parse(disk.getItem(key))
  data.others.vega.planned.sector = 'bloom'
  disk.setItem(key,JSON.stringify(data))
  const isolated = Progress.create(() => disk)
  assert.equal(isolated.load().sector,'ember')
  assert.equal(isolated.defense('vega'),null)
})
