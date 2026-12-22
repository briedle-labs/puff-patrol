const test = require('node:test')
const assert = require('node:assert/strict')
const Command = require('./command.js')
const RULES = require('./rules.js')

const examples = Command.examples()
const general = Command.ranks.at(-1).name
const swap = (plan, skills) => ({ ...plan, skills })
const without = (plan, drop) => ({ ...plan, orders: plan.orders.filter(o => !drop(o)) })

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
  assert.equal(result.outcome, 'lost')
  assert.ok(result.wave < Command.waves.length)
  assert.equal(result.rank, 'Private')
  assert.equal(result.shields, 0)
  assert.ok(result.seconds > 100, 'time alone promotes nobody')
})

test('two distinct tactics each climb from Private to General and win', () => {
  const local = Command.simulate(examples.local)
  const global = Command.simulate(examples.global)
  for (const result of [local, global]) {
    assert.equal(result.outcome, 'won')
    assert.equal(result.rank, general)
    assert.equal(result.wave, Command.waves.length)
    assert.ok(result.shields > 0)
  }
  assert.deepEqual(local.skills, ['signals', 'point'])
  assert.deepEqual(global.skills, ['marksman', 'order'])
  assert.ok(global.kills > 3 * local.kills, 'the Marksman downs ships with the rifle, the rally post lets towers do it')
  assert.equal(Command.simulate(examples.hunter).shields, RULES.lives)
})

test('a rank change happens only from merit and comes with a promotion event', () => {
  const run = Command.create(examples.local)
  const promotions = finish(run).filter(e => e.kind === 'promote')
  assert.deepEqual(promotions.map(e => e.rank), Command.ranks.slice(1).map((_, i) => i + 1))
  assert.ok(run.merit >= Command.ranks.at(-1).merit)
})

test('each kill credited to a tower in the rally ring names its pad, even on a chain or splash', () => {
  const run = Command.create(examples.local)
  const rallyKills = []
  while (!Command.over(run)) {
    const events = Command.step(run)
    for (const event of events) {
      if (event.kind === 'pop' && event.merit && event.pad !== undefined) rallyKills.push(event.pad)
    }
  }
  assert.ok(rallyKills.includes(2))
  assert.ok(rallyKills.includes(5))
  assert.equal(rallyKills.length + run.kills, run.merit)
})

test('moving the soldier is what saves shields', () => {
  for (const name of ['local', 'global']) {
    assert.equal(Command.simulate(without(examples[name], o => o.kind === 'move')).outcome, 'lost')
    assert.equal(Command.simulate(without(examples[name], o => o.kind === 'move' && o.wave === 5)).outcome, 'lost',
      'staying put lets the Mothership through')
  }
})

test('local rally and the army-wide order each win only for the tactic built on them', () => {
  assert.equal(Command.simulate(swap(examples.local, ['signals', 'order'])).outcome, 'lost')
  assert.equal(Command.simulate(swap(examples.global, ['marksman', 'point'])).outcome, 'lost')
  const hunter = Command.simulate(examples.hunter)
  const hunterRally = Command.simulate(swap(examples.hunter, ['marksman', 'point']))
  assert.equal(hunterRally.outcome, 'won')
  assert.ok(hunterRally.shields < hunter.shields)
})

test('direct firepower and command support each win only for the tactic built on them', () => {
  assert.equal(Command.simulate(swap(examples.local, ['marksman', 'point'])).outcome, 'lost')
  assert.equal(Command.simulate(swap(examples.global, ['signals', 'order'])).outcome, 'lost')
})

