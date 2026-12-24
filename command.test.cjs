const test = require('node:test')
const assert = require('node:assert/strict')
const Command = require('./command.js')
const RULES = require('./rules.js')

const examples = Command.examples()
const general = Command.ranks.at(-1).name

function finish(run, each = () => {}) {
  const events = []
  while (!Command.over(run)) {
    each(run)
    events.push(...Command.step(run))
  }
  return events
}

function until(run, done) {
  while (!done(run) && !Command.over(run)) Command.step(run)
  assert.ok(done(run), 'the run ended before the moment the test needs')
}

function playLive(plan) {
  const run = Command.create({})
  let next = 0
  finish(run, r => {
    const tier = Command.pending(r)
    if (tier !== null) assert.ok(Command.choose(r, plan.skills[tier]))
    while (plan.orders[next]?.wave === r.wave && plan.orders[next].at === r.at) {
      const { kind, x, y } = plan.orders[next++]
      Command.order(r, kind, x, y)
    }
  })
  return run
}

test('the soldier left at the base never earns a promotion and the base falls', () => {
  const result = Command.simulate(examples.idle)
  assert.deepEqual([result.outcome, result.rank, result.shields], ['lost', 'Private', 0])
  assert.ok(result.wave < Command.waves.length && result.seconds > 100)
})

test('two distinct tactics each climb from Private to General and win', () => {
  const local = Command.simulate(examples.local)
  const global = Command.simulate(examples.global)
  for (const result of [local, global]) {
    assert.deepEqual([result.outcome, result.rank, result.wave], ['won', general, Command.waves.length])
    assert.ok(result.shields > 0)
  }
  assert.deepEqual(local.skills, ['signals', 'point'])
  assert.deepEqual(global.skills, ['marksman', 'order'])
  assert.ok(global.kills > 3 * local.kills)
})

test('a rallied tower fires faster and its kills earn merit only inside the ring', () => {
  const gaps = spot => {
    const run = Command.create({ orders: [{ wave: 1, at: 0, kind: 'move', x: spot[0], y: spot[1] }] })
    until(run, r => r.phase === 'battle' && !r.hero.target)
    run.hero.cooldown = Infinity
    const ticks = []
    for (let i = 0; i < 40 * 60 && !Command.over(run) && run.wave === 1; i++) {
      if (Command.step(run).some(e => e.kind === 'shot' && e.pad === 2 && !e.from)) ticks.push(run.frame)
    }
    return { shortest: Math.min(...ticks.slice(1).map((t, i) => t - ticks[i])) / 60, merit: run.merit, rallied: Command.rallied(run) }
  }
  const [x, y] = RULES.sectors.vega.pads[2]
  const near = gaps([x + 20, y + 30])
  const far = gaps([800, 520])
  assert.deepEqual([near.rallied, far.rallied], [[2], []])
  assert.equal(far.shortest.toFixed(2), RULES.towers.storm.interval.toFixed(2))
  assert.equal(near.shortest.toFixed(2), (RULES.towers.storm.interval / Command.ranks[0].rally).toFixed(2))
  assert.ok(near.merit > 0)
  assert.equal(far.merit, 0)
})

test('a predicted ring matches the towers rallied on arrival and covers empty sites', () => {
  const { pads } = RULES.sectors.vega
  for (const [spot, towers, sites] of [
    [[pads[2][0], pads[2][1] + 100], [2], [2]],
    [[pads[2][0], pads[2][1] + 101], [], []],
    [[18, 246], [], [0]]
  ]) {
    const run = Command.create()
    const k = Command.kit(run)
    assert.deepEqual(Command.rallied(run, k, spot), towers)
    assert.deepEqual([...pads.keys()].filter(pad => Command.inRing(run, k, pad, spot)), sites)
    assert.ok(Command.order(run, 'move', ...spot))
    until(run, r => r.at && !r.hero.target)
    assert.deepEqual(Command.rallied(run), towers)
    assert.deepEqual([...pads.keys()].filter(pad => Command.boost(run, k, pad) === k.local), sites)
  }
})

