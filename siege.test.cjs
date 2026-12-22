const test = require('node:test')
const assert = require('node:assert/strict')
const Siege = require('./siege.js')
const Forces = require('./forces.js')
const Command = require('./command.js')
const RULES = require('./rules.js')

const { units, flyover } = Forces
const modes = Object.keys(Forces.modes)
const { pads } = Siege.engine('standard').sector(Siege.create().game)
const everywhere = pads.map((_, pad) => pad)
const branch = units.infantry.next[0]
const leaf = units[branch].next[0]
const inReach = run => everywhere.filter(pad => Siege.canReachUfo(run, pad))
const far = { kind: 'move', x: 880, y: 550 }
const build = pad => ({ kind: 'build', pad })
const train = (pad, id) => ({ kind: 'upgrade', pad, id })
const shots = (events, pad) => events.filter(e => e.kind === 'shot' && e.pad === pad && !e.from)

function accept(run, ...actions) {
  for (const action of actions) assert.equal(Siege.order(run, action), true, JSON.stringify(action))
}

function refuse(run, ...actions) {
  for (const action of actions) {
    const before = structuredClone(run)
    assert.equal(Siege.order(run, action), false, JSON.stringify(action))
    assert.deepEqual(run, before)
  }
}

function until(run, done) {
  const events = []
  while (run.game.phase === 'running' && !done(run)) events.push(...Siege.step(run))
  assert.ok(done(run), 'the wave ended before the moment the test needs')
  return events
}

const play = run => until(run, r => r.game.phase !== 'running')

// Ready to launch the given wave, with enough credits and shields that tuning cannot spoil the setup.
function before(wave, mode = 'standard') {
  const run = Siege.create(mode)
  Object.assign(run.game, { wave: wave - 1, gold: 1e5, lives: 1e5 })
  return run
}

function promote(run, rank) {
  Object.assign(run, { rank, merit: Command.ranks[rank].merit })
}

test('a new run starts with a Private posted where the first squads rally', () => {
  for (const mode of modes) {
    const run = before(1, mode)
    assert.equal(run.rank, 0)
    assert.deepEqual(Siege.choices(run), [])
    assert.deepEqual(Siege.rallied(run), [])
    accept(run, ...everywhere.map(build))
    assert.ok(Siege.rallied(run).length >= 2)
    assert.ok(Siege.rallied(run).length < pads.length)
  }
  for (const mode of ['easy', '', null, 'toString']) {
    assert.throws(() => Siege.create(mode))
    assert.throws(() => Siege.engine(mode))
  }
})

test('playing one run never changes another', () => {
  const untouched = Siege.create()
  const run = before(flyover.wave)
  promote(run, 2)
  const offered = [...Siege.choices(run)]
  Siege.choices(run).push('extra')
  assert.deepEqual(Siege.choices(run), offered)
  accept(run, build(0), { kind: 'skill', id: offered[0] }, { kind: 'start' }, { kind: 'intercept' }, far)
  for (let i = 0; i < 600; i++) Siege.step(run)
  assert.deepEqual(Siege.create(), untouched)
})

test('squads train one paid step at a time and capstones wait for wave five', () => {
  for (const mode of modes) {
    const run = before(1, mode)
    const { game } = run
    const paid = [game.gold]
    accept(run, build(2))
    refuse(run, build(2), train(2, leaf), train(2, 'infantry'), train(2, [branch]), train(3, branch))
    accept(run, train(2, branch))
    refuse(run, train(2, leaf), train(2, units.infantry.next[1]))
    paid.push(game.gold)
    assert.equal(paid[0] - paid[1], units.infantry.cost + units[branch].cost)

    game.wave = 4
    accept(run, { kind: 'start' })
    refuse(run, train(2, leaf))
    game.queue.length = 0
    play(run)
    game.gold = units[leaf].cost - 1
    refuse(run, train(2, leaf))
    game.gold++
    accept(run, train(2, leaf))
    assert.equal(game.gold, 0)
    const { unit, level, type } = game.towers[2]
    assert.deepEqual({ unit, level, type }, { unit: leaf, level: units[leaf].level, type: units[leaf].type })

    accept(run, { kind: 'sell', pad: 2 })
    assert.equal(game.towers[2], null)
    assert.ok(game.gold > 0 && game.gold < units.infantry.cost + units[branch].cost + units[leaf].cost)
    game.gold = units.infantry.cost - 1
    refuse(run, build(2), { kind: 'sell', pad: 2 })
  }
})

