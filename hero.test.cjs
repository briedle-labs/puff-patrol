const test = require('node:test')
const assert = require('node:assert/strict')
const Drill = require('./hero.js')
const Game = require('./game.js')
const RULES = require('./rules.js')

const bendBesideTesla = [252, 350]
const behindTesla = [324, 250]
const entrance = [180, 200]
const cornerPastWarp = [635, 155]

function play(drill, plan = () => {}) {
  assert.ok(Drill.start(drill))
  const events = []
  let latest = []
  for (let tick = 0; tick < 90 * 60; tick++) {
    plan(drill, tick / 60, latest)
    latest = Drill.step(drill, 1 / 60)
    events.push(...latest)
    if (Drill.status(drill) !== 'running') return events
  }
  assert.fail('The drill never ended')
}

function walkTo(drill, [x, y]) {
  assert.ok(Drill.command(drill, x, y))
  for (let tick = 0; tick < 10 * 60 && drill.hero.target; tick++) Drill.step(drill, 1 / 60)
  assert.deepEqual([drill.hero.x, drill.hero.y], [x, y])
}

test('the prebuilt Tesla holds stock wave 5 on its own', () => {
  const drill = Drill.create({ hero: false, blinks: 0 })
  assert.equal(drill.game.sector, 'vega')
  assert.deepEqual(drill.game.towers.filter(Boolean).map(t => [t.type, t.level]), [['storm', 2]])
  play(drill)
  assert.equal(drill.game.wave, 5)
  assert.equal(drill.game.lives, RULES.lives)
  assert.equal(Drill.status(drill), 'perfect')
})

test('one extra Blink warps past the lone Tesla and costs shields', () => {
  const drill = Drill.create({ hero: false, blinks: 1 })
  play(drill)
  assert.equal(Drill.status(drill), 'leaked')
  assert.deepEqual(drill.escaped, { blink: 1 })
  assert.equal(drill.game.lives, RULES.lives - RULES.enemies.blink.lives)
})

test('the soldier left at its start beside the base cannot stop that Blink', () => {
  const drill = Drill.create()
  assert.deepEqual(drill.setup, { hero: true, blinks: 1 })
  play(drill)
  assert.equal(Drill.status(drill), 'leaked')
  assert.equal(drill.escaped.blink, 1)
  assert.equal(drill.rallied, 0)
})

test('posting the soldier in the bend beside the Tesla turns the leak into a perfect defense', () => {
  const drill = Drill.create()
  walkTo(drill, bendBesideTesla)
  play(drill)
  assert.equal(Drill.status(drill), 'perfect')
  assert.deepEqual(drill.escaped, {})
  assert.equal(drill.rallied, drill.time)
  assert.ok(drill.hits.blink > 0)
})

test('rallying the Tesla from behind it, away from the road, still lets the Blink through', () => {
  const drill = Drill.create()
  walkTo(drill, behindTesla)
  play(drill)
  assert.equal(drill.rallied, drill.time)
  assert.equal(drill.hits.blink, undefined)
  assert.equal(Drill.status(drill), 'leaked')
})

