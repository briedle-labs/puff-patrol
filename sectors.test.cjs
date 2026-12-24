const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const RULES = require('./rules.js')

test('the two portals alternate, converge on the same base, and leave Vega Rift unchanged', () => {
  const ember = Game.newGame('ember'), vega = Game.newGame()
  Game.start(ember)
  Game.start(vega)
  for (let i = 0; i < 88; i++) {
    Game.tick(ember, 1/60)
    Game.tick(vega, 1/60)
  }
  assert.deepEqual(ember.enemies.map(e => e.y), [209,367,209])
  assert.deepEqual(vega.enemies.map(e => e.y), [135,135,135])
  const leaks = []
  while (ember.phase === 'running') leaks.push(...Game.tick(ember, 1/60))
  assert.equal(leaks.length, 14)
  assert.ok(leaks.every(e => e.x === 849 && e.y === 288))
  assert.equal(ember.lives, 6)
  assert.equal(vega.lives, 20)
})

test('a destroyed carrier releases live drones behind it before the wave can finish', () => {
  const s = Game.newGame('bloom')
  s.wave = 1
  Game.start(s)
  const count = s.waveTotal
  for (let i = 0; i < 900 && !s.enemies.some(e => e.type === 'carrier' && e.x > 100); i++) {
    Game.tick(s, 1 / 60)
  }
  const ship = s.enemies.find(e => e.type === 'carrier')
  assert.ok(ship)
  s.charge = s.weapon.charge
  const events = Game.strike(s, ship)
  const drones = s.enemies.filter(e => e.type === 'drone')
  assert.ok(events.some(e => e.kind === 'pop' && e.type === 'carrier'))
  assert.equal(drones.length, RULES.enemies.carrier.hatch)
  assert.equal(s.waveTotal, count + drones.length)
  assert.ok(drones.every(d => d.hp === d.maxHp && d.distanceAlongPath <= ship.distanceAlongPath))
  assert.ok(new Set(drones.map(d => d.x)).size > 1)
  assert.equal(s.phase, 'running')
  assert.equal(s.charge, 0)
})