test('orders that make no sense change nothing', () => {
  const ready = before(1)
  accept(ready, build(2))
  const running = structuredClone(ready)
  accept(running, { kind: 'start' })
  for (const run of [ready, running]) {
    refuse(run, undefined, null, 7, 'build', {}, { kind: 'toString' }, { kind: '__proto__' },
      build(), build(-1), build(pads.length), build('3'), build(1.5), train(2, '__proto__'), train(2), train('2', branch),
      { kind: 'sell', pad: 3 }, { kind: 'aim', pad: 2, id: 'strongest' }, { kind: 'aim', pad: 3, id: 'last' },
      { kind: 'move' }, { kind: 'move', x: -1, y: 5 }, { kind: 'move', x: 901, y: 5 }, { kind: 'move', x: 5, y: 577 },
      { kind: 'move', x: NaN, y: 5 }, { kind: 'move', x: '5', y: 5 }, { kind: 'move', x: null, y: 5 },
      { kind: 'skill', id: 'signals' }, { kind: 'tech', id: 'split' }, { kind: 'barrage' }, { kind: 'intercept' })
  }
  refuse(ready, { kind: 'pause' })
  refuse(running, { kind: 'start' })
})

test('the hero redeploys at once between waves and walks during one', () => {
  const run = before(1)
  accept(run, { kind: 'move', x: 300, y: 200 })
  assert.deepEqual(run.hero, { x: 300, y: 200, target: null, cooldown: 0 })
  accept(run, { kind: 'start' }, { kind: 'move', x: 400, y: 200 })
  assert.equal(run.hero.x, 300)
  Siege.step(run)
  assert.ok(run.hero.x > 300 && run.hero.x <= 300 + Siege.kit(run).speed / 60 + 1e-9)
  until(run, r => !r.hero.target)
  assert.deepEqual([run.hero.x, run.hero.y], [400, 200])

  accept(run, { kind: 'move', x: 20, y: 200 })
  Siege.step(run)
  run.game.queue.length = run.game.enemies.length = 0
  play(run)
  assert.equal(run.hero.target, null, 'the last order ends with the wave')
})

test('training mid-wave keeps the reload already running and the target priority', () => {
  const run = before(1)
  accept(run, build(2), { kind: 'aim', pad: 2, id: 'last' }, { kind: 'start' })
  until(run, r => r.game.towers[2].cooldown > 0.1)
  const { cooldown } = run.game.towers[2]
  accept(run, train(2, branch))
  assert.equal(run.game.towers[2].cooldown, cooldown)
  assert.equal(run.game.towers[2].target, 'last')
  assert.deepEqual(shots(Siege.step(run), 2), [])
  accept(run, { kind: 'aim', pad: 2, id: 'first' })
  assert.equal(run.game.towers[2].target, undefined)
})

test('a pause freezes the battle, takes every order and fires the barrage on resume', () => {
  const run = before(5)
  promote(run, 2)
  accept(run, ...[0, 2, 5].map(build), { kind: 'start' })
  run.game.charge = Siege.kit(run).strike.charge
  until(run, Siege.canBarrage)
  accept(run, { kind: 'pause' })
  const frozen = structuredClone(run)
  for (let i = 0; i < 120; i++) assert.deepEqual(Siege.step(run), [])
  assert.deepEqual(run, frozen)

  accept(run, build(1), train(1, branch), { kind: 'sell', pad: 5 }, { kind: 'aim', pad: 0, id: 'weakest' },
    { kind: 'skill', id: Siege.choices(run)[0] }, { kind: 'barrage' }, { kind: 'move', x: 600, y: 300 })
  assert.equal(run.queued, true)
  assert.equal(Siege.canBarrage(run), false)
  refuse(run, { kind: 'barrage' })
  assert.deepEqual([run.hero.x, run.hero.y], [frozen.hero.x, frozen.hero.y])
  assert.deepEqual(run.hero.target, [600, 300])
  assert.deepEqual([run.game.charge, run.game.enemies, run.merit], [frozen.game.charge, frozen.game.enemies, frozen.merit])

  accept(run, { kind: 'pause' })
  const [blast] = Siege.step(run)
  assert.equal(blast.kind, 'barrage')
  assert.deepEqual([blast.x, blast.y], [frozen.hero.x, frozen.hero.y])
  assert.equal(run.queued, false)
  assert.ok(run.game.charge < frozen.game.charge)
  assert.notEqual(run.hero.x, frozen.hero.x)
  refuse(run, { kind: 'barrage' })
})

