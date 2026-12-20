const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const RULES = require('./rules.js')
const Remix = require('./remix.js')

const example = {sector:'bloom',gold:500,lives:5,charge:4}

test('a shared link contains only four playable settings', () => {
  const hash = Remix.hash({ ...example, stars:3, currentWave:11, tower:'dart' })
  assert.equal(hash,'#remix=bloom.500.5.4')
  assert.deepEqual(Remix.read(hash),example)
  assert.equal(RULES.gold,150)
})

test('absent and malformed remixes cannot alter the regular campaign', () => {
  for (const bad of ['','#intro','#remix=bloom.100.1','#remix=__proto__.500.1.4',
         '#remix=ember.10.5.12','#remix=ember.1001.5.12','#remix=ember.150.21.12',
         '#remix=vega.150.5.0','#remix=vega.150.5.2e3','#remix=vega.150.5.-1',
         '#remix=vega.150.5.4<script>','#remix=vega.1e2.4.4','#remix=vega.150.5.4.1']) {
    assert.equal(Remix.read(bad),null,bad)
  }
})

test('a custom offline copy edits the four rules without losing other code or comments', () => {
  const source = fs.readFileSync(path.join(__dirname,'rules.js'),'utf8')
  const edited = Remix.source(source,example)
  const copy = vm.runInNewContext(edited+'\nJSON.stringify(RULES)')
  const expected = structuredClone(RULES)
  expected.gold = example.gold
  expected.lives = example.lives
  expected.firstSector = example.sector
  expected.strike.charge = example.charge
  assert.deepEqual(JSON.parse(copy),expected)
  assert.equal(Remix.source(edited,Remix.defaults),source)
  assert.throws(() => Remix.source('',example))
  assert.throws(() => Remix.source(source,{...example,sector:"';throw 1; //"}))
})

test('Power cells always improve a fast custom strike and apply to the chosen sector', () => {
  const Game = require('./game.js')
  try {
    Remix.apply({ ...example, charge:3 })
    const s = Game.newGame()
    assert.equal(s.sector,'bloom')
    assert.equal(s.gold,500)
    assert.equal(s.lives,5)
    assert.equal(s.weapon.charge,3)
    s.wave = 3
    assert.equal(Game.discover(s,'battery'),true)
    assert.equal(s.weapon.charge,2)
  } finally {
    Remix.apply(Remix.defaults)
  }
  assert.equal(Game.newGame().sector,'vega')
})

test('a Cannon lab link changes a real Swarm and then restores the campaign', () => {
  const Game = require('./game.js')
  function firstShot() {
    const run = Game.newGame()
    assert.ok(Game.build(run,4,'cannon'))
    assert.ok(Game.start(run,true))
    for (let i=0;i<600;i++) {
      if (Game.tick(run,1/60).some(event => event.kind === 'shot')) return run.pops
    }
    assert.fail('The Cannon never fired')
  }
  const normal = firstShot()
  const tuned = { ...Remix.defaults, gold:500, radius:240 }
  const link = Remix.hash(tuned)
  assert.equal(link,'#remix=vega.500.20.12.240')
  try {
    Remix.apply(Remix.read(link))
    assert.equal(firstShot(),12)
    Remix.apply(example)
    assert.equal(RULES.towers.cannon.splash,95)
  } finally {
    Remix.apply(Remix.defaults)
  }
  assert.equal(firstShot(),normal)
  assert.equal(normal,5)
})

test('a lab edit travels in the offline game and accepts only a bounded integer', () => {
  const source = fs.readFileSync(path.join(__dirname,'rules.js'),'utf8')
  for (const radius of [40,95,211,250]) {
    const values = { ...example, radius }
    assert.deepEqual(Remix.read(Remix.hash(values)),values)
    const file = Remix.source(source,values)
    assert.equal(vm.runInNewContext(file+'\nRULES.towers.cannon.splash'),radius)
    assert.ok(file.includes('splash: 148'))
  }
  for (const radius of [0,39,251,95.5,'140',null,'constructor',';alert()']) {
    assert.throws(() => Remix.hash({ ...example, radius }))
    assert.throws(() => Remix.source(source,{ ...example, radius }))
  }
  for (const suffix of ['0','39','251','100.1','-200','evil','120#code']) {
    assert.equal(Remix.read(Remix.hash(example)+'.'+suffix),null)
  }
})
