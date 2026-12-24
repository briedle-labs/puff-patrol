const test = require('node:test')
const assert = require('node:assert/strict')
const Siege = require('./siege.js')
const Forces = require('./forces.js')
const Command = require('./command.js')
const RULES = require('./rules.js')

const { units } = Forces
const flyover = { wave: Number(Object.keys(Forces.flyover.waves)[0]) }
const rift = Forces.maps.vega.rift
const maps = Object.keys(Forces.maps)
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
    if (Siege.salvageChoices({ seed, salvage: 1, game: { tech: [], sector: 'vega' } }).includes(id)) return seed
  }
}

function promote(run, rank) {
  Object.assign(run, { rank, merit: Siege.ranks[rank].merit })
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
  run.charge = Siege.kit(run).strike.charge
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
  assert.deepEqual([run.charge, run.game.enemies, run.merit], [frozen.charge, frozen.game.enemies, frozen.merit])

  accept(run, { kind: 'pause' })
  const [blast] = Siege.step(run)
  assert.equal(blast.kind, 'barrage')
  assert.deepEqual([blast.x, blast.y], [frozen.hero.x, frozen.hero.y])
  assert.equal(run.queued, false)
  assert.ok(run.charge < frozen.charge)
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
  const run = before(4)
  accept(run, build(2), train(2, 'demolition'), { kind: 'start' })
  run.merit = Siege.ranks[1].merit - 1
  until(run, r => r.rank === 1)
  assert.equal(run.weapon.radius, Siege.kit(run).strike.radius)
  until(run, r => r.game.enemies.some(e => e.distanceAlongPath > 66 && Math.hypot(e.x - r.hero.x, e.y - r.hero.y) < 100))
  run.charge = run.weapon.charge
  Object.freeze(run.game.weapon)
  Object.freeze(run.game)
  assert.equal(Siege.canBarrage(run), true)
})

test('merit promotes the hero, who picks one doctrine and then one rally order', () => {
  const run = before(3)
  accept(run, ...everywhere.map(build), { kind: 'start' })
  run.merit = Siege.ranks.at(-1).merit - 1
  const events = until(run, r => r.merit >= Siege.ranks.at(-1).merit)
  assert.deepEqual(events.filter(e => e.kind === 'promote').map(e => e.rank), Siege.ranks.slice(1).map((_, i) => i + 1))
  const [doctrines, rallies] = Siege.tiers
  assert.deepEqual(Siege.choices(run), doctrines)
  refuse(run, { kind: 'skill', id: rallies[0] })
  accept(run, { kind: 'skill', id: doctrines[1] })
  refuse(run, { kind: 'skill', id: doctrines[0] })
  accept(run, { kind: 'skill', id: rallies[0] })
  assert.deepEqual(Siege.choices(run), Siege.tiers[2])
  assert.deepEqual(Siege.kit(run), Siege.outfit(run, [doctrines[1], rallies[0]]))
  assert.notDeepEqual(Siege.kit(run), Command.outfit(run.rank, run.skills), 'the campaign has its own numbers')
})

test('the hero earns campaign bounties with the rifle and the barrage', () => {
  const { enemies } = Forces.rules('standard')
  const type = 'bulwark'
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
      run.charge = Siege.kit(run).strike.charge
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
  assert.equal(run.charge, 14, 'a barrier loads the barrage')
  accept(run, { kind: 'barrage' })
  const kinds = Siege.step(run).map(e => e.kind)
  assert.ok(kinds.includes('barrage') && kinds.includes('break'))
})

