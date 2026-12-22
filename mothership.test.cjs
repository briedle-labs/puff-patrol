const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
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

test('ignoring the bonus mothership has zero penalty or change versus ordinary Vega wave 8', () => {
  assert.notEqual(Mothership.config.wave, 12)
  assert.equal(Mothership.config.wave, 8)
  const plans = Mothership.examples()
  const ignore = Mothership.simulate(plans.ignore)
  const vanilla = runVanillaWave()

  assert.equal(ignore.won, true)
  assert.equal(ignore.perfect, true)
  assert.equal(ignore.shields, RULES.lives)
  assert.equal(ignore.shields, vanilla.game.lives)
  assert.equal(ignore.lost, vanilla.game.waveDamage)
  assert.equal(ignore.kills, vanilla.game.pops)
  assert.equal(ignore.frames, vanilla.frames)
  assert.equal(ignore.escaped, true)
  assert.equal(ignore.killed, false)
  assert.equal(ignore.tech, null)
  assert.equal(ignore.divertedShots, 0)
  assert.equal(ignore.focusSeconds, 0)
})

test('examples returns plain replay plans that produce win-ignore, win-salvage and costly-greedy with the same starting defense', () => {
  const first = Mothership.examples()
  const second = Mothership.examples()
  assert.deepEqual(Object.keys(first).sort(), ['greedy', 'ignore', 'intercept'])

  for (const plan of Object.values(first)) {
    assert.equal(plan.v, Mothership.version)
    assert.ok(Array.isArray(plan.orders))
    assert.equal('shields' in plan, false)
  }

  first.intercept.orders.push({ frame: 999, target: 'lane' })
  assert.notDeepEqual(first.intercept, second.intercept)

  const ignore = Mothership.simulate(second.ignore)
  const intercept = Mothership.simulate(second.intercept)
  const greedy = Mothership.simulate(second.greedy)

  assert.equal(ignore.won, true)
  assert.equal(ignore.shields, 20)
  assert.equal(ignore.killed, false)

  assert.equal(intercept.won, true)
  assert.equal(intercept.perfect, true)
  assert.equal(intercept.shields, 20)
  assert.equal(intercept.killed, true)
  assert.equal(intercept.tech, 'split')
  assert.ok(intercept.afterKillSeconds >= 10, `expected >=10s post-kill play, got ${intercept.afterKillSeconds}s`)
  assert.ok(intercept.divertedShots > 0)

  assert.equal(greedy.killed, true)
  assert.ok(greedy.shields < ignore.shields, `expected greedy (${greedy.shields}) < ignore (${ignore.shields})`)
  assert.ok(greedy.shields < intercept.shields, `expected greedy (${greedy.shields}) < intercept (${intercept.shields})`)
  assert.ok(greedy.lost >= 6, `expected real shield loss on greedy chase, lost ${greedy.lost}`)
  assert.notEqual(greedy.firstLeak, null)
})

test('each mutually exclusive captured tech upgrade has immediate, distinct and demonstrable combat effects', () => {
  const base = Mothership.examples().intercept
  const noTech = Mothership.simulate({ ...base, tech: null })
  const split = Mothership.simulate({ ...base, tech: 'split' })
  const winter = Mothership.simulate({ ...base, tech: 'winter' })
  const scope = Mothership.simulate({ ...base, tech: 'scope' })

  assert.equal(noTech.killed, true)
  assert.equal(noTech.tech, null)
  assert.ok(noTech.shields < RULES.lives, `expected diversion without tech to leak, got ${noTech.shields}`)

  for (const upgraded of [split, winter, scope]) {
    assert.equal(upgraded.won, true)
    assert.equal(upgraded.shields, RULES.lives)
    assert.ok(upgraded.shields > noTech.shields)
    assert.ok(upgraded.afterKillSeconds >= 10)
  }

  assert.ok(split.techEffects.multiPulse > 0)
  assert.ok(split.techEffects.chainJumps > noTech.techEffects.chainJumps)
  assert.ok(split.frames < Mothership.simulate(Mothership.examples().ignore).frames)

  assert.ok(winter.techEffects.frostBlasts > 0)
  assert.ok(winter.techEffects.chilledTicks > noTech.techEffects.chilledTicks * 4)

  assert.equal(noTech.techEffects.longRangeShots, 0)
  assert.ok(scope.techEffects.longRangeShots >= 15)
})