test('the General arrives with a charged air strike that breaks the Mothership barrier', () => {
  const run = Command.create(examples.global)
  let charged = null, broke = false
  while (!Command.over(run)) {
    if (charged === null && run.rank === Command.ranks.length - 1) charged = Command.ready(run)
    const list = Command.step(run)
    const air = list.findIndex(e => e.kind === 'barrage' && e.air)
    if (air >= 0 && list.slice(air).some(e => e.kind === 'break')) broke = true
  }
  assert.deepEqual([charged, broke, run.phase], [true, true, 'won'])
})

test('live orders and choices encode to a link that replays the same outcome', () => {
  const live = playLive(examples.local)
  assert.deepEqual(live.plan, examples.local)
  const hash = Command.encode(live.plan)
  assert.ok(hash.startsWith('#'))
  assert.deepEqual(Command.decode(hash.slice(1)), live.plan)
  assert.deepEqual(Command.simulate(Command.decode(hash)), Command.result(live))
})

test('two player orders before the same frame are both kept and illegal wave orders are refused', () => {
  const run = Command.create({})
  Command.step(run)
  assert.ok(Command.order(run, 'move', 300, 340))
  assert.ok(Command.order(run, 'send'))
  assert.deepEqual(run.plan.orders.map(o => o.kind), ['move', 'send'])
  const events = Command.step(run)
  assert.ok(events.some(e => e.kind === 'wave'))
  assert.deepEqual(run.hero.target, [300, 340])
  assert.equal(Command.order(run, 'send'), false)
  assert.equal(Command.order(run, 'barrage'), false)
})

test('a full recording rejects unrecorded moves and leaves room to take over earlier in its replay', () => {
  const live = Command.create()
  for (let i = 0; i < Command.limits.orders; i++) {
    assert.ok(Command.order(live, 'move', i, 225))
    Command.step(live)
  }
  assert.equal(Command.canRecord(live), false)
  assert.equal(Command.order(live, 'move', 900, 576), false)
  const replay = Command.create(Command.decode(Command.encode(live.plan)))
  Command.step(replay)
  assert.equal(Command.canRecord(replay), true)
  assert.ok(Command.order(replay, 'move', 200, 50))
  assert.equal(replay.plan.orders.length, 2)
})

test('retry returns to the deployment before the wave with the rank, shields and choices held then', () => {
  const run = Command.create(examples.local)
  until(run, r => r.wave === 2)
  const checkpoint = { rank: run.rank, merit: run.merit, shields: run.game.lives, hero: { ...run.hero }, skills: Command.chosen(run) }
  until(run, r => r.rank >= 4 && r.wave === 2)
  const again = Command.retry(run)
  assert.deepEqual([again.wave, again.at, again.phase], [2, 0, 'deploy'])
  assert.deepEqual({ rank: again.rank, merit: again.merit, shields: again.game.lives, hero: again.hero, skills: Command.chosen(again) }, checkpoint)
  assert.deepEqual(again.plan.skills, ['signals'])
  assert.ok(again.plan.orders.every(o => o.wave < 2))
  assert.ok(Command.order(again, 'move', 386, 261))
  until(again, r => Command.pending(r) !== null)
  assert.ok(Command.choose(again, 'order'))
  assert.deepEqual(Command.chosen(again), ['signals', 'order'])
})

test('broken or tampered links decode to nothing', () => {
  const good = Command.encode(examples.local)
  const bad = [
    '', '#v=2&skills=&orders=', good + '&orders=', '#v=1&skills=point.signals&orders=',
    '#v=1&skills=&orders=6.0.s', '#v=1&skills=&orders=1.0.m.901.340', '#v=1&skills=&orders=1.0.x',
    '#v=1&skills=&orders=1.0.b.5.5', '#v=1&skills=&orders=' + Array(Command.limits.orders + 1).fill('1.0.s').join('~'),
    '#' + 'x'.repeat(Command.limits.hash + 1), null
  ]
  for (const hash of bad) assert.equal(Command.decode(hash), null, String(hash).slice(0, 50))
  assert.throws(() => Command.simulate({ skills: ['order'] }))
  assert.throws(() => Command.encode({ orders: [{ wave: 1, at: 0, kind: 'move', x: 1.5, y: 2 }] }))
})
