const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const RULES = require('./rules.js')
const Game = require('./game.js')
const Remix = require('./remix.js')

const example = {sector:'bloom',gold:500,lives:5,charge:4}

test('shared links encode four or five bounded settings and reject malformed fragments', () => {
  const hash = Remix.hash({ ...example, stars:3, tower:'dart' })
  assert.equal(hash,'#remix=bloom.500.5.4')
  assert.deepEqual(Remix.read(hash),example)
  assert.deepEqual(Remix.read(Remix.hash({ ...example, radius:211 })),{ ...example, radius:211 })
  for (const bad of ['','#remix=__proto__.500.1.4','#remix=ember.1001.5.12','#remix=vega.150.5.0','#remix=vega.150.5.4.251','#remix=vega.150.5.4.39']) {
    assert.equal(Remix.read(bad),null,bad)
  }
  for (const radius of [39, 251, 95.5, '140']) assert.throws(() => Remix.hash({ ...example, radius }))
})

test('a custom offline copy edits rules without losing comments and rejects bad inputs', () => {
  const source = fs.readFileSync(path.join(__dirname,'rules.js'),'utf8')
  const edited = Remix.source(source,{ ...example, radius:211 })
  const copy = JSON.parse(vm.runInNewContext(edited+'\nJSON.stringify(RULES)'))
  assert.deepEqual([copy.gold, copy.lives, copy.firstSector, copy.strike.charge, copy.towers.cannon.splash], [500, 5, 'bloom', 4, 211])
  assert.equal(Remix.source(Remix.source(source,example),Remix.defaults),source)
  assert.throws(() => Remix.source('',example))
  assert.throws(() => Remix.source(source,{...example,sector:"';throw 1; //"}))
})

test('Power cells improve a fast custom strike and Cannon lab links apply and restore cleanly', () => {
  function firstShot() {
    const run = Game.newGame()
    assert.ok(Game.build(run,4,'cannon') && Game.start(run,true))
    for (let i=0;i<600;i++) if (Game.tick(run,1/60).some(e => e.kind === 'shot')) return run.pops
    assert.fail('The Cannon never fired')
  }
  const normal = firstShot()
  try {
    Remix.apply({ ...example, charge:3 })
    const s = Game.newGame()
    assert.deepEqual([s.sector, s.gold, s.lives, s.weapon.charge], ['bloom', 500, 5, 3])
    s.wave = 3
    assert.equal(Game.discover(s,'battery'),true)
    assert.equal(s.weapon.charge,2)

    Remix.apply(Remix.read('#remix=vega.500.20.12.240'))
    assert.equal(firstShot(),12)
  } finally {
    Remix.apply(Remix.defaults)
  }
  assert.deepEqual([Game.newGame().sector, RULES.towers.cannon.splash, firstShot()], ['vega', 95, normal])
})