test('the skill choices change the soldier and towers as their cards say', () => {
  const plain = Command.outfit(4, [])
  const marksman = Command.outfit(4, ['marksman'])
  const signals = Command.outfit(4, ['signals'])
  assert.equal(marksman.damage, plain.damage * 1.5)
  assert.equal((plain.interval / marksman.interval).toFixed(2), '1.33')
  assert.ok(marksman.pierces && !plain.pierces)
  assert.equal(signals.ring, plain.ring + 30)
  assert.equal(signals.local, plain.local + 0.5)
  assert.equal(Command.outfit(4, ['signals', 'point']).local, signals.local + 1)
  const order = Command.outfit(4, ['signals', 'order'])
  assert.equal(order.local, signals.local)
  assert.equal(order.global, 1.5)
  assert.ok(order.battalion)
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
  assert.deepEqual(near.rallied, [2])
  assert.deepEqual(far.rallied, [])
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

test('the barrage is earned, needs ships in the ring and decides the mission', () => {
  const run = Command.create({})
  until(run, r => r.phase === 'battle')
  assert.equal(Command.order(run, 'barrage'), false, 'a Private has no barrage')
  for (const name of ['local', 'global', 'hunter']) {
    const plan = examples[name]
    assert.equal(Command.simulate(without(plan, o => o.kind === 'barrage')).outcome, 'lost')
    assert.equal(Command.simulate(without(plan, o => o.kind === 'barrage' && o.wave === 5)).outcome, 'lost',
      name + ' needs the air strike on the Mothership')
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
  assert.equal(charged, true)
  assert.ok(broke)
  assert.equal(run.phase, 'won')
})

test('live orders and choices encode to a link that replays the same outcome', () => {
  for (const name of ['local', 'global']) {
    const live = playLive(examples[name])
    assert.deepEqual(live.plan, examples[name])
    const hash = Command.encode(live.plan)
    assert.ok(hash.startsWith('#'))
    assert.deepEqual(Command.simulate(Command.decode(hash)), Command.result(live))
  }
})

test('encode and decode round trip every example', () => {
  for (const plan of Object.values(examples)) {
    const hash = Command.encode(plan)
    assert.deepEqual(Command.decode(hash), plan)
    assert.equal(Command.encode(Command.decode(hash)), hash)
    assert.deepEqual(Command.decode(hash.slice(1)), plan)
  }
})

test('two player orders before the same frame are both kept', () => {
  const run = Command.create({})
  Command.step(run)
  assert.ok(Command.order(run, 'move', 300, 340))
  assert.ok(Command.order(run, 'send'))
  assert.deepEqual(run.plan.orders.map(o => o.kind), ['move', 'send'])
  const events = Command.step(run)
  assert.ok(events.some(e => e.kind === 'wave'))
  assert.deepEqual(run.hero.target, [300, 340])
  assert.equal(Command.order(run, 'send'), false, 'a wave cannot be sent twice')
})

test('a full recording rejects unrecorded moves and leaves room to take over earlier in its replay', () => {
  const live = Command.create()
  for (let i = 0; i < Command.limits.orders; i++) {
    assert.ok(Command.order(live, 'move', i, 225))
    Command.step(live)
  }
  assert.equal(Command.canRecord(live), false)
  assert.equal(Command.order(live, 'move', 900, 576), false)
  assert.equal(live.plan.orders.at(-1).x, Command.limits.orders - 1)
  const replay = Command.create(Command.decode(Command.encode(live.plan)))
  Command.step(replay)
  assert.equal(Command.canRecord(replay), true)
  assert.ok(Command.order(replay, 'move', 200, 50))
  assert.equal(replay.plan.orders.length, 2)
})

test('taking command of a replay keeps its past and drops its future', () => {
  const replay = Command.create(examples.local)
  until(replay, r => r.wave === 2 && r.phase === 'battle')
  const kept = replay.next
  assert.ok(Command.order(replay, 'move', 500, 300))
  assert.ok(Command.order(replay, 'move', 520, 320))
  assert.equal(replay.plan.orders.length, kept + 2)
  assert.deepEqual(replay.plan.orders.slice(0, kept), examples.local.orders.slice(0, kept))
  assert.deepEqual(replay.plan.skills, ['signals'])
  finish(replay)
  assert.deepEqual(Command.simulate(Command.decode(Command.encode(replay.plan))), Command.result(replay))
})

test('retry returns to the deployment before the wave with the rank, shields and choices held then', () => {
  const run = Command.create(examples.local)
  until(run, r => r.wave === 2)
  const checkpoint = { rank: run.rank, merit: run.merit, shields: run.game.lives, hero: { ...run.hero }, skills: Command.chosen(run) }
  until(run, r => r.rank >= 4 && r.wave === 2)
  assert.deepEqual(Command.chosen(run), ['signals', 'point'])
  const again = Command.retry(run)
  assert.equal(again.wave, 2)
  assert.equal(again.at, 0)
  assert.equal(again.phase, 'deploy')
  assert.deepEqual({ rank: again.rank, merit: again.merit, shields: again.game.lives, hero: again.hero, skills: Command.chosen(again) }, checkpoint)
  assert.deepEqual(again.plan.skills, ['signals'])
  assert.ok(again.plan.orders.every(o => o.wave < 2))
  assert.ok(Command.order(again, 'move', 386, 261))
  until(again, r => Command.pending(r) !== null)
  assert.equal(Command.pending(again), 1)
  assert.ok(Command.choose(again, 'order'))
  assert.deepEqual(Command.chosen(again), ['signals', 'order'])
})

test('retry after a lost wave restores the shields held before it', () => {
  const run = Command.create(examples.idle)
  finish(run)
  assert.equal(run.phase, 'lost')
  const again = Command.retry(run)
  assert.equal(again.wave, run.wave)
  assert.equal(again.phase, 'deploy')
  assert.equal(again.game.lives, run.history.at(-1).shields)
  assert.ok(again.game.lives > 0)
})

test('broken or tampered links decode to nothing', () => {
  const good = Command.encode(examples.local)
  const bad = [
    '', '#', 'nonsense', '#v=2&skills=&orders=', '#skills=&orders=', '#v=1&skills=',
    '#v=1&orders=', good + '&orders=', good + '&skills=marksman', good + '&v=2',
    '#v=1&skills=laser&orders=', '#v=1&skills=point.signals&orders=', '#v=1&skills=signals.point.order&orders=',
    '#v=1&skills=&orders=6.0.s', '#v=1&skills=&orders=1.0.m.300', '#v=1&skills=&orders=1.0.m.300.340.9',
    '#v=1&skills=&orders=1.0.m.901.340', '#v=1&skills=&orders=1.-1.s', '#v=1&skills=&orders=1.2.5.s',
    '#v=1&skills=&orders=1.0.x', '#v=1&skills=&orders=1.0.b.5.5', '#v=1&skills=&orders=1.99999.s',
    '#v=1&skills=&orders=' + Array(Command.limits.orders + 1).fill('1.0.s').join('~'),
    good + '~', good.replace('signals', 'Signals'), '#' + 'x'.repeat(Command.limits.hash + 1)
  ]
  for (const hash of bad) assert.equal(Command.decode(hash), null, hash.slice(0, 60))
  assert.equal(Command.decode(null), null)
  assert.throws(() => Command.simulate({ skills: ['order'] }))
  assert.throws(() => Command.encode({ orders: [{ wave: 1, at: 0, kind: 'move', x: 1.5, y: 2 }] }))
})
