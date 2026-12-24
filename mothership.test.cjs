const test = require('node:test')
const assert = require('node:assert/strict')
const RULES = require('./rules.js')
const Game = require('./game.js')
const Mothership = require('./mothership.js')

function runVanillaWave() {
  const game = Game.newGame(Mothership.config.sector)
  game.wave = Mothership.config.wave - 1
  game.gold = 9999
  for (const { pad, type, level } of Mothership.config.towers) {
    assert.ok(Game.build(game, pad, type))
    for (let l = 1; l < level; l++) assert.ok(Game.upgrade(game, pad))
  }
  assert.ok(Game.start(game))
  let frames = 0
  while (game.phase === 'running' && frames < Mothership.config.limits.frames) {
    Game.tick(game, 1 / Mothership.config.fps)
    frames++
  }
  return { game, frames }
}

test('ignoring the bonus mothership matches ordinary Vega wave 8', () => {
  const ignore = Mothership.simulate(Mothership.examples().ignore)
  const vanilla = runVanillaWave()
  assert.deepEqual([ignore.won, ignore.perfect, ignore.escaped, ignore.killed, ignore.tech, ignore.divertedShots],
    [true, true, true, false, null, 0])
  assert.deepEqual([ignore.shields, ignore.lost, ignore.kills, ignore.frames],
    [vanilla.game.lives, vanilla.game.waveDamage, vanilla.game.pops, vanilla.frames])
})

test('each mutually exclusive captured tech upgrade has distinct combat effects', () => {
  const base = Mothership.examples().intercept
  const noTech = Mothership.simulate({ ...base, tech: null })
  const split = Mothership.simulate({ ...base, tech: 'split' })
  const winter = Mothership.simulate({ ...base, tech: 'winter' })
  const scope = Mothership.simulate({ ...base, tech: 'scope' })

  assert.ok(noTech.killed && noTech.shields < RULES.lives)
  for (const upgraded of [split, winter, scope]) {
    assert.ok(upgraded.won && upgraded.shields === RULES.lives && upgraded.shields > noTech.shields)
  }
  assert.ok(split.techEffects.multiPulse > 0 && split.techEffects.chainJumps > noTech.techEffects.chainJumps)
  assert.ok(winter.techEffects.frostBlasts > 0 && winter.techEffects.chilledTicks > noTech.techEffects.chilledTicks * 4)
  assert.equal(noTech.techEffects.longRangeShots, 0)
  assert.ok(scope.techEffects.longRangeShots >= 15)
})

test('interactive live play pauses for one tech choice and replays identically through encode and decode', () => {
  const plan = Mothership.examples().intercept
  const session = Mothership.create(Mothership.emptyPlan(), { interactive: true })
  assert.equal(Mothership.status(session), 'ready')
  assert.equal(Mothership.order(session, 'mothership'), false)
  assert.ok(Mothership.start(session))

  let picked = false
  while (!session.done) {
    for (const item of plan.orders) {
      if (item.frame === session.frame) assert.ok(Mothership.order(session, item.target))
    }
    if (session.frame === 210) assert.equal(Mothership.order(session, 'mothership'), false)
    Mothership.step(session)
    if (Mothership.status(session) === 'choosing') {
      assert.equal(picked, false)
      assert.deepEqual(Mothership.step(session), [])
      const granted = Mothership.chooseTech(session, 'split')
      assert.deepEqual(granted.map(e => [e.kind, e.tech]), [['tech', 'split']])
      assert.deepEqual(Mothership.chooseTech(session, 'scope'), [])
      picked = true
    }
  }
  assert.ok(picked && Mothership.status(session) === 'won')
  const decoded = Mothership.decode(Mothership.encode(session.plan))
  assert.deepEqual(decoded, plan)
  assert.deepEqual(Mothership.simulate(decoded), Mothership.result(session))
})

test('orders past the 64-switch limit are refused while same-frame toggles collapse cleanly', () => {
  const limit = Mothership.config.limits.orders
  const session = Mothership.create(undefined, { interactive: true })
  assert.ok(Mothership.start(session))
  for (let i = 0; i < limit; i++) {
    assert.equal(Mothership.order(session, i % 2 ? 'lane' : 'mothership'), true)
    if (i === limit - 1) {
      assert.equal(Mothership.atOrderLimit(session), false)
      assert.equal(Mothership.order(session, 'mothership'), true)
      assert.equal(session.plan.orders.length, limit - 1)
      assert.equal(Mothership.order(session, 'lane'), true)
    }
    Mothership.step(session)
  }
  assert.equal(Mothership.atOrderLimit(session), true)
  const targetBefore = session.focusTarget
  assert.equal(Mothership.order(session, targetBefore === 'lane' ? 'mothership' : 'lane'), false)
  assert.equal(session.focusTarget, targetBefore)
  assert.equal(session.plan.orders.length, limit)
})

test('encode and decode round-trip valid plans and reject malformed links or illegal plans', () => {
  const { ignore, intercept } = Mothership.examples()
  for (const plan of [ignore, intercept]) {
    const fragment = Mothership.encode(plan)
    assert.deepEqual(Mothership.decode(fragment), plan)
    assert.deepEqual(Mothership.decode(fragment.slice(1)), plan)
  }
  const unsorted = { v: 1, tech: 'scope', orders: [{ frame: 540, target: 'mothership' }, { frame: 210, target: 'mothership' }, { frame: 330, target: 'lane' }] }
  assert.deepEqual(Mothership.decode(Mothership.encode(unsorted)), { ...intercept, tech: 'scope' })

  for (const junk of ['', '#mothership=v2.none.-', '#mothership=v1.laser.-', '#mothership=v1.split.210x',
    '#mothership=v1.split.999999m', '#mothership=v1.split.' + Array(65).fill('10m').join(','), null]) {
    assert.throws(() => Mothership.decode(junk), Error)
  }
  for (const bad of [null, { v: 2, orders: [], tech: null }, { v: 1, orders: [], tech: 'nova' },
    { v: 1, orders: [{ frame: -1, target: 'mothership' }], tech: null },
    { v: 1, orders: [{ frame: 10, target: 'boss' }], tech: null },
    { v: 1, orders: Array(65).fill({ frame: 10, target: 'lane' }), tech: null }]) {
    assert.throws(() => Mothership.encode(bad), Error)
  }
})