test('heading for the bend after the wave starts still wins if the soldier arrives early', () => {
  const late = at => {
    const drill = Drill.create()
    play(drill, (d, t) => { if (t === at) Drill.command(d, ...bendBesideTesla) })
    return Drill.status(drill)
  }
  assert.equal(late(0), 'perfect')
  assert.equal(late(20), 'leaked')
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

test('the warp marker shows where Blinks actually jump', () => {
  const drill = Drill.create({ hero: false, blinks: 1 })
  assert.ok(Drill.start(drill))
  for (let tick = 0; tick < 60 * 60; tick++) {
    const warp = Drill.step(drill, 1 / 60).find(e => e.kind === 'warp')
    if (!warp) continue
    const blink = drill.game.enemies.find(e => e.type === 'blink')
    assert.ok(Math.hypot(warp.x - Drill.warp.from[0], warp.y - Drill.warp.from[1]) < 4)
    assert.ok(Math.hypot(blink.x - Drill.warp.to[0], blink.y - Drill.warp.to[1]) < 4)
    return
  }
  assert.fail('No Blink warped')
})

test('the soldier walks to a tapped point at its own speed and stays inside the map', () => {
  const drill = Drill.create()
  const [x, y] = [drill.hero.x, drill.hero.y]
  assert.ok(Drill.command(drill, x - 400, y))
  Drill.step(drill, 1)
  assert.equal(Math.round(x - drill.hero.x), Drill.soldier.speed)
  assert.equal(drill.hero.y, y)
  assert.ok(Drill.command(drill, -500, 9000))
  for (let tick = 0; tick < 20 * 60; tick++) Drill.step(drill, 1 / 60)
  assert.equal(drill.hero.target, null)
  assert.ok(drill.hero.x >= 0 && drill.hero.x <= 900 && drill.hero.y >= 0 && drill.hero.y <= 576)
  assert.equal(Drill.command(drill, NaN, 4), false)
  assert.equal(Drill.command(Drill.create({ hero: false, blinks: 1 }), 300, 300), false)
})

test('the destination shown for an order is where the soldier stops, even past the edge', () => {
  for (const [tap, stop] of [[[0, 0], [18, 30]], [[900, 576], [882, 556]], [[-500, 300], [18, 300]], [[400, 200], [400, 200]]]) {
    assert.deepEqual(Drill.destination(...tap), stop)
    const drill = Drill.create()
    assert.ok(Drill.command(drill, ...tap))
    for (let tick = 0; tick < 10 * 60 && drill.hero.target; tick++) Drill.step(drill, 1 / 60)
    assert.deepEqual([drill.hero.x, drill.hero.y], stop)
  }
})

test('soldier kills pay like tower kills and earn exactly one promotion that widens the ring', () => {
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

test('two Blinks beat the bend and entrance posts but fall to a promotion run and a late move into the bend', () => {
  for (const spot of [bendBesideTesla, entrance]) {
    const drill = Drill.create({ hero: true, blinks: 2 })
    walkTo(drill, spot)
    play(drill)
    assert.equal(Drill.status(drill), 'leaked')
  }
  const drill = Drill.create({ hero: true, blinks: 2 })
  walkTo(drill, entrance)
  play(drill, (d, t) => { if (t === 15) Drill.command(d, ...bendBesideTesla) })
  assert.equal(drill.hero.rank, 1)
  assert.equal(Drill.status(drill), 'perfect')
})

test('with three Blinks, a dash to the corner past the first warp saves every shield where staying in the bend leaks', () => {
  const route = dash => {
    const drill = Drill.create({ hero: true, blinks: Drill.maxBlinks })
    walkTo(drill, entrance)
    let warpAt = null
    play(drill, (d, t, latest) => {
      if (t === 15) Drill.command(d, ...bendBesideTesla)
      if (warpAt === null && latest.some(e => e.kind === 'warp')) {
        warpAt = t
        if (dash) Drill.command(d, ...cornerPastWarp)
      }
    })
    return { drill, warpAt }
  }
  const dashed = route(true)
  assert.equal(Drill.maxBlinks, 3)
  assert.ok(Math.abs(dashed.warpAt - 24.33) < 0.05, 'first warp at ' + dashed.warpAt)
  assert.equal(dashed.drill.hero.rank, 1)
  assert.equal(Drill.status(dashed.drill), 'perfect')
  assert.equal(dashed.drill.game.lives, RULES.lives)
  const stayed = route(false).drill
  assert.equal(stayed.hero.rank, 1)
  assert.equal(Drill.status(stayed), 'leaked')
  assert.ok(stayed.escaped.blink > 0)
})

test('share links round-trip every setup and fall back to the challenge on junk', () => {
  for (const hero of [true, false]) {
    for (let blinks = 0; blinks <= Drill.maxBlinks; blinks++) {
      const setup = { hero, blinks }
      assert.deepEqual(Drill.read(Drill.hash(setup)), setup)
    }
  }
  for (const junk of ['', '#', '#blinks=-1', '#blinks=4', '#blinks=99', '#blinks=1.5', '#blinks=x', '#remix=vega.500.20.12']) {
    assert.deepEqual(Drill.read(junk), { hero: true, blinks: 1 })
  }
  assert.deepEqual(Drill.read('#blinks=0&soldier=off'), { hero: false, blinks: 0 })
})