test('squads near the hero fire faster and only their kills earn merit', () => {
  function watch(x, y) {
    const run = before(1)
    accept(run, build(2), { kind: 'move', x, y }, { kind: 'start' })
    run.hero.cooldown = Infinity
    const fired = []
    while (run.game.phase === 'running') {
      const { frame } = run
      if (shots(Siege.step(run), 2).length) fired.push(frame)
    }
    assert.ok(run.game.pops > 0)
    return { gap: Math.min(...fired.slice(1).map((frame, i) => frame - fired[i])), merit: run.merit }
  }
  const [x, y] = pads[2]
  const near = watch(x, y), away = watch(far.x, far.y)
  assert.ok(near.gap < away.gap)
  assert.ok(near.merit > 0)
  assert.equal(away.merit, 0)
})

test('a promotion updates barrage reach before anyone checks for targets', () => {
  const run = Siege.create()
  accept(run, build(2), train(2, 'demolition'), { kind: 'start' })
  until(run, r => r.rank === 1)
  assert.equal(run.game.weapon.radius, Siege.kit(run).strike.radius)
  until(run, r => Siege.engine(r.mode).strikeCount(r.game, r.hero) > 0)
  Object.freeze(run.game.weapon)
  Object.freeze(run.game)
  assert.equal(Siege.canBarrage(run), true)
})

test('merit promotes the hero, who picks one doctrine and then one rally order', () => {
  const run = before(3)
  accept(run, ...everywhere.map(build), { kind: 'start' })
  run.merit = Command.ranks.at(-1).merit - 1
  const events = until(run, r => r.merit >= Command.ranks.at(-1).merit)
  assert.deepEqual(events.filter(e => e.kind === 'promote').map(e => e.rank), Command.ranks.slice(1).map((_, i) => i + 1))
  const [doctrines, rallies] = Command.tiers
  assert.deepEqual(Siege.choices(run), doctrines)
  refuse(run, { kind: 'skill', id: rallies[0] })
  accept(run, { kind: 'skill', id: doctrines[1] })
  refuse(run, { kind: 'skill', id: doctrines[0] })
  assert.deepEqual(Siege.choices(run), rallies)
  accept(run, { kind: 'skill', id: rallies[0] })
  assert.deepEqual(Siege.choices(run), [])
  assert.deepEqual(Siege.kit(run), Command.outfit(run.rank, [doctrines[1], rallies[0]]))
})

test('the hero earns campaign bounties with the rifle and the barrage', () => {
  const { enemies } = Forces.rules('standard')
  const type = Object.keys(enemies).find(id => enemies[id].gold !== RULES.enemies[id].gold && !enemies[id].hatch)
  for (const barrage of [false, true]) {
    const run = before(1)
    promote(run, 1)
    accept(run, { kind: 'start' })
    until(run, r => r.game.enemies[0]?.distanceAlongPath > 100)
    const { game, hero } = run
    const [ship] = game.enemies
    game.enemies = [Object.assign(ship, { type, hp: 1 })]
    Object.assign(hero, { x: ship.x, y: ship.y, cooldown: barrage ? 60 : 0 })
    if (barrage) {
      game.charge = Siege.kit(run).strike.charge
      accept(run, { kind: 'barrage' })
    }
    const { gold } = game
    assert.ok(Siege.step(run).some(e => e.kind === 'pop' && e.merit))
    assert.equal(game.gold - gold, enemies[type].gold)
  }
})

test('a barrage at the hero breaks a boss barrier that rifles have to chew through', () => {
  const run = before(6)
  accept(run, ...everywhere.flatMap(pad => [build(pad), train(pad, 'marksman')]))
  run.game.wave = 4
  accept(run, far, { kind: 'start' })
  const shielded = r => r.game.enemies.find(e => e.barrier > 0)
  until(run, shielded)
  const { x, y } = shielded(run)
  Object.assign(run.hero, { x, y })
  assert.equal(run.rank, 0)
  refuse(run, { kind: 'barrage' })
  promote(run, 1)
  accept(run, { kind: 'barrage' })
  const kinds = Siege.step(run).map(e => e.kind)
  assert.ok(kinds.includes('barrage') && kinds.includes('break'))
})