test('interactive live play pauses for one mutually exclusive tech choice and replays identically through encode and decode', () => {
  const plan = Mothership.examples().intercept
  for (const chosenTech of Mothership.techIds) {
    const session = Mothership.create(Mothership.emptyPlan(), { interactive: true })
    assert.equal(Mothership.status(session), 'ready')
    assert.equal(Mothership.order(session, 'mothership'), false)
    assert.ok(Mothership.start(session))
    assert.equal(Mothership.status(session), 'running')

    let picked = false
    while (!session.done) {
      for (const item of plan.orders) {
        if (item.frame === session.frame) assert.ok(Mothership.order(session, item.target))
      }
      if (session.frame === 210) {
        assert.equal(Mothership.order(session, 'mothership'), false)
      }
      Mothership.step(session)
      if (Mothership.status(session) === 'choosing') {
        assert.equal(picked, false)
        assert.deepEqual(Mothership.step(session), [])
        const granted = Mothership.chooseTech(session, chosenTech)
        assert.equal(granted.length, 1)
        assert.equal(granted[0].kind, 'tech')
        assert.equal(granted[0].tech, chosenTech)
        assert.deepEqual(Mothership.chooseTech(session, 'scope'), [])
        assert.equal(session.tech, chosenTech)
        picked = true
      }
    }

    assert.equal(picked, true)
    assert.equal(Mothership.status(session), 'won')
    const liveResult = Mothership.result(session)
    const hash = Mothership.encode(session.plan)
    const decoded = Mothership.decode(hash)
    const replayed = Mothership.simulate(decoded)

    assert.deepEqual(decoded, { ...plan, tech: chosenTech })
    assert.deepEqual(replayed, liveResult)
  }
})

test('same-frame live toggles collapse cleanly without inflating the recorded plan', () => {
  const session = Mothership.create(Mothership.emptyPlan(), { interactive: true })
  Mothership.start(session)
  for (let i = 0; i < 210; i++) Mothership.step(session)
  assert.ok(Mothership.order(session, 'mothership'))
  assert.ok(Mothership.order(session, 'lane'))
  assert.deepEqual(session.plan.orders, [])
  assert.ok(Mothership.order(session, 'mothership'))
  assert.deepEqual(session.plan.orders, [{ frame: 210, target: 'mothership' }])
})

test('orders past the 64-switch limit are refused so live play matches replay, while same-frame undo still works at limit', () => {
  const limit = Mothership.config.limits.orders
  const session = Mothership.create(undefined, { interactive: true })
  assert.ok(Mothership.start(session))

  for (let i = 0; i < limit; i++) {
    assert.equal(Mothership.order(session, i % 2 ? 'lane' : 'mothership'), true)
    if (i === limit - 1) {
      assert.equal(session.plan.orders.length, limit)
      assert.equal(Mothership.atOrderLimit(session), false)
      assert.equal(Mothership.order(session, 'mothership'), true)
      assert.equal(session.plan.orders.length, limit - 1)
      assert.equal(Mothership.order(session, 'lane'), true)
      assert.equal(session.plan.orders.length, limit)
    }
    Mothership.step(session)
  }

  assert.equal(Mothership.atOrderLimit(session), true)
  const targetBefore = session.focusTarget
  assert.equal(Mothership.order(session, targetBefore === 'lane' ? 'mothership' : 'lane'), false)
  assert.equal(session.focusTarget, targetBefore)
  assert.equal(session.plan.orders.length, limit)

  while (!session.done) {
    Mothership.step(session)
    if (Mothership.status(session) === 'choosing') Mothership.chooseTech(session, 'split')
  }

  const live = Mothership.result(session)
  const replayed = Mothership.simulate(Mothership.decode(Mothership.encode(session.plan)))
  assert.deepEqual(replayed, live)
})