test('one wave in ten brings the saucer and ignoring it costs nothing', () => {
  for (const wave of Forces.waves().keys()) {
    const run = before(wave + 1)
    accept(run, { kind: 'start' })
    assert.equal(run.ufo?.status, Forces.flyover.waves[wave + 1] ? 'incoming' : undefined)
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
  run.game.queue = run.game.queue.filter(({ type }) => type !== 'green')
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
  refuse(run, { kind: 'tech' }, { kind: 'tech', id: hidden }, { kind: 'tech', id: 'laser' }, { kind: 'tech', id: [first] }, { kind: 'tech', id: 'toString' })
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

function rebuild({ mode, seed, game, hero, rank, merit, skills, salvage, contracts, spent, nukes, charge: loaded }) {
  const run = Siege.create(mode, seed, game.sector)
  const { wave, gold, lives, pops, charge, strikes, swarms, totalDamage, waveDamage, bestShot, waveBest, tech, towers } = game
  for (const id of tech) Siege.engine(mode).grant(run.game, id)
  Object.assign(run.game, { wave, gold, lives, pops, charge, strikes, swarms, totalDamage, waveDamage, bestShot, waveBest, tech: [...tech],
    towers: towers.map(t => t && { ...(t.unit ? { unit: t.unit } : {}), type: t.type, level: t.level, cooldown: 0, ...(t.path && { path: t.path }), ...(t.target && { target: t.target }) }) })
  Object.assign(run.hero, { x: hero.x, y: hero.y })
  Object.assign(run, { rank, merit, skills: [...skills], salvage, contracts, spent, nukes, charge: loaded })
  Siege.arm(run)
  return run
}

for (const [i, map] of maps.entries()) test('thirty waves of ' + map + ' lead to a win, and every stop between them resumes exactly', () => {
  const mode = modes[i % 2]
  let run = Siege.create(mode, 1, map)
  Object.assign(run.game, { gold: 1e6, lives: 1e5 })
  accept(run, ...everywhere.flatMap(pad => [build(pad), train(pad, units.infantry.next[pad % 5])]))
  const events = []
  while (run.game.phase === 'ready') {
    const { wave, towers } = run.game
    run.game.lives = 1e5
    if (wave === 5) accept(run, ...everywhere.map(pad => train(pad, units[towers[pad].unit].next[pad % 2])))
    if (wave === 12 || wave === 20) accept(run, ...everywhere.map(pad => train(pad, towers[pad].unit)))
    if (wave === 20) promote(run, Siege.ranks.length - 1)
    while (Siege.choices(run).length) accept(run, { kind: 'skill', id: Siege.choices(run)[0] })
    if (Siege.contract(run)) accept(run, { kind: 'contract' })
    // Late waves play out in other tests. Here only a few of their ships fly.
    const short = wave % 10 ? 6 : Infinity
    const resumed = rebuild(run)
    resumed.contract = run.contract
    const [a, b] = [run, resumed].map(r => {
      accept(r, { kind: 'start' })
      r.game.queue.length = Math.min(short, r.game.queue.length)
      assert.equal(r.frame, 0)
      if (r.ufo) accept(r, { kind: 'intercept' })
      return play(r)
    })
    assert.deepEqual(a, b)
    assert.deepEqual(resumed, run)
    events.push(...a)
    run = resumed
  }
  assert.equal(run.game.phase, 'won')
  assert.deepEqual(events.filter(e => e.kind === 'cleared').map(e => e.wave), Forces.waves(map).map((_, i) => i + 1))
  assert.equal(events.filter(e => e.kind === 'won').length, 1)
  assert.equal(run.skills.length, 4)
  assert.equal(run.contracts, 6)
  assert.deepEqual(Siege.step(run), [])
  assert.deepEqual(Siege.choices(run), [])
  refuse(run, build(0), { kind: 'sell', pad: 0 }, { kind: 'start' }, far)
})

test('after the win endless rounds repeat the last waves with stronger ships', () => {
  const run = Siege.create('standard', 1, 'bloom')
  refuse(run, { kind: 'endless' })
  Object.assign(run.game, { wave: 30, phase: 'won', lives: 1e5 })
  accept(run, { kind: 'endless' })
  assert.deepEqual([run.game.phase, run.endless], ['ready', true])
  refuse(run, { kind: 'endless' })
  assert.equal(Siege.briefing(run), Forces.waves('bloom')[26])
  const hulls = []
  for (const wave of [31, 32]) {
    accept(run, { kind: 'start' })
    assert.equal(run.game.wave, wave)
    run.game.queue = [{ type: 'red', gap: 1 }]
    Siege.step(run)
    hulls.push(run.game.enemies[0].maxHp)
    play(run)
    assert.equal(run.game.phase, 'ready')
  }
  const { enemies: { red }, sectors: { bloom } } = Forces.rules('standard')
  assert.ok(hulls[0] > red.hp * bloom.reinforcements[27])
})

test('level 4 opens after the Mothership and level 5 after the Regent', () => {
  const run = before(12)
  accept(run, build(2))
  assert.equal(Siege.elite(run, 2), null)
  accept(run, train(2, 'science'), train(2, 'tesla'))
  assert.equal(Siege.elite(run, 0), null)
  const four = Siege.elite(run, 2)
  assert.deepEqual(four, { level: 4, cost: Forces.price('tesla', 4), open: false, wave: 12 })
  refuse(run, train(2, 'tesla'), train(2, 'cryo'))
  run.game.wave = 12
  run.game.gold = four.cost - 1
  refuse(run, train(2, 'tesla'))
  run.game.gold = 1e4
  const spent = run.spent
  accept(run, { kind: 'aim', pad: 2, id: 'last' }, train(2, 'tesla'))
  assert.deepEqual([run.game.towers[2].level, run.game.towers[2].target, run.spent - spent], [4, 'last', four.cost])
  assert.deepEqual([Siege.elite(run, 2).level, Siege.elite(run, 2).open, Siege.elite(run, 2).wave], [5, false, 20])
  refuse(run, train(2, 'tesla'))
  run.game.wave = 20
  run.game.tech = ['alloy']
  assert.equal(Siege.elite(run, 2).cost, Math.round(Forces.price('tesla', 5) * .8))
  accept(run, train(2, 'tesla'))
  assert.equal(Siege.elite(run, 2), null)
  refuse(run, train(2, 'tesla'))
})

test('each ten waves brings a nuke, a flyover and two contracts, and no more than two nukes wait', () => {
  const run = before(1)
  run.nukes = 0
  const held = []
  for (let wave = 1; wave <= 30; wave++) {
    accept(run, { kind: 'start' })
    run.game.queue.length = 0
    play(run)
    held.push(run.nukes)
  }
  assert.deepEqual([4, 5, 15, 25, 30].map(wave => held[wave - 1]), [0, 1, 2, 2, 2])
  for (const map of maps) for (let seed = 0; seed < 30; seed++) {
    const waves = [...Siege.contractsOf(Siege.create('standard', seed, map)).keys()]
    assert.equal(waves.length, 6)
    for (const ten of [0, 10, 20]) assert.equal(waves.filter(wave => wave > ten && wave <= ten + 10).length, 2)
  }
})

test('there is something new to choose or unlock at least every three waves', () => {
  for (const map of maps) for (let seed = 0; seed < 10; seed++) {
    // The first barrage comes with the first promotion.
    const fresh = new Set([0, 2, 5, 12, 15, 20, 25, 30, ...Forces.drafts, ...Object.keys(Forces.flyover.waves).map(Number), ...Siege.contractsOf(Siege.create('standard', seed, map)).keys()])
    const list = [...fresh].sort((a, b) => a - b)
    list.slice(1).forEach((wave, i) => assert.ok(wave - list[i] <= 3, `${map} waves ${list[i]} to ${wave}`))
  }
})

test('a boss wave pays its spoils and mends part of the damage', () => {
  for (const mode of modes) for (const wave of [5, 12, 20]) {
    const run = before(wave, mode)
    run.game.lives = 8
    accept(run, { kind: 'start' })
    run.game.queue.length = 0
    const { gold } = run.game, { spoils, waveBonus, upgrades } = Forces.rules(mode)
    play(run)
    assert.equal(run.game.gold, gold + waveBonus + spoils[wave].gold + (wave === 12 ? upgrades.evolveCost : 0))
    assert.equal(run.game.lives, 8 + Math.floor(12 * spoils[wave].repair))
  }
})

test('every map has its own post, rift and roads', () => {
  for (const map of maps) {
    const { post, rift: { at, lane, announce } } = Forces.maps[map]
    const run = Siege.create('standard', 1, map)
    run.game.gold = 1e4
    assert.equal(run.game.sector, map)
    assert.deepEqual([run.hero.x, run.hero.y], post)
    accept(run, ...everywhere.map(build))
    assert.ok(Siege.rallied(run).length >= 2, map)
    run.game.wave = announce - 2
    assert.equal(Siege.rift(run), null)
    run.game.wave++
    const { x, y } = Siege.engine('standard').locate(run.game, at, lane)
    assert.deepEqual(Siege.rift(run), { x, y, open: false })
  }
  for (const map of ['mars', '', null, 'toString']) assert.throws(() => Siege.create('standard', 1, map))
})

test('a group keeps to its road and the others take turns', () => {
  const run = Siege.create('standard', 1, 'ember')
  accept(run, { kind: 'start' })
  run.game.queue = [{ type: 'red', gap: .1, lane: 1 }, { type: 'red', gap: .1, lane: 1 }, { type: 'red', gap: .1 }, { type: 'red', gap: .1 }]
  for (let i = 0; i < 40; i++) Siege.step(run)
  assert.deepEqual(run.game.enemies.map(({ lane }) => lane).sort(), [0, 1, 1, 1])
})

test('the later upgrades do what they say', () => {
  const run = before(12)
  promote(run, 6)
  const plain = Siege.kit(run)
  for (const id of ['nova', 'battery']) {
    run.game.tech = [id]
    const { strike } = Siege.kit(run)
    if (id === 'nova') assert.ok(strike.damage > plain.strike.damage && strike.radius > plain.strike.radius)
    else assert.ok(strike.charge < plain.strike.charge)
  }

  const crawl = [[], ['anchor']].map(tech => {
    const run = before(12)
    run.game.tech = tech
    accept(run, far, { kind: 'start' })
    run.game.queue = [{ type: 'blue', gap: 1, at: rift.at, lane: 0 }]
    for (let i = 0; i < 120; i++) Siege.step(run)
    return run.game.enemies[0].distanceAlongPath - rift.at
  })
  assert.ok(Math.abs(crawl[1] / crawl[0] - .5) < .02)

  for (const mode of modes) {
    const { run } = gunship(mode)
    run.game.tech = ['ward']
    watch(run, [], 100)
    assert.ok(run.game.towers[2].pin <= 1)
  }
})

test('the third and fourth hero choices change the barrage and the supplies', () => {
  const run = before(14)
  run.game.lives = 20
  promote(run, 9)
  accept(run, { kind: 'skill', id: 'signals' }, { kind: 'skill', id: 'point' })
  const { strike } = Siege.kit(run)
  assert.deepEqual(Siege.choices(run), ['thunder', 'tempo'])
  assert.ok(Siege.outfit(run, ['signals', 'point', 'thunder']).strike.damage > strike.damage)
  assert.ok(Siege.outfit(run, ['signals', 'point', 'tempo']).strike.charge < strike.charge)
  accept(run, { kind: 'skill', id: 'tempo' })
  assert.deepEqual(Siege.choices(run), ['medic', 'quartermaster'])
  const paid = ['medic', 'quartermaster'].map(id => {
    const next = structuredClone(run)
    accept(next, { kind: 'skill', id }, { kind: 'start' })
    Object.assign(next.game, { lives: 5, queue: [] })
    play(next)
    return [next.game.lives, next.game.gold - run.game.gold - Forces.rules('standard').waveBonus]
  })
  assert.deepEqual(paid, [[6, 0], [5, Forces.skills.quartermaster.gold]])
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
    for (const wave of [6, 7, 13]) {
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
  run.game.queue = [{ type: 'blink', gap: 1, at: rift.at, lane: 0 }]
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
  const { run, ship } = gunship('standard', [1, 2, 0], 15)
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

  const run = before(30)
  run.nukes = 1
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
  assert.equal(run.nukes, 0)
  assert.equal(Siege.canNuke(run), false)
  refuse(run, { kind: 'nuke' })
  assert.equal(game.enemies.length, ordinary + 1, 'the blast waits for the battle to resume')
  accept(run, { kind: 'pause' })
  run.hero.cooldown = Infinity
  const events = Siege.step(run)
  const [blast] = events.filter(e => e.kind === 'nuke')
  assert.deepEqual(blast.pads, pads)
  assert.equal(run.nuked, true)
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
  run.nukes = 1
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
  run.nukes = 1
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
  const run = before(30)
  run.nukes = 2
  accept(run, { kind: 'start' })
  until(run, r => r.game.enemies.length > 0)
  const boss = only(run, 'titan', 200, 135)
  boss.hp = 5
  accept(run, { kind: 'nuke' })
  Siege.step(run)
  assert.equal(boss.hp, 1)
  assert.equal(run.nukes, 1)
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
  assert.deepEqual([double.damage, double.interval, double.sell], [Math.round(single.damage * 2.25), single.interval, Math.floor((units.infantry.cost + units.marksman.cost) * 1.5)])
  assert.equal(run.game.towers[2].target, 'last')
  assert.deepEqual(double.next, [])
  refuse(run, train(2, 'railgun'), merge)
  accept(run, build(1), train(1, 'marksman'))
  assert.deepEqual(Siege.partners(run, 2), [])
  assert.deepEqual(Siege.partners(run, 1), [])
  accept(run, build(3), { kind: 'start' })
  refuse(run, merge)
})

test('a seed picks contracts away from the bosses and the flyover', () => {
  const campaigns = new Set()
  for (let seed = 0; seed < 40; seed++) {
    const offers = Forces.waves().slice(0, 10).flatMap((_, i) => {
      const run = Siege.create('standard', seed)
      run.game.wave = i
      const offer = Siege.contract(run)
      return offer ? [[i + 1, offer.name]] : []
    })
    assert.equal(offers.length, 2)
    assert.ok(offers.every(([wave]) => ![1, 5, 7, 12].includes(wave)))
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

function offering(kind) {
  for (let seed = 1; ; seed++) if (Siege.contract(contracted(seed)).pay.kind === kind) return contracted(seed)
}

test('a contract pays what it offers, and never more shields than were lost', () => {
  for (const [kind, lives] of [['gold', 20], ['shields', 9], ['shields', 19], ['upgrade', 20]]) {
    const run = offering(kind), plain = offering(kind)
    const { pay: { amount }, load, ships } = Siege.contract(run)
    assert.ok(load > 0 && ships.length)
    for (const each of [run, plain]) each.game.lives = lives
    accept(run, { kind: 'contract' })
    for (const each of [run, plain]) {
      accept(each, { kind: 'start' })
      each.game.queue.length = 0
      play(each)
    }
    const gained = [run.game.gold - plain.game.gold, run.game.lives - plain.game.lives, run.salvage - plain.salvage]
    assert.deepEqual(gained, { gold: [amount, 0, 0], shields: [0, Math.min(amount, 20 - lives), 0], upgrade: [0, 0, 1] }[kind])
    assert.equal(run.contracts, 1)
  }
})

test('every map mixes the three kinds of pay, and only upgrades bring heavy ships', () => {
  for (const pools of Object.values(Forces.contracts)) for (const offers of Object.values(pools)) {
    assert.deepEqual(new Set(offers.map(({ pay }) => pay.kind)), new Set(['upgrade', 'gold', 'shields']))
    for (const { text, pay } of offers) assert.equal(/heavy/.test(text), pay.kind === 'upgrade', text)
  }
})

test('an accepted contract adds its ships and pays when the wave is cleared', () => {
  const run = offering('upgrade'), plain = offering('upgrade')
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
  assert.deepEqual([run.contract, run.contracts, run.salvage - plain.salvage], [false, 1, 1])
  assert.equal(plain.contracts, 0)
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
  assert.equal(events.filter(e => e.kind === 'pop' && e.type === 'drone').length, 3)
  assert.equal(run.game.gold, gold)
})

test('each claim offers three new upgrades until the pool runs dry', () => {
  const run = before(8)
  const pool = Object.keys(Forces.salvage)
  run.salvage = pool.length
  const claimed = []
  while (run.salvage) {
    const choices = Siege.salvageChoices(run)
    assert.equal(choices.length, Math.min(3, pool.length - claimed.length))
    assert.deepEqual(Siege.salvageChoices(run), choices)
    assert.ok(choices.every(id => !claimed.includes(id)))
    accept(run, { kind: 'tech', id: choices[0] })
    claimed.push(choices[0])
  }
  assert.deepEqual(claimed.toSorted(), pool.toSorted())
  run.salvage = 1
  assert.deepEqual(Siege.salvageChoices(run), [])
})

test('waves three, six and nine each offer a draft from the same pool', () => {
  const run = before(1)
  const waiting = []
  for (let wave = 1; wave <= 10; wave++) {
    accept(run, { kind: 'start' })
    run.game.queue.length = 0
    run.ufo = null
    play(run)
    waiting.push(run.salvage)
  }
  assert.deepEqual(waiting, [0, 0, 1, 1, 1, 2, 2, 2, 3, 3])
})

test('a tower and a squad in the ring together fire faster', () => {
  const run = before(2)
  accept(run, { kind: 'build', pad: 0, id: 'dart' }, build(1))
  assert.equal(Siege.combined(run), false, 'only one is in reach')
  accept(run, { kind: 'build', pad: 2, id: 'cannon' }, { kind: 'sell', pad: 0 }, build(0))
  at(run, 0)
  const alone = Siege.kit(run).local
  Object.assign(run.hero, { x: 184, y: 270 })
  assert.equal(Siege.combined(run), true)
  assert.ok(Math.abs(Siege.kit(run).local - alone - Forces.combined) < 1e-9)
})

test('all four towers and Infantry share a site, and towers level and evolve as they always have', () => {
  const run = before(1)
  const { towers, evolutions, upgrades } = Forces.rules('standard')
  for (const [pad, id] of Object.keys(towers).entries()) {
    const { gold } = run.game
    accept(run, { kind: 'build', pad, id })
    assert.equal(run.game.towers[pad].unit, undefined)
    assert.equal(gold - run.game.gold, towers[id].cost)
    refuse(run, { kind: 'build', pad, id }, { kind: 'evolve', pad, path: Object.keys(evolutions[id])[0] }, { kind: 'upgrade', pad, id })
    accept(run, { kind: 'upgrade', pad }, { kind: 'upgrade', pad })
    assert.deepEqual(Siege.elite(run, pad), { level: 4, cost: upgrades.evolveCost, open: false, wave: 12 })
    refuse(run, { kind: 'upgrade', pad })
  }
  refuse(run, { kind: 'build', pad: 9, id: 'laser' }, { kind: 'build', pad: 9, id: 'gunner' }, { kind: 'build', pad: 9, id: 'toString' })
  accept(run, build(9))
  refuse(run, { kind: 'upgrade', pad: 9 }, { kind: 'evolve', pad: 9, path: 'rail' })

  run.game.wave = 12
  for (const [pad, id] of Object.keys(towers).entries()) {
    const [path, other] = Object.keys(evolutions[id])
    accept(run, { kind: 'evolve', pad, path })
    refuse(run, { kind: 'evolve', pad, path: other }, { kind: 'upgrade', pad })
    assert.deepEqual(Siege.elite(run, pad), { level: 5, cost: upgrades.masterCost, open: false, wave: 20 })
  }
  run.game.wave = 20
  accept(run, { kind: 'upgrade', pad: 0 })
  assert.deepEqual([run.game.towers[0].level, run.game.towers[0].path, Siege.elite(run, 0)], [5, 'volley', null])

  run.game.tech = ['alloy']
  const cheap = Siege.elite(run, 1).cost
  assert.equal(cheap, Math.round(upgrades.masterCost * .8))
  run.game.gold = cheap - 1
  refuse(run, { kind: 'upgrade', pad: 1 })
  run.game.gold++
  const { spent } = run
  accept(run, { kind: 'upgrade', pad: 1 })
  assert.deepEqual([run.game.gold, run.spent - spent], [0, cheap])
})

test('the hero rallies towers, Gunships pin them, and only squads merge', () => {
  const run = before(5)
  accept(run, { kind: 'build', pad: 2, id: 'dart' }, { kind: 'build', pad: 1, id: 'dart' }, { kind: 'upgrade', pad: 2 }, { kind: 'upgrade', pad: 1 })
  assert.deepEqual(Siege.partners(run, 2), [])
  at(run, 2)
  assert.ok(Siege.rallied(run).includes(2))

  const { run: pinned } = gunship('standard', [2])
  pinned.game.towers[2] = { type: 'cannon', level: 2, cooldown: 0 }
  watch(pinned, [], 100)
  assert.ok(pinned.game.towers[2].pin > 0)
})

test('a large wing pins only as many sites as its stage of the campaign allows', () => {
  for (const [wave, most] of [[9, 1], [15, 2], [25, 3]]) {
    const { run, ship } = gunship('standard', [0, 1, 2, 3], wave)
    run.game.enemies.push(...Array.from({ length: 9 }, (_, i) => ({ ...ship, y: ship.y - 60 + i * 12 })))
    let peak = 0
    for (let i = 0; i < 200; i++) {
      Siege.step(run)
      const held = run.game.towers.filter(tower => tower?.pin > 0).length + new Set(run.game.enemies.flatMap(({ aim }) => aim ? [aim.pad] : [])).size
      peak = Math.max(peak, held)
    }
    assert.equal(peak, most, 'wave ' + wave)
  }
})

test('the orbital strike and the barrage charge and fire apart', () => {
  const run = before(6)
  promote(run, 3)
  accept(run, ...everywhere.map(build), { kind: 'start' })
  until(run, r => r.game.pops > 0)
  const { pops } = run.game
  assert.deepEqual([run.game.charge, run.charge], [pops, pops])
  run.game.charge = run.game.weapon.charge
  until(run, r => r.game.enemies[0]?.distanceAlongPath > 100)
  assert.equal(Siege.canStrike(run), true)
  const [{ x, y }] = run.game.enemies
  refuse(run, { kind: 'strike' }, { kind: 'strike', x: -5, y }, { kind: 'strike', x: '5', y }, { kind: 'strike', x: 880, y: 560 })
  accept(run, { kind: 'pause' }, { kind: 'strike', x, y })
  assert.equal(Siege.canStrike(run), false)
  assert.deepEqual(Siege.step(run), [])
  accept(run, { kind: 'pause' })
  run.charge = 5
  const [blast] = Siege.step(run)
  assert.deepEqual([blast.kind, blast.x, blast.y, blast.radius], ['strike', x, y, 125])
  assert.ok(run.game.charge < 12)
  assert.ok(run.charge >= 5, 'the strike never spends the barrage')
  assert.equal(run.game.strikes, 1)

  run.charge = run.weapon.charge
  run.game.charge = 7
  at(run, 0)
  until(run, Siege.canBarrage)
  const { charge } = run.game
  accept(run, { kind: 'barrage' })
  const events = Siege.step(run)
  assert.equal(events[0].kind, 'barrage')
  assert.ok(run.game.charge >= charge && run.charge < run.weapon.charge)
  assert.equal(run.game.strikes, 1, 'a barrage is not an orbital strike')
})

test('a swarm launches tighter and pays only a clean wave with a big blast', () => {
  const [calm, swarm] = [false, true].map(swarm => {
    const run = before(2)
    accept(run, { kind: 'start', swarm })
    return run
  })
  assert.equal(swarm.game.swarm, true)
  for (const run of [calm, swarm]) for (let i = 0; i < 120; i++) Siege.step(run)
  assert.ok(swarm.game.launched > calm.game.launched)
  refuse(before(1), { kind: 'start', swarm: 'yes' })
  const { gold } = swarm.game
  Object.assign(swarm.game, { waveBest: 5, queue: [], enemies: [] })
  play(swarm)
  assert.equal(swarm.game.gold - gold, RULES.swarm.bonus + RULES.waveBonus)
  assert.equal(swarm.game.swarms, 1)
})

test('each map keeps its three goals', () => {
  for (const map of maps) {
    const run = Siege.create('standard', 1, map)
    const { type, count } = RULES.sectors[map].goal
    assert.deepEqual(Siege.goals(run).map(({ id, done }) => [id, done]), [['clear', false], ['shields', true], [type, false]])
    Object.assign(run.game, { phase: 'won', wave: 30, swarms: count, bestShot: count, strikes: count })
    assert.ok(Siege.goals(run).every(({ done }) => done))
  }
})

test('medals stay open until the win and close when the run breaks them', () => {
  const run = Siege.create('standard', 1)
  const states = () => Object.fromEntries(Siege.medals(run).map(({ id, state }) => [id, state]))
  assert.deepEqual(states(), { flawless: 'open', first: 'open', lean: 'open', book: 'open', volunteer: 'open' })
  assert.ok(Siege.medals(run).every(({ name, text }) => name && text))
  Object.assign(run.game, { phase: 'won', wave: 30 })
  Object.assign(run, { contracts: 4, spent: Forces.medals.lean.spend })
  assert.deepEqual([...new Set(Object.values(states()))], ['earned'])
  run.game.totalDamage = 1
  Object.assign(run, { retries: 1, spent: run.spent + 1, nuked: true, contracts: 3 })
  assert.deepEqual([...new Set(Object.values(states()))], ['lost'])
  const passed = contracted()
  assert.equal(Siege.medals(passed).at(-1).state, 'open')
  passed.game.wave = 11
  assert.equal(Siege.medals(passed).at(-1).state, 'open', 'two may be missed')
  passed.game.wave = 24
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
  run.nukes = 1
  promote(run, 6)
  accept(run, { kind: 'start' })
  until(run, r => r.game.enemies[0]?.distanceAlongPath > 100)
  const [{ x, y }] = run.game.enemies
  const ship = only(run, 'red', x, y)
  run.game.queue = [{ type: 'red', gap: 1 }]
  run.game.delay = 5
  Object.assign(run.hero, { x, y })
  ship.hp = 1
  run.charge = 99
  accept(run, { kind: 'pause' }, { kind: 'barrage' }, { kind: 'nuke' }, { kind: 'pause' })
  assert.ok(!Siege.step(run).some(e => e.kind === 'nuke'))
  assert.deepEqual([run.nukes, run.nuked, run.nuking], [1, false, false])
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

test('late contracts say how many ships use the rift, and those ships do', () => {
  const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six']
  for (const { text, ships } of Object.values(Forces.contracts).flatMap(pools => Object.values(pools).flat())) {
    const through = ships.filter(group => group.at).reduce((sum, { count }) => sum + count, 0)
    if (through === ships.reduce((sum, { count }) => sum + count, 0)) assert.match(text, /all twelve through the rift/)
    else if (through) assert.match(text, new RegExp(words[through] + ' .*through the rift'))
    else assert.doesNotMatch(text, /rift/)
  }
  const run = before(19)
  while (!Siege.contract(run)?.ships.some(ship => ship.at)) run.seed++
  accept(run, { kind: 'contract' }, { kind: 'start' })
  assert.ok(run.game.queue.some(ship => ship.unpaid && ship.at === rift.at))
})

const chiefs = Forces.chiefs
const homes = Object.fromEntries(maps.flatMap(map => Forces.bosses(map).filter(({ chief }) => chief).map(({ chief }) => [chief, map])))

// One mini-boss alone on its own map and wave, with nobody shooting unless the test adds guns.
function lone(id, { mode = 'standard', guns = [], tough = true } = {}) {
  const run = Siege.create(mode, 1, homes[id])
  Object.assign(run.game, { wave: chiefs[id].wave - 1, gold: 1e5, lives: 1e5 })
  accept(run, ...guns, far, { kind: 'start' })
  run.hero.cooldown = Infinity
  run.game.queue = run.game.queue.filter(ship => ship.chief)
  const events = Siege.step(run)
  const [ship] = run.game.enemies
  if (tough) ship.hp = ship.maxHp = 1e6
  return { run, ship, events }
}

test('waves 5, 10, 15 and 25 bring a mini-boss to every map, each with its own trick', () => {
  const seen = new Set()
  for (const map of maps) {
    const bosses = Forces.bosses(map)
    assert.deepEqual(bosses.map(({ wave }) => wave), [5, 10, 12, 15, 20, 25, 30])
    for (const { wave, chief, type, name } of bosses) {
      assert.ok(name && RULES.enemies[type])
      assert.equal(!!chief, [10, 15, 25].includes(wave))
      if (!chief) continue
      assert.ok(!seen.has(chief))
      seen.add(chief)
      assert.equal(name, chiefs[chief].name)
      for (const mode of modes) {
        const { chiefs: specs, enemies, sectors } = Forces.rules(mode)
        const [great, at] = wave < 12 ? ['boss', 12] : wave < 20 ? ['regent', 20] : ['titan', 30]
        const { reinforcements } = sectors[map]
        assert.ok(specs[chief].hp * reinforcements[wave] < enemies[great].hp * reinforcements[at] * .9, chief + ' is smaller than the great boss after it')
        assert.ok(specs[chief].lives < enemies[great].lives)
        assert.ok(sectors[map].waves[wave].some(group => group.chief === chief))
      }
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(chiefs).sort())
})

test('the Rift Skipper jumps three times, and never while chilled', () => {
  const free = lone('skipper')
  assert.equal(until(free.run, r => !r.game.enemies.length).filter(e => e.kind === 'warp').length, 3)
  const cold = lone('skipper')
  const warps = []
  while (cold.run.game.enemies.length) {
    Object.assign(cold.ship, { chill: 1, slow: .3 })
    warps.push(...Siege.step(cold.run).filter(e => e.kind === 'warp'))
  }
  assert.deepEqual(warps, [])
})

test('the Storm Warden pins past the usual limit and holds longer', () => {
  const { run } = lone('warden', { guns: everywhere.map(build) })
  let most = 0
  while (run.game.enemies.length) {
    Siege.step(run)
    most = Math.max(most, run.game.towers.filter(tower => tower.pin > 0).length)
  }
  assert.ok(most > 1)
})

test('the Reaver Warlord sprints from the first real hit', () => {
  const { run, ship } = lone('warlord')
  const pace = () => { const from = ship.distanceAlongPath; Siege.step(run); return ship.distanceAlongPath - from }
  const calm = pace()
  ship.hp = ship.maxHp * .95
  assert.ok(Math.abs(pace() / calm - Forces.rules('standard').chiefs.warlord.rush) < 1e-6)
})

test('the Brood Queen drops drones on the way down and more at the end', () => {
  const { run, ship } = lone('queen', { tough: false })
  until(run, () => ship.distanceAlongPath > 200)
  const drones = []
  run.hero.cooldown = 0
  while (run.game.enemies.includes(ship)) {
    Object.assign(run.hero, { x: ship.x, y: ship.y })
    ship.hp = Math.min(ship.hp, ship.maxHp * (.76 - drones.length * .25))
    run.hero.cooldown = 0
    if (drones.length === 3) ship.hp = 1
    const before = run.game.waveTotal
    assert.ok(!Siege.step(run).some(e => e.kind === 'barrier'), 'she has no barrier to break')
    if (run.game.waveTotal > before) drones.push(run.game.waveTotal - before)
  }
  assert.deepEqual(drones, [5, 5, 5, 6])
})

test('the Moss Surgeon heals others, and a mini-boss cannot be healed', () => {
  const { run, ship } = lone('surgeon')
  until(run, () => ship.distanceAlongPath > 200)
  const hurt = { ...ship, type: 'bulwark', chief: undefined, nextPulse: undefined, hp: 100, maxHp: 1000 }
  run.game.enemies.push(hurt)
  ship.hp = 5e5
  until(run, () => hurt.hp > 100)
  assert.equal(hurt.hp, 210)
  assert.equal(ship.hp, 5e5)
})

test('The Evergreen regrows only after the shooting stops', () => {
  const { run, ship } = lone('evergreen')
  ship.hp = 5e5
  for (let i = 0; i < 60; i++) Siege.step(run)
  assert.equal(ship.hp, 5e5)
  for (let i = 0; i < 90; i++) Siege.step(run)
  assert.ok(ship.hp > 5e5)
  until(run, () => ship.distanceAlongPath > 300)
  Object.assign(run.hero, { x: ship.x, y: ship.y, cooldown: 0 })
  Siege.step(run)
  run.hero.cooldown = Infinity
  const { hp } = ship
  for (let i = 0; i < 60; i++) Siege.step(run)
  assert.equal(ship.hp, hp)
})

test('the Cinder Twins take a road each, and the survivor sprints', () => {
  const { run } = lone('twins', { tough: false })
  until(run, r => r.game.enemies.length === 2 && r.game.enemies.every(e => e.distanceAlongPath > 200))
  const [a, b] = run.game.enemies
  assert.deepEqual([a.lane, b.lane].sort(), [0, 1])
  const pace = ship => { const from = ship.distanceAlongPath; Siege.step(run); return ship.distanceAlongPath - from }
  const calm = pace(b)
  a.hp = 1
  Object.assign(run.hero, { x: a.x, y: a.y, cooldown: 0 })
  Siege.step(run)
  assert.ok(!run.game.enemies.includes(a))
  assert.ok(pace(b) > calm * 1.7)
})

test('the Slag Golem shrugs off small hits but not piercing ones', () => {
  const engine = Siege.engine('standard')
  const { run, ship } = lone('golem')
  until(run, () => ship.distanceAlongPath > 200)
  const lost = shot => { const { hp } = ship; engine.attack(run.game, ship.x, ship.y, 50, shot); return hp - ship.hp }
  assert.deepEqual([lost({ damage: 10 }), lost({ damage: 40 }), lost({ damage: 40, pierces: true })], [1, 16, 40])
})

test('the Road Thief swaps roads twice', () => {
  const { run, ship } = lone('thief')
  const lanes = [ship.lane]
  while (run.game.enemies.length) {
    Siege.step(run)
    if (ship.lane !== lanes.at(-1)) lanes.push(ship.lane)
  }
  assert.deepEqual(lanes, [0, 1, 0])
})

test('a mini-boss costs its own shields, pays its own bounty and survives a nuke', () => {
  const { run, ship } = lone('warlord')
  run.nukes = 1
  accept(run, { kind: 'nuke' })
  Siege.step(run)
  assert.ok(run.game.enemies.includes(ship) && ship.hp < ship.maxHp)
  const { lives } = run.game
  const [leak] = until(run, r => !r.game.enemies.length).filter(e => e.kind === 'leak')
  assert.deepEqual([leak.chief, leak.toll, lives - run.game.lives], ['warlord', 6, 6])
})