test('only one wave brings the saucer and ignoring it costs nothing', () => {
  for (const wave of Forces.waves.keys()) {
    const run = before(wave + 1)
    accept(run, { kind: 'start' })
    assert.equal(run.ufo?.status, wave + 1 === flyover.wave ? 'incoming' : undefined)
  }
  const run = before(flyover.wave), alone = before(flyover.wave)
  for (const r of [run, alone]) accept(r, ...everywhere.map(build), { kind: 'start' })
  alone.ufo = null
  const events = play(run)
  assert.deepEqual(events.filter(e => e.kind !== 'escape'), play(alone))
  assert.equal(events.filter(e => e.kind === 'escape').length, 1)
  assert.equal(run.ufo.status, 'escaped')
  assert.equal(run.salvage, false)
  assert.deepEqual(run.game, alone.game)
  refuse(run, { kind: 'intercept' })
  accept(run, { kind: 'start' })
  assert.equal(run.ufo, null)
})

test('a wave that ends early lets the saucer go', () => {
  const run = before(flyover.wave)
  accept(run, { kind: 'start' }, { kind: 'intercept' })
  run.game.queue.length = 0
  const kinds = Siege.step(run).map(e => e.kind)
  assert.deepEqual(kinds, ['escape', 'cleared'])
  assert.equal(run.game.phase, 'ready')
  assert.equal(run.intercept, false)
  assert.equal(run.ufo.status, 'escaped')
})

test('an intercept turns the squads in reach from the lane and back, one shot per reload', () => {
  const run = before(flyover.wave)
  accept(run, far, ...everywhere.flatMap(pad => [build(pad), { kind: 'aim', pad, id: 'last' }]), { kind: 'start' }, { kind: 'intercept' })
  run.ufo.hp = run.ufo.maxHp = 1e5
  const atSaucer = e => e.kind === 'shot' && e.x === run.ufo.x && e.y === run.ufo.y
  until(run, r => inReach(r).length > 1)

  const fired = everywhere.map(() => 0)
  const frames = 180
  for (let i = 0; i < frames; i++) {
    const { hp } = run.ufo
    const events = Siege.step(run)
    const squad = inReach(run)
    assert.ok(squad.length < pads.length, 'some squads always stay on the lane')
    const hits = events.filter(atSaucer)
    assert.deepEqual(events.filter(e => e.kind === 'shot' && squad.includes(e.pad)), hits)
    assert.equal(hp - run.ufo.hp, hits.length * units.infantry.damage)
    for (const { pad } of hits) fired[pad]++
  }
  assert.ok(Math.max(...fired) > 1)
  assert.ok(Math.max(...fired) <= frames / 60 / units.infantry.interval + 1)

  accept(run, { kind: 'intercept' })
  assert.ok(inReach(run).length > 0)
  const { hp } = run.ufo
  const back = []
  for (let i = 0; i < 180; i++) back.push(...Siege.step(run))
  assert.equal(run.ufo.hp, hp)
  assert.ok(back.some(e => e.kind === 'shot'))
  assert.ok(run.game.towers.every(tower => tower.target === 'last'))
})

test('a long-range career reaches the saucer from pads where rifles cannot', () => {
  const [short, long] = ['infantry', 'marksman'].map(id => {
    const run = before(flyover.wave)
    accept(run, ...everywhere.map(build), ...(id === 'infantry' ? [] : everywhere.map(pad => train(pad, id))), { kind: 'start' })
    const reached = new Set()
    while (run.game.phase === 'running') {
      Siege.step(run)
      for (const pad of inReach(run)) reached.add(pad)
    }
    return reached
  })
  assert.ok(long.size > short.size)
  assert.ok([...short].every(pad => long.has(pad)))
})

