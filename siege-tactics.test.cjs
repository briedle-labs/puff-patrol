const test = require('node:test')
const assert = require('node:assert/strict')
const Siege = require('./siege.js')

// Whole campaigns played with real orders on the real budget. Read the shopping lists, then the reactions.

const build = pad => ({ kind: 'build', pad })
const train = (pad, id) => ({ kind: 'upgrade', pad, id })

// Buy each squad as soon as the credits arrive.
const formations = {
  // Wide blasts and arcs clear the escorts.
  'Mortar and Tesla': [
    build(2), train(2, 'demolition'), build(1), train(1, 'science'), build(0), train(0, 'gunner'), build(5),
    train(2, 'mortar'), train(1, 'tesla'), train(0, 'minigun'), train(5, 'marksman'), train(5, 'sniper')
  ],
  // Cryo slows the lane for piercing slugs and warheads.
  'Railgun and Cryo': [
    build(2), train(2, 'marksman'), build(1), train(1, 'gunner'), build(0), train(0, 'science'), build(5),
    train(2, 'railgun'), train(1, 'nest'), train(0, 'cryo'), train(5, 'demolition'), train(5, 'rocket')
  ]
}

const enlist = (mode, name) => ({ run: Siege.create(mode), shopping: [...formations[name]], kills: [], spent: 0 })

// `react` is a player who looks up once a second and may give orders. Without it the wave plays hands-off.
function fight(side, react = () => {}) {
  const { run, shopping, kills } = side
  for (const id of ['signals', 'point']) Siege.order(run, { kind: 'skill', id })
  const before = run.game.gold
  while (shopping.length && Siege.order(run, shopping[0])) shopping.shift()
  side.spent += before - run.game.gold
  assert.ok(Siege.order(run, { kind: 'start' }))
  while (run.game.phase === 'running') {
    if (run.frame % 60 === 0) react(run)
    for (const { kind, type } of Siege.step(run)) if (kind === 'pop') kills.push(type)
  }
  return side
}

function play(side, waves, react) {
  while (side.run.game.phase === 'ready' && side.run.game.wave < waves) fight(side, react)
  return side
}

// Save the barrage for a raised barrier and wait until the blast reaches that boss.
function breakBarrier(run) {
  const { game: { enemies }, hero } = run
  const boss = enemies.find(enemy => enemy.barrier > 0)
  if (boss && Math.hypot(boss.x - hero.x, boss.y - hero.y) <= Siege.kit(run).strike?.radius) {
    Siege.order(run, { kind: 'barrage' })
  }
}

function intercept(run, wanted) {
  if (run.intercept !== wanted) Siege.order(run, { kind: 'intercept' })
}

const chase = run => intercept(run, true)
const blinksFirst = run => intercept(run, !run.game.enemies.some(enemy => enemy.type === 'blink'))
const chaseAndBarrage = second => run => {
  chase(run)
  if (run.frame === second * 60) assert.ok(Siege.order(run, { kind: 'barrage' }))
}

for (const name of Object.keys(formations)) {
  test(`${name} beats both bosses hands-off on Standard and with timed barrages on Veteran`, () => {
    const standard = play(enlist('standard', name), 10)
    const handsOff = play(enlist('veteran', name), 10)
    const timed = play(enlist('veteran', name), 10, breakBarrier)
    for (const { run, kills } of [standard, timed]) {
      assert.equal(run.game.phase, 'won')
      assert.deepEqual(kills.filter(type => type === 'boss' || type === 'titan'), ['boss', 'titan'])
      assert.deepEqual(run.game.tech, [], 'the win must not need alien technology')
    }
    assert.ok(handsOff.run.game.lives < standard.run.game.lives, 'Veteran punishes the same plan')
    assert.ok(handsOff.run.game.lives < timed.run.game.lives, 'timing the barrage saves shields')
  })
}

test('two timed air strikes save a 495-credit defense without any alien tech', () => {
  const side = enlist('standard', 'Railgun and Cryo')
  side.shopping = side.shopping.slice(0, 8)
  play(side, 9)
  const { game } = side.run
  assert.equal(side.shopping.length, 0)
  assert.equal(side.spent, 495)
  assert.equal(game.lives, 20)
  assert.deepEqual(game.tech, [])
  assert.equal(game.strikes, 0)
  const idle = fight(structuredClone(side))
  assert.equal(idle.run.game.phase, 'lost')
  fight(side, breakBarrier)
  assert.equal(game.strikes, 2)
  assert.equal(game.phase, 'won')
  assert.equal(game.lives, 20)
})

test('the wave-seven ship trades shields for salvage unless someone watches the Blinks', () => {
  const before = play(enlist('veteran', 'Mortar and Tesla'), 6)
  const { lives } = before.run.game
  const seven = react => fight(structuredClone(before), react)

  const ignored = seven()
  assert.equal(ignored.run.game.lives, lives)
  assert.equal(ignored.run.salvage, false)

  const greedy = seven(chase)
  assert.ok(greedy.run.game.lives < lives, 'squads firing at the ship let a Blink through')
  assert.equal(greedy.run.salvage, true)

  // The barrage has seconds of slack. Breaking off also saves the shields, but three seconds away lets the ship escape.
  for (const react of [blinksFirst, chaseAndBarrage(16), chaseAndBarrage(17), chaseAndBarrage(18)]) {
    const { run } = seven(react)
    assert.equal(run.game.lives, lives)
    assert.equal(run.salvage, true)
  }

  // Hands-off from here, the lost shields buy the technology that stops the Rift Titan.
  assert.ok(Siege.order(greedy.run, { kind: 'tech', id: 'winter' }))
  assert.equal(play(greedy, 10).run.game.phase, 'won')
  assert.equal(play(ignored, 10).run.game.phase, 'lost')
})