test('captured tech copy matches real RULES values without pixel jargon', () => {
  const winter = Mothership.techs.find(t => t.id === 'winter')
  assert.ok(winter)
  assert.ok(winter.detail.includes(String(Math.round(RULES.tech.winter.chill * 100)) + '%'))
  assert.ok(winter.detail.includes(String(RULES.tech.winter.duration) + 's'))
  for (const item of Mothership.techs) {
    assert.doesNotMatch(item.detail, /\b\d+px\b/i)
    assert.doesNotMatch(item.detail, /\ban \d/i)
  }
})

test('encode and decode round-trip valid plans and reject malformed fragments or illegal plans', () => {
  const { ignore, intercept, greedy } = Mothership.examples()
  for (const plan of [ignore, intercept, greedy, { ...intercept, tech: null }, { ...intercept, tech: 'winter' }, { ...intercept, tech: 'scope' }]) {
    const fragment = Mothership.encode(plan)
    assert.match(fragment, /^#mothership=v1\.(none|split|winter|scope)\.(-|[0-9ml,]+)$/)
    assert.deepEqual(Mothership.decode(fragment), plan)
    assert.deepEqual(Mothership.decode(fragment.slice(1)), plan)
  }

  const unsorted = { v: 1, tech: 'scope', orders: [{ frame: 540, target: 'mothership' }, { frame: 210, target: 'mothership' }, { frame: 330, target: 'lane' }] }
  assert.deepEqual(Mothership.decode(Mothership.encode(unsorted)), { ...intercept, tech: 'scope' })

  const badHashes = [
    '', '#', '#lab=abc', '#blinks=1', '#mothership=', '#mothership=v2.none.-',
    '#mothership=v0.none.-', '#mothership=v1.laser.-', '#mothership=v1.split.',
    '#mothership=v1.split.210x', '#mothership=v1.split.-10m', '#mothership=v1.split.999999m',
    '#mothership=v1.split.210m,', '#mothership=v1.split.' + Array(65).fill('10m').join(','),
    '#mothership=v1.none.-' + 'a'.repeat(Mothership.config.limits.hash),
    null, undefined, 123, {}
  ]
  for (const junk of badHashes) {
    assert.throws(() => Mothership.decode(junk), Error, `expected decode to throw for ${String(junk).slice(0, 40)}`)
  }

  const badPlans = [
    null, [], 'plan',
    { v: 2, orders: [], tech: null },
    { v: 1, orders: [], tech: 'nova' },
    { v: 1, orders: 'none', tech: null },
    { v: 1, orders: [{ frame: -1, target: 'mothership' }], tech: null },
    { v: 1, orders: [{ frame: 1.5, target: 'mothership' }], tech: null },
    { v: 1, orders: [{ frame: Mothership.config.limits.frames, target: 'mothership' }], tech: null },
    { v: 1, orders: [{ frame: 10, target: 'boss' }], tech: null },
    { v: 1, orders: Array(65).fill({ frame: 10, target: 'lane' }), tech: null }
  ]
  for (const bad of badPlans) {
    assert.throws(() => Mothership.encode(bad), Error)
    assert.throws(() => Mothership.simulate(bad), Error)
  }
})

test('mothership loads as a classic browser script exposing const Mothership with identical API and isolates RULES', () => {
  const rulesSnapshot = JSON.stringify(RULES)
  const context = vm.createContext({})
  for (const file of ['rules.js', 'blitz.js', 'game.js', 'mothership.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context, { filename: file })
  }
  const browserApi = vm.runInContext('Mothership', context)
  assert.deepEqual(Object.keys(browserApi).sort(), Object.keys(Mothership).sort())

  const browserExamples = JSON.parse(JSON.stringify(browserApi.examples()))
  assert.deepEqual(browserExamples, Mothership.examples())
  for (const key of ['ignore', 'intercept', 'greedy']) {
    const hash = browserApi.encode(browserExamples[key])
    assert.equal(hash, Mothership.encode(Mothership.examples()[key]))
    const res = JSON.parse(JSON.stringify(browserApi.simulate(browserApi.decode(hash))))
    assert.deepEqual(res, Mothership.simulate(Mothership.examples()[key]))
  }
  assert.equal(JSON.stringify(RULES), rulesSnapshot)
})