test('downing the saucer pays for one technology, claimed once', () => {
  const run = before(flyover.wave)
  accept(run, ...everywhere.map(build), { kind: 'start' }, { kind: 'intercept' })
  run.ufo.hp = 1
  const events = until(run, r => r.salvage)
  events.push(...play(run))
  assert.equal(events.filter(e => e.kind === 'down').length, 1)
  assert.equal(events.filter(e => e.kind === 'escape').length, 0)
  assert.equal(run.ufo.status, 'down')
  assert.equal(run.intercept, false)
  assert.equal(run.game.phase, 'ready')

  const [first, second] = Object.keys(Forces.salvage)
  accept(run, { kind: 'start' })
  assert.equal(run.salvage, true, 'an unclaimed prize waits')
  refuse(run, { kind: 'tech' }, { kind: 'tech', id: 'repair' }, { kind: 'tech', id: [first] }, { kind: 'tech', id: 'toString' })
  accept(run, { kind: 'tech', id: first })
  assert.deepEqual(run.game.tech, [first])
  refuse(run, { kind: 'tech', id: first }, { kind: 'tech', id: second })
})

test('technology claimed in battle reaches squads already firing', () => {
  const run = before(8)
  const engine = Siege.engine(run.mode)
  accept(run, build(2), { kind: 'start' })
  until(run, r => r.game.towers[2].cooldown > 0)
  const [ship] = run.game.enemies
  const { range } = engine.stats(run.game.towers[2], run.game)
  run.game.enemies = [Object.assign(ship, { x: pads[2][0] + range + 1, y: pads[2][1] })]
  assert.deepEqual(engine.aimedAt(run.game, 2), [])
  run.salvage = true
  accept(run, { kind: 'pause' }, { kind: 'tech', id: 'scope' })
  assert.deepEqual(engine.aimedAt(run.game, 2), [ship])
})

test('losing the base ends the run', () => {
  const run = before(1)
  accept(run, { kind: 'start' }, far)
  run.game.lives = 1
  const events = play(run)
  assert.equal(run.game.phase, 'lost')
  assert.deepEqual(events.slice(-1), [{ kind: 'lost', wave: 1 }])
  assert.deepEqual(Siege.step(run), [])
  refuse(run, build(2), far, { kind: 'start' }, { kind: 'pause' })
})

// The parts of a run a save has to keep between waves.
function rebuild({ mode, game, hero, rank, merit, skills, salvage }) {
  const run = Siege.create(mode)
  const { wave, gold, lives, pops, charge, strikes, totalDamage, waveDamage, bestShot, waveBest, tech, towers } = game
  Object.assign(run.game, { wave, gold, lives, pops, charge, strikes, totalDamage, waveDamage, bestShot, waveBest, tech: [...tech],
    towers: towers.map(t => t && { unit: t.unit, type: t.type, level: t.level, cooldown: 0, ...(t.target && { target: t.target }) }) })
  Object.assign(run.hero, { x: hero.x, y: hero.y })
  return Object.assign(run, { rank, merit, skills: [...skills], salvage })
}

test('ten waves lead to a win, and every stop between them resumes exactly', () => {
  for (const mode of modes) {
    let run = Siege.create(mode)
    run.game.gold = 1e5
    accept(run, ...everywhere.flatMap(pad => [build(pad), train(pad, units.infantry.next[pad % 5])]))
    const events = []
    while (run.game.phase === 'ready') {
      if (run.game.wave === 5) {
        accept(run, ...everywhere.map(pad => train(pad, units[run.game.towers[pad].unit].next[pad % 2])))
      }
      if (Siege.choices(run).length) accept(run, { kind: 'skill', id: Siege.choices(run)[0] })
      const resumed = rebuild(run)
      const [a, b] = [run, resumed].map(r => {
        accept(r, { kind: 'start' })
        assert.equal(r.frame, 0)
        if (r.ufo) accept(r, { kind: 'intercept' })
        return play(r)
      })
      assert.deepEqual(a, b)
      assert.deepEqual(resumed, run)
      events.push(...a)
      run = resumed
    }
    assert.equal(run.game.phase, 'won', mode)
    assert.deepEqual(events.filter(e => e.kind === 'cleared').map(e => e.wave), Forces.waves.map((_, i) => i + 1))
    assert.equal(events.filter(e => e.kind === 'won').length, 1)
    assert.deepEqual(Siege.step(run), [])
    assert.deepEqual(Siege.choices(run), [])
    refuse(run, build(0), { kind: 'sell', pad: 0 }, { kind: 'start' }, far)
  }
})
