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

function before(wave, mode = 'standard') {
  const run = Siege.create(mode, 1)
  Object.assign(run.game, { wave: wave - 1, gold: 1e5, lives: 1e5 })
  return run
}

function seedOffering(id) {
  for (let seed = 0; ; seed++) {
    if (Siege.salvageChoices({ seed, salvage: 1, game: { tech: [] } }).includes(id)) return seed
  }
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
  const untouched = Siege.create('standard', 1)
  const run = before(flyover.wave)
  promote(run, 2)
  const offered = [...Siege.choices(run)]
  Siege.choices(run).push('extra')
  assert.deepEqual(Siege.choices(run), offered)
  accept(run, build(0), { kind: 'skill', id: offered[0] }, { kind: 'start' }, { kind: 'intercept' }, far)
  for (let i = 0; i < 600; i++) Siege.step(run)
  assert.deepEqual(Siege.create('standard', 1), untouched)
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
  assert.deepEqual(Siege.kit(run), Siege.outfit(run, [doctrines[1], rallies[0]]))
  assert.notDeepEqual(Siege.kit(run), Command.outfit(run.rank, run.skills), 'the campaign has its own numbers')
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
  assert.equal(run.salvage, 0)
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

  const [first, second] = Siege.salvageChoices(run)
  const hidden = Object.keys(Forces.salvage).find(id => !Siege.salvageChoices(run).includes(id))
  accept(run, { kind: 'start' })
  assert.equal(run.salvage, 1, 'an unclaimed prize waits')
  refuse(run, { kind: 'tech' }, { kind: 'tech', id: hidden }, { kind: 'tech', id: 'nova' }, { kind: 'tech', id: [first] }, { kind: 'tech', id: 'toString' })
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
  run.salvage = 1
  run.seed = seedOffering('scope')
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

function rebuild({ mode, seed, game, hero, rank, merit, skills, salvage, contracts, spent }) {
  const run = Siege.create(mode, seed)
  const { wave, gold, lives, pops, charge, strikes, totalDamage, waveDamage, bestShot, waveBest, tech, towers } = game
  Object.assign(run.game, { wave, gold, lives, pops, charge, strikes, totalDamage, waveDamage, bestShot, waveBest, tech: [...tech],
    towers: towers.map(t => t && { unit: t.unit, type: t.type, level: t.level, cooldown: 0, ...(t.target && { target: t.target }) }) })
  Object.assign(run.hero, { x: hero.x, y: hero.y })
  return Object.assign(run, { rank, merit, skills: [...skills], salvage, contracts, spent })
}

test('ten waves lead to a win, and every stop between them resumes exactly', () => {
  for (const mode of modes) {
    let run = Siege.create(mode, 1)
    run.game.gold = 1e5
    accept(run, ...everywhere.flatMap(pad => [build(pad), train(pad, units.infantry.next[pad % 5])]))
    const events = []
    while (run.game.phase === 'ready') {
      if (run.game.wave === 5) {
        accept(run, ...everywhere.map(pad => train(pad, units[run.game.towers[pad].unit].next[pad % 2])))
      }
      if (Siege.choices(run).length) accept(run, { kind: 'skill', id: Siege.choices(run)[0] })
      if (Siege.contract(run)) accept(run, { kind: 'contract' })
      const resumed = rebuild(run)
      resumed.contract = run.contract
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

const fleet = run => Siege.engine(run.mode).fleet(run.game, run.game.wave)
const at = (run, pad) => { const [x, y] = pads[pad]; Object.assign(run.hero, { x, y, target: null }) }
const pinRules = mode => Forces.rules(mode).pin
const only = (run, type, x, y) => {
  const [ship] = run.game.enemies
  const { hp } = Forces.rules(run.mode).enemies[type]
  run.game.enemies = [Object.assign(ship, { type, hp, maxHp: hp, x, y })]
  run.game.queue.length = 0
  return ship
}

test('the rift is announced before wave five and opens for the ships that use it', () => {
  for (const mode of modes) {
    assert.equal(Siege.rift(before(4, mode)), null)
    const announced = Siege.rift(before(5, mode))
    assert.equal(announced.open, false)
    assert.ok(announced.y < 200 && announced.x > 402, 'on the top stretch')
    for (const wave of [6, 7, 8, 9, 10]) {
      const run = before(wave, mode)
      run.game.lives = 1e5
      accept(run, { kind: 'start' })
      assert.equal(Siege.rift(run).open, true)
      const due = fleet(run).filter(group => group.at).reduce((sum, { count }) => sum + count, 0)
      const arrivals = play(run).filter(e => e.kind === 'rift')
      assert.equal(arrivals.length, due, `${mode} wave ${wave}`)
      for (const { x, y } of arrivals) assert.deepEqual({ x, y }, { x: announced.x, y: announced.y })
      assert.equal(Siege.rift(run).open, false)
    }
  }
})

test('a Blink that arrives through the rift flies the rest of the road', () => {
  const run = before(10)
  accept(run, { kind: 'start' })
  run.game.queue = [{ type: 'blink', gap: 1, at: Forces.rift.at }]
  const events = play(run)
  assert.deepEqual(events.filter(e => ['rift', 'warp', 'leak'].includes(e.kind)).map(e => e.kind), ['rift', 'leak'])
})

function gunship(mode, squads = [2], wave = 5) {
  const run = before(wave, mode)
  accept(run, ...squads.map(build), far, { kind: 'start' })
  until(run, r => r.game.enemies[0]?.distanceAlongPath > 300)
  run.hero.x = 880
  run.hero.cooldown = Infinity
  const [x, y] = pads[2]
  const ship = only(run, 'green', x - 98, y)
  ship.distanceAlongPath = 360
  delete ship.aim
  delete ship.rest
  for (const tower of run.game.towers) if (tower) delete tower.pin
  ship.hp = ship.maxHp = 1e6
  return { run, ship }
}

const watch = (run, kinds, frames) => {
  const seen = []
  for (let i = 0; i < frames; i++) seen.push(...Siege.step(run).filter(e => kinds.includes(e.kind)).map(e => ({ ...e, frame: i })))
  return seen
}

test('a Gunship aims, pins the squad and lets it go in time', () => {
  for (const mode of modes) {
    const { hold, aim } = pinRules(mode)
    const { run, ship } = gunship(mode)
    const events = watch(run, ['aiming', 'pin', 'free', 'shot'], 60)
    const [aiming] = events.filter(e => e.kind === 'aiming')
    assert.equal(aiming.pad, 2)
    assert.equal(ship.aim.pad, 2)
    assert.ok(ship.aim.left < ship.aim.total)
    const [pin] = watch(run, ['pin'], 60)
    assert.ok(Math.abs(60 + pin.frame - aiming.frame - aim * 60) <= 2)
    assert.ok(run.game.towers[2].pin > 0)
    assert.deepEqual(Siege.engine(mode).aimedAt(run.game, 2), [])
    const later = watch(run, ['free', 'shot'], Math.ceil(hold * 60))
    const free = later.find(e => e.kind === 'free')
    assert.equal(free.by, 'time')
    assert.ok(!later.some(e => e.kind === 'shot' && e.frame < free.frame), 'a pinned squad holds its fire')
    assert.equal(run.game.towers[2].pin, undefined)
  }
})

test('the hero shields a squad beside him and frees one that is pinned', () => {
  const guarded = gunship('standard')
  at(guarded.run, 2)
  assert.deepEqual(watch(guarded.run, ['aiming', 'pin'], 120), [])

  const { run } = gunship('standard')
  watch(run, [], 100)
  assert.ok(run.game.towers[2].pin > 0)
  at(run, 2)
  assert.deepEqual(watch(run, ['free'], 1).map(e => e.by), ['hero'])

  const late = gunship('standard')
  watch(late.run, [], 30)
  assert.ok(late.ship.aim)
  at(late.run, 2)
  assert.deepEqual(watch(late.run, ['pin'], 120), [])
  assert.equal(late.ship.aim, undefined)
})

test('destroying the Gunship or selling its target cancels the shot', () => {
  const shot = gunship('standard', [2, 1])
  shot.run.game.queue = [{ type: 'red', gap: 1 }]
  watch(shot.run, [], 30)
  shot.ship.hp = 1
  assert.deepEqual(watch(shot.run, ['pin'], 120), [])
  const sold = gunship('standard')
  watch(sold.run, [], 30)
  accept(sold.run, { kind: 'sell', pad: 2 })
  assert.deepEqual(watch(sold.run, ['pin'], 120), [])
})

test('Gunships pick the dearest squad, never two on one, and hold off before wave five', () => {
  const { run, ship } = gunship('standard', [1, 2, 0])
  accept(run, train(0, branch))
  const twin = { ...ship }
  run.game.enemies.push(twin)
  Siege.step(run)
  assert.equal(ship.aim.pad, 0)
  assert.ok(twin.aim && twin.aim.pad !== 0)
  assert.deepEqual(watch(gunship('standard', [2], 4).run, ['aiming'], 120), [])
})

test('a boss barrier pins one squad on Veteran only', () => {
  for (const mode of modes) {
    const run = before(5, mode)
    accept(run, ...everywhere.flatMap(pad => [build(pad), train(pad, 'marksman')]), far, { kind: 'start' })
    run.game.queue = [{ type: 'boss', gap: 1 }]
    const events = play(run)
    const raised = events.findIndex(e => e.kind === 'barrier')
    assert.ok(raised >= 0)
    assert.equal(events.filter(e => e.kind === 'pin').length, mode === 'veteran' ? 1 : 0)
    assert.ok(run.game.towers.every(tower => !('pin' in tower)), 'no pin outlives its wave')
  }
})

test('the nuke waits for the Captain, spares bosses and pays back only part of the two nearest squads', () => {
  const early = before(5)
  accept(early, build(2), { kind: 'start' })
  until(early, r => r.game.enemies.length > 0)
  assert.equal(Siege.canNuke(early), false)
  refuse(early, { kind: 'nuke' })

  const run = before(10)
  refuse(run, { kind: 'nuke' })
  accept(run, ...[0, 1, 2, 7].map(build), { kind: 'start' })
  until(run, r => r.game.enemies.some(e => e.type === 'titan') && r.game.enemies.length > 2)
  const { game } = run
  const titan = game.enemies.find(e => e.type === 'titan')
  titan.barrier = 300
  const carrier = game.enemies.find(e => e.type !== 'titan')
  carrier.type = 'carrier'
  accept(run, { kind: 'pause' })
  const pads = Siege.doomed(run)
  assert.equal(pads.length, 2)
  assert.ok(!pads.includes(7))
  const { gold, pops } = game, { merit } = run, { hp } = titan, queued = game.queue.length, ordinary = game.enemies.length - 1
  accept(run, { kind: 'nuke' })
  assert.equal(run.nuked, true)
  assert.equal(Siege.canNuke(run), false)
  refuse(run, { kind: 'nuke' })
  assert.equal(game.enemies.length, ordinary + 1, 'the blast waits for the battle to resume')
  accept(run, { kind: 'pause' })
  run.hero.cooldown = Infinity
  const events = Siege.step(run)
  const [blast] = events.filter(e => e.kind === 'nuke')
  assert.deepEqual(blast.pads, pads)
  assert.equal(events.filter(e => e.kind === 'pop' && e.nuke && !e.merit).length, ordinary)
  assert.ok(events.every(e => e.type !== 'drone'))
  const { stats } = Siege.engine('standard')
  const salvaged = pads.length * Math.floor(stats({ unit: 'infantry' }, game).sell * Forces.nuke.refund)
  assert.deepEqual([game.gold, game.pops, run.merit], [gold + salvaged, pops, merit])
  assert.ok(game.enemies.includes(titan))
  assert.equal(titan.barrier, 0)
  assert.ok(Math.abs(hp - titan.maxHp * Forces.nuke.bossDamage - titan.hp) <= 60)
  assert.ok(game.queue.length >= queued - 1)
  assert.deepEqual(pads.map(pad => game.towers[pad]), [null, null])
  accept(run, build(pads[0]))
})

test('the refund and repairs shown before choosing are the ones paid', () => {
  const run = before(6)
  accept(run, ...[0, 1, 2].map(build), { kind: 'start' })
  until(run, r => r.game.enemies.length > 0)
  const promised = Siege.refund(run), { gold } = run.game
  assert.ok(promised > 0)
  run.hero.cooldown = Infinity
  accept(run, { kind: 'nuke' })
  Siege.step(run)
  assert.equal(run.game.gold, gold + promised)

  const hurt = Siege.create('standard', seedOffering('repair'))
  Object.assign(hurt, { salvage: 1 })
  hurt.game.lives = 7
  const shields = Siege.repairs(hurt)
  assert.ok(shields > 0)
  accept(hurt, { kind: 'tech', id: 'repair' })
  assert.equal(hurt.game.lives, 7 + shields)
})

test('no squad can be sold between arming the nuke and the blast', () => {
  const run = before(6)
  accept(run, ...[0, 1, 2].map(build), { kind: 'start' })
  until(run, r => r.game.enemies.length > 0)
  accept(run, { kind: 'pause' }, { kind: 'nuke' })
  refuse(run, ...[0, 1, 2].map(pad => ({ kind: 'sell', pad })))
  accept(run, { kind: 'pause' })
  Siege.step(run)
  assert.equal(run.game.towers.filter(Boolean).length, 1)
  accept(run, { kind: 'sell', pad: run.game.towers.findIndex(Boolean) })
})

test('a nuke leaves a wounded boss alive', () => {
  const run = before(10)
  accept(run, { kind: 'start' })
  until(run, r => r.game.enemies.length > 0)
  const boss = only(run, 'titan', 200, 135)
  boss.hp = 5
  accept(run, { kind: 'nuke' })
  Siege.step(run)
  assert.equal(boss.hp, 1)
})

test('two identical trained squads merge into one that hits 2.25 times as hard', () => {
  const run = before(6)
  const { stats } = Siege.engine('standard')
  accept(run, ...[2, 1, 7, 0, 5].map(build), ...[2, 1, 7].map(pad => train(pad, 'marksman')), train(0, 'gunner'))
  assert.deepEqual(Siege.partners(run, 2), [1], 'same branch, trained and close enough')
  assert.deepEqual(Siege.partners(run, 5), [])
  const merge = { kind: 'merge', pad: 2, from: 1 }
  refuse(run, { ...merge, from: 0 }, { ...merge, from: 7 }, { ...merge, from: 2 }, { ...merge, pad: '2' }, { kind: 'merge', pad: 2 })
  const single = stats(run.game.towers[2], run.game)
  accept(run, { kind: 'aim', pad: 2, id: 'last' }, merge)
  const double = stats(run.game.towers[2], run.game)
  assert.equal(run.game.towers[1], null)
  assert.deepEqual([double.damage, double.interval, double.sell], [Math.round(single.damage * 2.25), single.interval, 165])
  assert.equal(run.game.towers[2].target, 'last')
  assert.deepEqual(double.next, [])
  refuse(run, train(2, 'railgun'), merge)
  accept(run, build(1), train(1, 'marksman'))
  assert.deepEqual(Siege.partners(run, 2), [])
  assert.deepEqual(Siege.partners(run, 1), [])
  accept(run, build(3), { kind: 'start' })
  refuse(run, merge)
})

test('a seed picks three contracts away from the bosses and the flyover', () => {
  const campaigns = new Set()
  for (let seed = 0; seed < 40; seed++) {
    const offers = Forces.waves.flatMap((_, i) => {
      const run = Siege.create('standard', seed)
      run.game.wave = i
      const offer = Siege.contract(run)
      return offer ? [[i + 1, offer.name]] : []
    })
    assert.equal(offers.length, 3)
    assert.ok(offers.every(([wave]) => ![1, 5, 7, 10].includes(wave)))
    campaigns.add(JSON.stringify(offers))
  }
  assert.ok(campaigns.size > 10)
  assert.notEqual(Siege.create().seed, Siege.create().seed)
})

function contracted(seed = 1) {
  const run = before(1, 'standard')
  run.seed = seed
  while (!Siege.contract(run)) run.game.wave++
  return run
}

test('an accepted contract adds its ships and pays one upgrade when the wave is cleared', () => {
  const run = contracted(), plain = contracted()
  refuse(before(1), { kind: 'contract' })
  const { ships } = Siege.contract(run)
  const extra = ships.reduce((sum, { count }) => sum + count, 0)
  accept(run, { kind: 'contract' }, { kind: 'contract' })
  assert.equal(run.contract, false)
  accept(run, { kind: 'contract' }, { kind: 'start' })
  accept(plain, { kind: 'start' })
  assert.equal(run.game.waveTotal, plain.game.waveTotal + extra)
  assert.equal(Siege.contract(run), null)
  refuse(run, { kind: 'contract' })
  play(run)
  play(plain)
  assert.deepEqual([run.contract, run.contracts, run.salvage], [false, 1, 1])
  assert.deepEqual([plain.contracts, plain.salvage], [0, 0])
})

test('contract ships pay no credits', () => {
  const run = contracted()
  accept(run, { kind: 'contract' }, { kind: 'start' })
  assert.equal(run.game.queue.filter(ship => ship.unpaid).length, Siege.contract(contracted()).ships.reduce((sum, { count }) => sum + count, 0))
  run.game.queue = [{ type: 'red', gap: 1, unpaid: true }, { type: 'blue', gap: 30 }]
  until(run, r => r.game.enemies[0]?.distanceAlongPath > 100)
  const [ship] = run.game.enemies, { gold } = run.game
  Object.assign(run.hero, { x: ship.x, y: ship.y })
  until(run, r => r.game.pops > 0)
  assert.equal(run.game.gold, gold)
})

test('drones from a contract Carrier pay no credits either', () => {
  const run = contracted()
  accept(run, ...everywhere.map(build), { kind: 'contract' }, { kind: 'start' })
  run.game.queue = [{ type: 'carrier', gap: 1e5, unpaid: true }, { type: 'blue', gap: 1 }]
  until(run, r => r.game.enemies[0]?.distanceAlongPath > 100)
  const [ship] = run.game.enemies, { gold } = run.game
  Object.assign(run.hero, { x: ship.x, y: ship.y })
  ship.hp = 1
  const events = until(run, r => !r.game.enemies.length)
  assert.equal(events.filter(e => e.kind === 'pop' && e.type === 'drone').length, 2)
  assert.equal(run.game.gold, gold)
})

test('each claim offers three new upgrades until the pool runs dry', () => {
  const run = before(8)
  run.salvage = 7
  const claimed = []
  while (run.salvage) {
    const choices = Siege.salvageChoices(run)
    assert.equal(choices.length, Math.min(3, 7 - claimed.length))
    assert.deepEqual(Siege.salvageChoices(run), choices)
    assert.ok(choices.every(id => !claimed.includes(id)))
    accept(run, { kind: 'tech', id: choices[0] })
    claimed.push(choices[0])
  }
  assert.deepEqual(claimed.toSorted(), Object.keys(Forces.salvage).toSorted())
  assert.deepEqual(Siege.salvageChoices(run), [])
})

test('medals stay open until the win and close when the run breaks them', () => {
  const run = Siege.create('standard', 1)
  const states = () => Object.fromEntries(Siege.medals(run).map(({ id, state }) => [id, state]))
  assert.deepEqual(states(), { flawless: 'open', first: 'open', lean: 'open', book: 'open', volunteer: 'open' })
  assert.ok(Siege.medals(run).every(({ name, text }) => name && text))
  Object.assign(run.game, { phase: 'won', wave: 10 })
  Object.assign(run, { contracts: 3, spent: Forces.medals.lean.spend })
  assert.deepEqual([...new Set(Object.values(states()))], ['earned'])
  run.game.totalDamage = 1
  Object.assign(run, { retries: 1, spent: run.spent + 1, nuked: true, contracts: 2 })
  assert.deepEqual([...new Set(Object.values(states()))], ['lost'])
  const passed = contracted()
  assert.equal(Siege.medals(passed).at(-1).state, 'open')
  passed.game.wave++
  assert.equal(Siege.medals(passed).at(-1).state, 'lost')
})

test('credits spent count purchases, not refunds', () => {
  const run = before(1)
  accept(run, build(2), train(2, branch), { kind: 'sell', pad: 2 }, build(2))
  assert.equal(run.spent, units.infantry.cost * 2 + units[branch].cost)
})

test('the tally counts real damage and kills without touching the fight', () => {
  const run = before(3)
  accept(run, ...everywhere.map(build), ...everywhere.map(pad => train(pad, units.infantry.next[pad % 5])), far, { kind: 'start' })
  run.hero.cooldown = Infinity
  const silent = structuredClone(run)
  silent.game.tally = undefined
  const events = play(run)
  play(silent)
  silent.game.tally = run.game.tally
  silent.tally = run.tally
  assert.deepEqual(silent, run)
  const rows = run.tally.filter(Boolean)
  assert.equal(rows.reduce((sum, { kills }) => sum + kills, 0), events.filter(e => e.kind === 'pop').length)
  const total = rows.reduce((sum, { damage }) => sum + damage, 0)
  const { enemies, sectors: { vega } } = Forces.rules('standard')
  const flown = Siege.engine('standard').fleet(run.game, 3).reduce((sum, { type, count }) => sum + count * Math.round(enemies[type].hp * vega.hull * vega.reinforcements[3]), 0)
  assert.equal(total, flown, 'every hull point once, with no overkill')
  assert.ok(run.tally.every((row, pad) => !row || row.unit === run.game.towers[pad].unit))
  accept(run, { kind: 'start' })
  assert.ok(run.tally.every(row => row === null))
})

test('every site has an empty tally before the first wave', () => {
  const run = Siege.create('standard', 1)
  assert.deepEqual([...run.tally], pads.map(() => null))
  accept(run, build(2))
  assert.deepEqual([...run.tally], pads.map(() => null))
})

test('a squad built on a sold site starts its own tally', () => {
  const run = before(3)
  accept(run, build(2), far, { kind: 'start' })
  until(run, r => r.tally[2]?.damage > 0)
  accept(run, { kind: 'sell', pad: 2 }, build(2))
  assert.equal(run.tally[2], null)
  until(run, r => r.tally[2]?.damage > 0)
  assert.ok(run.tally[2].damage <= units.infantry.damage)
})

test('a barrage that clears the field first leaves the nuke in hand', () => {
  const run = before(10)
  promote(run, 6)
  accept(run, { kind: 'start' })
  until(run, r => r.game.enemies[0]?.distanceAlongPath > 100)
  const [{ x, y }] = run.game.enemies
  const ship = only(run, 'red', x, y)
  run.game.queue = [{ type: 'red', gap: 1 }]
  run.game.delay = 5
  Object.assign(run.hero, { x, y })
  ship.hp = 1
  run.game.charge = 99
  accept(run, { kind: 'pause' }, { kind: 'barrage' }, { kind: 'nuke' }, { kind: 'pause' })
  assert.ok(!Siege.step(run).some(e => e.kind === 'nuke'))
  assert.deepEqual([run.nuked, run.nuking], [false, false])
})

test('Resonance keeps slowed Blinks on the road', () => {
  for (const tech of [[], ['shatter']]) {
    const run = before(6)
    run.game.tech = tech
    accept(run, build(2), train(2, 'science'), far, { kind: 'start' })
    run.game.queue = [{ type: 'blink', gap: 1 }]
    Siege.step(run)
    const [ship] = run.game.enemies
    ship.hp = ship.maxHp = 1e5
    const warps = until(run, r => ship.distanceAlongPath > 1200).filter(e => e.kind === 'warp')
    assert.equal(warps.length, tech.length ? 0 : 1)
  }
})

test('Overcharge makes every barrage cheaper and changes no other weapon number', () => {
  const run = before(8)
  promote(run, 3)
  const { strike, ...plain } = Siege.kit(run)
  run.game.tech = ['drive']
  const { strike: quick, ...charged } = Siege.kit(run)
  assert.deepEqual(charged, plain)
  assert.deepEqual(quick, { ...strike, charge: strike.charge - 3 })
  run.rank = 0
  assert.equal(Siege.kit(run).strike, null)
})

test('late contracts say how many ships use the rift, and those ships do', () => {
  const words = ['no', 'one', 'two', 'three', 'four']
  for (const { text, ships } of [...Forces.contracts.early, ...Forces.contracts.late]) {
    const through = ships.filter(group => group.at).reduce((sum, { count }) => sum + count, 0)
    if (through) assert.match(text, new RegExp(words[through] + ' .*through the rift'))
    else assert.doesNotMatch(text, /rift/)
  }
  const run = before(9)
  while (!Siege.contract(run)) run.seed++
  accept(run, { kind: 'contract' }, { kind: 'start' })
  assert.ok(run.game.queue.some(ship => ship.unpaid && ship.at === Forces.rift.at))
})
