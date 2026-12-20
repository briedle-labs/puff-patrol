const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('./game.js')
const RULES = require('./rules.js')

function distanceToLane([px, py], path) {
  return Math.min(...path.slice(1).map(([x, y], i) => {
    const [a, b] = path[i]
    const dx = x - a, dy = y - b
    const t = Math.min(1, Math.max(0, ((px-a)*dx + (py-b)*dy) / (dx*dx + dy*dy)))
    return Math.hypot(a + t*dx - px, b + t*dy - py)
  }))
}

test('every site is clear of traffic and in reach for all four starting towers', () => {
  const shortest = Math.min(...Object.values(RULES.towers).map(t => t.range))
  for (const key of ['vega', 'bloom', 'ember']) {
    const s = Game.newGame(key)
    const map = Game.sector(s)
    assert.equal(s.sector, key)
    assert.equal(s.towers.length, 10)
    assert.equal(map.pads.length, 10)
    for (const [i, site] of map.pads.entries()) {
      const distance = Math.min(...map.paths.map(p => distanceToLane(site, p)))
      assert.ok(distance >= 65 && distance < shortest, key + ' site ' + (i+1))
      for (const [x, y] of map.pads.slice(i+1)) {
        assert.ok(Math.hypot(x-site[0], y-site[1]) > 120, 'Touch targets overlap')
      }
    }
    for (const path of map.paths) assert.deepEqual(path.at(-1), map.paths[0].at(-1))
  }
  assert.equal(Game.newGame().sector, 'vega')
})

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

test('a leaking carrier costs shields without releasing drones', () => {
  const s = Game.newGame('bloom')
  s.wave = 1
  Game.start(s)
  const events = []
  for (let i = 0; i < 3600 && s.phase === 'running'; i++) events.push(...Game.tick(s, 1/60))
  assert.ok(events.some(e => e.kind === 'leak' && e.type === 'carrier'))
  assert.equal(events.some(e => e.type === 'drone'), false)
  assert.equal(s.pops, 0)
})

const defenses = {
  vega: [[2,'cannon'],[0,'dart'],[5,'frost'],[8,'storm'],[1,'dart'],[6,'cannon'],[4,'frost']],
  bloom: [[0,'cannon'],[1,'dart'],[5,'storm'],[7,'frost'],[3,'cannon'],[6,'frost'],[8,'dart'],[9,'storm']],
  ember: [[0,'dart'],[5,'dart'],[1,'cannon'],[2,'cannon'],[6,'frost'],[7,'frost'],[8,'storm'],[9,'storm'],[3,'dart'],[4,'dart']]
}

for (const [key, team] of Object.entries(defenses)) {
  test(key + ' can earn every star with purchases, research and timed strikes', () => {
    const s = Game.newGame(key)
    const picks = key === 'ember' ? ['split','repair','scope'] : ['winter','shatter','drive']
    const orders = key === 'ember' ? team.flatMap(t => [t,t]).concat(team) : [...team,...team,...team]
    const evolutions = {dart:'rail',cannon:'quake',frost:'prism',storm:'arc'}
    orders.push(...team,...team)
    for (let wave = 1; wave <= RULES.waves.length; wave++) {
      if (Game.offer(s)) assert.ok(Game.discover(s, picks[s.tech.length]))
      while (orders.length) {
        const [pad, type] = orders[0]
        const tower = s.towers[pad]
        const bought = !tower ? Game.build(s,pad,type) : tower.level === 3
          ? Game.evolve(s,pad,evolutions[type]) : Game.upgrade(s,pad)
        if (!bought) break
        orders.shift()
      }
      assert.ok(Game.start(s, key === 'vega' && [2,4,6,8,10,11].includes(wave)))
      for (let frame = 0; frame < 5400 && s.phase === 'running'; frame++) {
        Game.tick(s, 1/60)
        if (frame % 12) continue
        const target = Game.strikeTarget(s)
        if (target && (RULES.enemies[target.type].barrier || target.remaining < 280 ||
            Game.strikeTargets(s).length >= (key === 'ember' ? 2 : 4))) Game.strike(s)
      }
      assert.equal(s.totalDamage, 0, 'Leaked on wave ' + wave)
    }
    assert.equal(s.phase, 'won')
    const goal = Game.sector(s).goal
    const progress = { swarms:s.swarms, shot:s.bestShot, strikes:s.strikes }
    assert.ok(progress[goal.type] >= goal.count, goal.type)
  })
}
