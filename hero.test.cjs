const test = require('node:test')
const assert = require('node:assert/strict')
const Drill = require('./hero.js')
const Game = require('./game.js')
const RULES = require('./rules.js')

const bendBesideTesla = [252, 350]
const entrance = [180, 200]

function play(drill) {
  assert.ok(Drill.start(drill))
  const events = []
  for (let tick = 0; tick < 90 * 60; tick++) {
    events.push(...Drill.step(drill, 1 / 60))
    if (Drill.status(drill) !== 'running') return events
  }
  assert.fail('The drill never ended')
}

function walkTo(drill, [x, y]) {
  assert.ok(Drill.command(drill, x, y))
  for (let tick = 0; tick < 10 * 60 && drill.hero.target; tick++) Drill.step(drill, 1 / 60)
  assert.deepEqual([drill.hero.x, drill.hero.y], [x, y])
}

test('posting the soldier in the bend beside the Tesla turns the leak into a perfect defense', () => {
  const unmoved = Drill.create()
  play(unmoved)
  assert.equal(Drill.status(unmoved), 'leaked')
  const drill = Drill.create()
  walkTo(drill, bendBesideTesla)
  play(drill)
  assert.equal(Drill.status(drill), 'perfect')
  assert.deepEqual(drill.escaped, {})
  assert.equal(drill.rallied, drill.time)
  assert.ok(drill.hits.blink > 0)
})

test('the ring speeds up a Tesla inside it and leaves one outside alone', () => {
  const pad = Drill.tesla.pad
  const gap = spot => {
    const drill = Drill.create({ hero: true, blinks: 0 })
    if (spot) walkTo(drill, spot)
    drill.hero.cooldown = Infinity
    assert.ok(Drill.start(drill))
    const ticks = []
    for (let tick = 0; tick < 60 * 60 && Drill.status(drill) === 'running'; tick++) {
      if (Drill.step(drill, 1 / 60).some(e => e.kind === 'shot' && e.pad === pad && !e.from)) ticks.push(tick)
    }
    return { rallied: Drill.rallied(drill), seconds: Math.min(...ticks.slice(1).map((t, i) => t - ticks[i])) / 60 }
  }
  const [x, y] = RULES.sectors.vega.pads[pad]
  const near = gap([x + 30, y])
  const far = gap(null)
  const interval = RULES.towers.storm.interval
  assert.deepEqual(near.rallied, [pad])
  assert.deepEqual(far.rallied, [])
  assert.equal(far.seconds.toFixed(2), interval.toFixed(2))
  assert.equal(near.seconds.toFixed(2), (interval / Drill.ranks[0].rally).toFixed(2))
})

test('the soldier walks at its own speed, clamps to map bounds, and rejects bad orders', () => {
  const drill = Drill.create()
  const [x, y] = [drill.hero.x, drill.hero.y]
  assert.ok(Drill.command(drill, x - 400, y))
  Drill.step(drill, 1)
  assert.equal(Math.round(x - drill.hero.x), Drill.soldier.speed)
  assert.equal(drill.hero.y, y)
  assert.deepEqual(Drill.destination(-500, 9000), [18, 556])
  walkTo(drill, [18, 556])
  assert.equal(Drill.command(drill, NaN, 4), false)
  assert.equal(Drill.command(Drill.create({ hero: false, blinks: 1 }), 300, 300), false)
})

test('soldier kills pay like tower kills and earn one promotion that widens the ring', () => {
  const drill = Drill.create({ hero: true, blinks: 0 })
  walkTo(drill, entrance)
  const before = Drill.ring(drill.hero)
  const events = play(drill)
  assert.equal(events.filter(e => e.kind === 'promote').length, 1)
  assert.equal(drill.hero.rank, 1)
  assert.ok(drill.hero.kills > Drill.promotionKills)
  assert.ok(Drill.ring(drill.hero) > before)
  const bounty = Game.wavePlan(5, 'vega').reduce((sum, g) => sum + g.count * RULES.enemies[g.type].gold, 0)
  assert.equal(drill.game.gold, bounty + RULES.waveBonus)
})

test('share links round-trip valid setups and fall back to defaults on junk', () => {
  for (const setup of [{ hero: true, blinks: 0 }, { hero: false, blinks: 3 }]) {
    assert.deepEqual(Drill.read(Drill.hash(setup)), setup)
  }
  for (const junk of ['', '#blinks=4', '#blinks=x']) {
    assert.deepEqual(Drill.read(junk), { hero: true, blinks: 1 })
  }
})
