const test = require('node:test')
const assert = require('node:assert/strict')
const Siege = require('./siege.js')
const Forces = require('./forces.js')
const Command = require('./command.js')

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

test('a new run starts with a Private posted where squads rally and rejects unknown modes or maps', () => {
  const run = before(1)
  assert.deepEqual([run.rank, Siege.choices(run), Siege.rallied(run)], [0, [], []])
  accept(run, ...everywhere.map(build))
  assert.ok(Siege.rallied(run).length >= 2 && Siege.rallied(run).length < pads.length)
  for (const mode of ['easy', null, 'toString']) assert.throws(() => Siege.create(mode))
  for (const map of ['mars', null, 'toString']) assert.throws(() => Siege.create('standard', 1, map))
})

test('squads train one paid step at a time and capstones wait for wave five', () => {
  const run = before(1), { game } = run
  const startGold = game.gold
  accept(run, build(2))
  refuse(run, build(2), train(2, leaf), train(2, 'infantry'), train(3, branch))
  accept(run, train(2, branch))
  refuse(run, train(2, leaf), train(2, units.infantry.next[1]))
  assert.equal(startGold - game.gold, units.infantry.cost + units[branch].cost)

  game.wave = 4
  accept(run, { kind: 'start' })
  refuse(run, train(2, leaf))
  game.queue.length = 0
  play(run)
  game.gold = units[leaf].cost - 1
  refuse(run, train(2, leaf))
  game.gold++
  accept(run, train(2, leaf))
  assert.deepEqual([game.gold, game.towers[2].unit, game.towers[2].level], [0, leaf, units[leaf].level])
  const { spent } = run
  accept(run, { kind: 'sell', pad: 2 })
  assert.deepEqual([game.towers[2], run.spent], [null, spent])
  game.gold = units.infantry.cost - 1
  refuse(run, build(2), { kind: 'sell', pad: 2 })
})

test('orders that make no sense change nothing', () => {
  const ready = before(1)
  accept(ready, build(2))
  const running = structuredClone(ready)
  accept(running, { kind: 'start' })
  for (const run of [ready, running]) {
    refuse(run, null, { kind: '__proto__' }, build(-1), build('3'), train(2, '__proto__'),
      { kind: 'aim', pad: 2, id: 'strongest' }, { kind: 'move', x: 901, y: 5 }, { kind: 'move', x: NaN, y: 5 },
      { kind: 'skill', id: 'signals' }, { kind: 'tech', id: 'split' }, { kind: 'barrage' }, { kind: 'intercept' })
  }
  refuse(ready, { kind: 'pause' }, { kind: 'start', swarm: 'yes' })
  refuse(running, { kind: 'start' })
})

test('the hero redeploys at once between waves and walks during one', () => {
  const run = before(1)
  accept(run, { kind: 'move', x: 300, y: 200 })
  assert.deepEqual(run.hero, { x: 300, y: 200, target: null, cooldown: 0 })
  accept(run, { kind: 'start' }, { kind: 'move', x: 400, y: 200 })
  Siege.step(run)
  assert.ok(run.hero.x > 300 && run.hero.x <= 300 + Siege.kit(run).speed / 60 + 1e-9)
  until(run, r => !r.hero.target)
  assert.deepEqual([run.hero.x, run.hero.y], [400, 200])
  accept(run, { kind: 'move', x: 20, y: 200 })
  run.game.queue.length = run.game.enemies.length = 0
  play(run)
  assert.equal(run.hero.target, null)
})

test('training mid-wave keeps the reload already running and the target priority', () => {
  const run = before(1)
  accept(run, build(2), { kind: 'aim', pad: 2, id: 'last' }, { kind: 'start' })
  until(run, r => r.game.towers[2].cooldown > 0.1)
  const { cooldown } = run.game.towers[2]
  accept(run, train(2, branch))
  assert.deepEqual([run.game.towers[2].cooldown, run.game.towers[2].target, shots(Siege.step(run), 2)], [cooldown, 'last', []])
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
  assert.deepEqual(Siege.step(run), [])
  accept(run, build(1), train(1, branch), { kind: 'sell', pad: 5 }, { kind: 'aim', pad: 0, id: 'weakest' },
    { kind: 'skill', id: Siege.choices(run)[0] }, { kind: 'barrage' }, { kind: 'move', x: 600, y: 300 })
  assert.deepEqual([run.queued, Siege.canBarrage(run)], [true, false])
  refuse(run, { kind: 'barrage' })
  accept(run, { kind: 'pause' })
  const [blast] = Siege.step(run)
  assert.deepEqual([blast.kind, blast.x, blast.y, run.queued], ['barrage', frozen.hero.x, frozen.hero.y, false])
  assert.ok(run.charge < frozen.charge && run.hero.x !== frozen.hero.x)
})

test('merit promotes the hero, arms barrage reach on promotion, and unlocks doctrines in order', () => {
  const run = before(3)
  accept(run, ...everywhere.map(build), { kind: 'start' })
  run.merit = Siege.ranks.at(-1).merit - 1
  const beforeRadius = run.weapon.radius
  const events = until(run, r => r.merit >= Siege.ranks.at(-1).merit)
  assert.deepEqual(events.filter(e => e.kind === 'promote').map(e => e.rank), Siege.ranks.slice(1).map((_, i) => i + 1))
  assert.ok(run.weapon.radius > beforeRadius)
  const check = structuredClone(run)
  Object.freeze(check.game.weapon)
  Object.freeze(check.game)
  assert.equal(typeof Siege.canBarrage(check), 'boolean')
  const [doctrines, rallies] = Siege.tiers
  refuse(run, { kind: 'skill', id: rallies[0] })
  accept(run, { kind: 'skill', id: doctrines[1] }, { kind: 'skill', id: rallies[0] })
  assert.deepEqual(Siege.choices(run), Siege.tiers[2])
  assert.notDeepEqual(Siege.kit(run), Command.outfit(run.rank, run.skills))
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
  refuse(run, { kind: 'barrage' })
  promote(run, 1)
  assert.equal(run.charge, 14)
  accept(run, { kind: 'barrage' })
  const kinds = Siege.step(run).map(e => e.kind)
  assert.ok(kinds.includes('barrage') && kinds.includes('break'))
})

test('the saucer escapes harmlessly if ignored or if the wave ends early', () => {
  const run = before(flyover.wave), alone = before(flyover.wave)
  for (const r of [run, alone]) accept(r, ...everywhere.map(build), { kind: 'start' })
  alone.ufo = null
  const events = play(run)
  assert.deepEqual(events.filter(e => e.kind !== 'escape'), play(alone))
  assert.deepEqual([run.ufo.status, run.salvage], ['escaped', 0])
  refuse(run, { kind: 'intercept' })

  const early = before(flyover.wave)
  accept(early, { kind: 'start' }, { kind: 'intercept' })
  early.game.queue.length = 0
  assert.deepEqual(Siege.step(early).map(e => e.kind), ['escape', 'cleared'])
  assert.deepEqual([early.intercept, early.ufo.status], [false, 'escaped'])
})

test('an intercept turns squads in reach from the lane and back, one shot per reload', () => {
  const run = before(flyover.wave)
  accept(run, far, ...everywhere.flatMap(pad => [build(pad), { kind: 'aim', pad, id: 'last' }]), { kind: 'start' }, { kind: 'intercept' })
  run.ufo.hp = run.ufo.maxHp = 1e5
  run.game.queue = run.game.queue.filter(({ type }) => type !== 'green')
  const atSaucer = e => e.kind === 'shot' && e.x === run.ufo.x && e.y === run.ufo.y
  until(run, r => inReach(r).length > 1)
  for (let i = 0; i < 60; i++) {
    const { hp } = run.ufo
    const events = Siege.step(run)
    const squad = inReach(run), hits = events.filter(atSaucer)
    assert.deepEqual(events.filter(e => e.kind === 'shot' && squad.includes(e.pad)), hits)
    assert.equal(hp - run.ufo.hp, hits.length * units.infantry.damage)
  }
  accept(run, { kind: 'intercept' })
  const { hp } = run.ufo
  for (let i = 0; i < 60; i++) Siege.step(run)
  assert.equal(run.ufo.hp, hp)
})

test('downing the saucer or clearing a draft wave pays for unique tech until the pool runs dry', () => {
  const draft = before(Forces.drafts[0])
  accept(draft, { kind: 'start' })
  draft.game.queue.length = 0
  play(draft)
  assert.equal(draft.salvage, 1)

  const run = before(flyover.wave)
  accept(run, ...everywhere.map(build), { kind: 'start' }, { kind: 'intercept' })
  run.ufo.hp = 1
  const events = until(run, r => r.salvage)
  events.push(...play(run))
  assert.deepEqual([events.filter(e => e.kind === 'down').length, run.ufo.status, run.intercept], [1, 'down', false])
  const [first, second] = Siege.salvageChoices(run)
  const hidden = Object.keys(Forces.salvage).find(id => !Siege.salvageChoices(run).includes(id))
  refuse(run, { kind: 'tech' }, { kind: 'tech', id: hidden }, { kind: 'tech', id: 'toString' })
  accept(run, { kind: 'tech', id: first })
  assert.deepEqual(run.game.tech, [first])
  refuse(run, { kind: 'tech', id: first }, { kind: 'tech', id: second })

  run.salvage = 1
  assert.ok(!Siege.salvageChoices(run).includes(first))
  run.game.tech = Object.keys(Forces.salvage).slice(0, -1)
  assert.equal(Siege.salvageChoices(run).length, 1)
  run.game.tech = Object.keys(Forces.salvage)
  assert.deepEqual(Siege.salvageChoices(run), [])
})

test('losing the base ends the run', () => {
  const run = before(1)
  accept(run, { kind: 'start' }, far)
  run.game.lives = 1
  assert.deepEqual(play(run).slice(-1), [{ kind: 'lost', wave: 1 }])
  assert.deepEqual([run.game.phase, Siege.step(run)], ['lost', []])
  refuse(run, build(2), far, { kind: 'start' }, { kind: 'pause' })
})

test('thirty waves lead to a win and cap held nukes and contracts', () => {
  const run = Siege.create('standard', 1, 'vega')
  Object.assign(run.game, { gold: 1e6, lives: 1e5 })
  accept(run, ...everywhere.flatMap(pad => [build(pad), train(pad, units.infantry.next[pad % 5])]))
  const events = []
  while (run.game.phase === 'ready') {
    const { wave, towers } = run.game
    if (wave === 5) accept(run, ...everywhere.map(pad => train(pad, units[towers[pad].unit].next[pad % 2])))
    if (wave === 12 || wave === 20) accept(run, ...everywhere.map(pad => train(pad, towers[pad].unit)))
    if (wave === 20) promote(run, Siege.ranks.length - 1)
    while (Siege.choices(run).length) accept(run, { kind: 'skill', id: Siege.choices(run)[0] })
    if (Siege.contract(run)) accept(run, { kind: 'contract' })
    accept(run, { kind: 'start' })
    run.game.queue.length = Math.min(wave % 10 ? 4 : Infinity, run.game.queue.length)
    events.push(...play(run))
  }
  assert.deepEqual([run.game.phase, run.skills.length, run.contracts, run.nukes], ['won', 4, 6, 2])
  assert.equal(events.filter(e => e.kind === 'won').length, 1)
  refuse(run, build(0), { kind: 'start' })
})

test('after the win endless rounds repeat the last waves with stronger ships', () => {
  const run = Siege.create('standard', 1, 'bloom')
  refuse(run, { kind: 'endless' })
  Object.assign(run.game, { wave: 30, phase: 'won', lives: 1e5 })
  accept(run, { kind: 'endless' })
  assert.deepEqual([run.game.phase, run.endless, Siege.briefing(run)], ['ready', true, Forces.waves('bloom')[26]])
  refuse(run, { kind: 'endless' })
  accept(run, { kind: 'start' })
  run.game.queue = [{ type: 'red', gap: 1 }]
  Siege.step(run)
  const { enemies: { red }, sectors: { bloom } } = Forces.rules('standard')
  assert.ok(run.game.enemies[0].maxHp > red.hp * bloom.reinforcements[27])
})

test('level 4 opens after the Mothership and level 5 after the Regent', () => {
  const run = before(12)
  accept(run, build(2))
  assert.equal(Siege.elite(run, 2), null)
  accept(run, train(2, 'science'), train(2, 'tesla'))
  const four = Siege.elite(run, 2)
  assert.deepEqual(four, { level: 4, cost: Forces.price('tesla', 4), open: false, wave: 12 })
  refuse(run, train(2, 'tesla'))
  run.game.wave = 12
  run.game.gold = four.cost - 1
  refuse(run, train(2, 'tesla'))
  run.game.gold = 1e4
  accept(run, { kind: 'aim', pad: 2, id: 'last' }, train(2, 'tesla'))
  assert.deepEqual([run.game.towers[2].level, run.game.towers[2].target, Siege.elite(run, 2).open], [4, 'last', false])
  run.game.wave = 20
  run.game.tech = ['alloy']
  assert.equal(Siege.elite(run, 2).cost, Math.round(Forces.price('tesla', 5) * .8))
  accept(run, train(2, 'tesla'))
  assert.equal(Siege.elite(run, 2), null)
})

test('a boss wave pays its spoils and mends part of the damage', () => {
  const run = before(12, 'standard')
  run.game.lives = 8
  accept(run, { kind: 'start' })
  run.game.queue.length = 0
  const { gold } = run.game, { spoils, waveBonus, upgrades } = Forces.rules('standard')
  play(run)
  assert.equal(run.game.gold, gold + waveBonus + spoils[12].gold + upgrades.evolveCost)
  assert.equal(run.game.lives, 8 + Math.floor(12 * spoils[12].repair))
})

test('a group keeps to its road and the others take turns', () => {
  const run = Siege.create('standard', 1, 'ember')
  accept(run, { kind: 'start' })
  run.game.queue = [{ type: 'red', gap: .1, lane: 1 }, { type: 'red', gap: .1, lane: 1 }, { type: 'red', gap: .1 }, { type: 'red', gap: .1 }]
  for (let i = 0; i < 40; i++) Siege.step(run)
  assert.deepEqual(run.game.enemies.map(({ lane }) => lane).sort(), [0, 1, 1, 1])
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

test('the later upgrades do what they say', () => {
  const run = before(12)
  promote(run, 6)
  const plain = Siege.kit(run)
  run.game.tech = ['nova']
  assert.ok(Siege.kit(run).strike.damage > plain.strike.damage && Siege.kit(run).strike.radius > plain.strike.radius)
  run.game.tech = ['battery']
  assert.ok(Siege.kit(run).strike.charge < plain.strike.charge)

  const crawl = [[], ['anchor']].map(tech => {
    const r = before(12)
    r.game.tech = tech
    accept(r, far, { kind: 'start' })
    r.game.queue = [{ type: 'blue', gap: 1, at: rift.at, lane: 0 }]
    for (let i = 0; i < 120; i++) Siege.step(r)
    return r.game.enemies[0].distanceAlongPath - rift.at
  })
  assert.ok(Math.abs(crawl[1] / crawl[0] - .5) < .02)

  const { run: warded } = gunship('standard')
  warded.game.tech = ['ward']
  watch(warded, [], 100)
  assert.ok(warded.game.towers[2].pin <= 1)

  const hurt = Siege.create('standard', seedOffering('repair'))
  hurt.salvage = 1
  hurt.game.lives = 7
  const shields = Siege.repairs(hurt)
  accept(hurt, { kind: 'tech', id: 'repair' })
  assert.equal(hurt.game.lives, 7 + shields)
})

test('the third and fourth hero choices change the barrage and the supplies', () => {
  const run = before(14)
  run.game.lives = 20
  promote(run, 9)
  accept(run, { kind: 'skill', id: 'signals' }, { kind: 'skill', id: 'point' })
  const { strike } = Siege.kit(run)
  assert.ok(Siege.outfit(run, ['signals', 'point', 'thunder']).strike.damage > strike.damage)
  assert.ok(Siege.outfit(run, ['signals', 'point', 'tempo']).strike.charge < strike.charge)
  accept(run, { kind: 'skill', id: 'tempo' })
  const paid = ['medic', 'quartermaster'].map(id => {
    const next = structuredClone(run)
    accept(next, { kind: 'skill', id }, { kind: 'start' })
    Object.assign(next.game, { lives: 5, queue: [] })
    play(next)
    return [next.game.lives, next.game.gold - run.game.gold - Forces.rules('standard').waveBonus]
  })
  assert.deepEqual(paid, [[6, 0], [5, Forces.skills.quartermaster.gold]])
})

test('the rift is announced before wave five and opens for the ships that use it', () => {
  assert.equal(Siege.rift(before(4)), null)
  const announced = Siege.rift(before(5))
  assert.equal(announced.open, false)
  const run = before(6)
  accept(run, { kind: 'start' })
  assert.equal(Siege.rift(run).open, true)
  const due = fleet(run).filter(group => group.at).reduce((sum, { count }) => sum + count, 0)
  const arrivals = play(run).filter(e => e.kind === 'rift')
  assert.equal(arrivals.length, due)
  assert.deepEqual({ x: arrivals[0].x, y: arrivals[0].y }, { x: announced.x, y: announced.y })
  assert.equal(Siege.rift(run).open, false)
})

test('a Blink that arrives through the rift flies the rest of the road', () => {
  const run = before(10)
  accept(run, { kind: 'start' })
  run.game.queue = [{ type: 'blink', gap: 1, at: rift.at, lane: 0 }]
  assert.deepEqual(play(run).filter(e => ['rift', 'warp', 'leak'].includes(e.kind)).map(e => e.kind), ['rift', 'leak'])
})

test('a Gunship aims, pins the squad and lets it go in time', () => {
  const { hold, aim } = pinRules('standard')
  const { run, ship } = gunship('standard')
  const [aiming] = watch(run, ['aiming'], 60)
  assert.deepEqual([aiming.pad, ship.aim.pad], [2, 2])
  const [pin] = watch(run, ['pin'], 60)
  assert.ok(Math.abs(60 + pin.frame - aiming.frame - aim * 60) <= 2)
  assert.deepEqual(Siege.engine('standard').aimedAt(run.game, 2), [])
  const later = watch(run, ['free', 'shot'], Math.ceil(hold * 60))
  const free = later.find(e => e.kind === 'free')
  assert.equal(free.by, 'time')
  assert.ok(!later.some(e => e.kind === 'shot' && e.frame < free.frame))
  assert.equal(run.game.towers[2].pin, undefined)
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
  at(late.run, 2)
  assert.deepEqual(watch(late.run, ['pin'], 120), [])
  assert.equal(late.ship.aim, undefined)

  const sold = gunship('standard')
  watch(sold.run, [], 30)
  accept(sold.run, { kind: 'sell', pad: 2 })
  assert.deepEqual(watch(sold.run, ['pin'], 120), [])
  assert.equal(sold.ship.aim, undefined)
})

test('Gunships pick the dearest squad, scale pin caps by wave, and hold off before wave five', () => {
  const { run, ship } = gunship('standard', [1, 2, 0], 15)
  accept(run, train(0, branch))
  const twin = { ...ship }
  run.game.enemies.push(twin)
  Siege.step(run)
  assert.equal(ship.aim.pad, 0)
  assert.ok(twin.aim && twin.aim.pad !== 0)
  assert.deepEqual(watch(gunship('standard', [2], 4).run, ['aiming'], 120), [])

  for (const [wave, limit] of [[9, 1], [15, 2], [25, 3]]) {
    const capped = gunship('standard', [0, 1, 2, 3], wave)
    capped.run.game.enemies.push(...Array.from({ length: 4 }, (_, i) => ({ ...capped.ship, y: capped.ship.y - 24 + i * 12 })))
    let peak = 0
    for (let i = 0; i < 150; i++) {
      Siege.step(capped.run)
      peak = Math.max(peak, capped.run.game.towers.filter(t => t?.pin > 0).length + new Set(capped.run.game.enemies.flatMap(({ aim }) => aim ? [aim.pad] : [])).size)
    }
    assert.equal(peak, limit, `wave ${wave}`)
  }
})

test('a boss barrier pins one squad on Veteran only', () => {
  for (const mode of modes) {
    const run = before(5, mode)
    accept(run, ...everywhere.flatMap(pad => [build(pad), train(pad, 'marksman')]), far, { kind: 'start' })
    run.game.queue = [{ type: 'boss', gap: 1 }]
    const events = play(run)
    assert.ok(events.some(e => e.kind === 'barrier'))
    assert.equal(events.filter(e => e.kind === 'pin').length, mode === 'veteran' ? 1 : 0)
    assert.ok(run.game.towers.every(tower => !('pin' in tower)))
  }
})

test('the nuke waits for the Captain, blocks selling while armed, spares bosses and refunds doomed squads', () => {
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
  titan.hp = 5
  game.enemies.push({ ...game.enemies.find(e => e !== titan), type: 'carrier', hp: 50, maxHp: 50 })
  accept(run, { kind: 'pause' })
  const doomed = Siege.doomed(run), promised = Siege.refund(run)
  assert.equal(doomed.length, 2)
  assert.ok(!doomed.includes(7) && promised > 0)
  const { gold, pops } = game, { merit } = run, ordinary = game.enemies.length - 1
  accept(run, { kind: 'nuke' })
  refuse(run, { kind: 'nuke' }, { kind: 'sell', pad: 0 })
  accept(run, { kind: 'pause' })
  run.hero.cooldown = Infinity
  const events = Siege.step(run)
  assert.deepEqual([run.nuked, game.gold, game.pops, run.merit], [true, gold + promised, pops, merit])
  assert.equal(events.filter(e => e.kind === 'pop' && e.nuke && !e.merit).length, ordinary)
  assert.ok(game.enemies.includes(titan) && titan.barrier === 0 && titan.hp === 1)
  assert.ok(!game.enemies.some(e => e.type === 'drone'))
  assert.deepEqual(doomed.map(pad => game.towers[pad]), [null, null])
})

test('two identical trained squads merge into one that hits 2.25 times as hard', () => {
  const run = before(6)
  const { stats } = Siege.engine('standard')
  accept(run, ...[2, 1, 7, 0, 5].map(build), ...[2, 1, 7].map(pad => train(pad, 'marksman')), train(0, 'gunner'), { kind: 'build', pad: 3, id: 'dart' })
  assert.deepEqual([Siege.partners(run, 2), Siege.partners(run, 5), Siege.partners(run, 3)], [[1], [], []])
  const merge = { kind: 'merge', pad: 2, from: 1 }
  refuse(run, { ...merge, from: 0 }, { ...merge, from: 7 }, { ...merge, from: 2 }, { ...merge, pad: '2' })
  const single = stats(run.game.towers[2], run.game)
  accept(run, { kind: 'aim', pad: 2, id: 'last' }, merge)
  const double = stats(run.game.towers[2], run.game)
  assert.equal(run.game.towers[1], null)
  assert.deepEqual([double.damage, double.sell, double.next], [Math.round(single.damage * 2.25), Math.floor((units.infantry.cost + units.marksman.cost) * 1.5), []])
  assert.deepEqual(Siege.partners(run, 2), [])
  refuse(run, train(2, 'railgun'), merge)
  accept(run, build(1), train(1, 'marksman'), { kind: 'start' })
  assert.deepEqual(Siege.partners(run, 1), [])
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

test('a contract reinforces the wave and pays gold, capped shields, or an upgrade', () => {
  refuse(before(1), { kind: 'contract' })
  for (const [kind, lives] of [['gold', 20], ['shields', 9], ['shields', 19], ['upgrade', 20]]) {
    const run = offering(kind), plain = offering(kind)
    const { pay: { amount }, load, ships } = Siege.contract(run)
    assert.ok(load > 0 && ships.length)
    for (const each of [run, plain]) each.game.lives = lives
    accept(run, { kind: 'contract' }, { kind: 'contract' }, { kind: 'contract' })
    for (const each of [run, plain]) accept(each, { kind: 'start' })
    assert.equal(run.game.waveTotal, plain.game.waveTotal + ships.reduce((sum, { count }) => sum + count, 0))
    refuse(run, { kind: 'contract' })
    for (const each of [run, plain]) { each.game.queue.length = 0; play(each) }
    const gained = [run.game.gold - plain.game.gold, run.game.lives - plain.game.lives, run.salvage - plain.salvage]
    assert.deepEqual(gained, { gold: [amount, 0, 0], shields: [0, Math.min(amount, 20 - lives), 0], upgrade: [0, 0, 1] }[kind])
    assert.deepEqual([run.contract, run.contracts], [false, 1])
  }
})

test('contract Carriers and their drones pay no credits', () => {
  const run = contracted()
  accept(run, ...everywhere.map(build), { kind: 'contract' }, { kind: 'start' })
  assert.ok(run.game.queue.some(ship => ship.unpaid))
  run.game.queue = [{ type: 'carrier', gap: 1e5, unpaid: true }, { type: 'blue', gap: 1 }]
  until(run, r => r.game.enemies[0]?.distanceAlongPath > 100)
  const [ship] = run.game.enemies, { gold } = run.game
  Object.assign(run.hero, { x: ship.x, y: ship.y })
  ship.hp = 1
  const events = until(run, r => !r.game.enemies.length)
  assert.equal(events.filter(e => e.kind === 'pop' && e.type === 'drone').length, 3)
  assert.equal(run.game.gold, gold)
})

test('a tower and a squad in the ring together fire faster', () => {
  const run = before(2)
  accept(run, { kind: 'build', pad: 0, id: 'dart' }, build(1))
  assert.equal(Siege.combined(run), false)
  accept(run, { kind: 'build', pad: 2, id: 'cannon' }, { kind: 'sell', pad: 0 }, build(0))
  at(run, 0)
  const alone = Siege.kit(run).local
  Object.assign(run.hero, { x: 184, y: 270 })
  assert.equal(Siege.combined(run), true)
  assert.ok(Math.abs(Siege.kit(run).local - alone - Forces.combined) < 1e-9)
})

test('towers share sites with Infantry and evolve and master with Alloy discount', () => {
  const run = before(1)
  const { evolutions, upgrades } = Forces.rules('standard')
  for (const [pad, id] of ['dart', 'cannon'].entries()) {
    accept(run, { kind: 'build', pad, id }, { kind: 'upgrade', pad }, { kind: 'upgrade', pad })
    assert.deepEqual(Siege.elite(run, pad), { level: 4, cost: upgrades.evolveCost, open: false, wave: 12 })
  }
  refuse(run, { kind: 'build', pad: 9, id: 'gunner' })
  accept(run, build(9))
  refuse(run, { kind: 'upgrade', pad: 9 }, { kind: 'evolve', pad: 9, path: 'rail' })

  run.game.wave = 12
  for (const [pad, id] of ['dart', 'cannon'].entries()) {
    const [path, other] = Object.keys(evolutions[id])
    accept(run, { kind: 'evolve', pad, path })
    refuse(run, { kind: 'evolve', pad, path: other }, { kind: 'upgrade', pad })
  }
  run.game.wave = 20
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

test('the orbital strike and the barrage charge and fire apart', () => {
  const run = before(6)
  promote(run, 3)
  accept(run, ...everywhere.map(build), { kind: 'start' })
  until(run, r => r.game.pops > 0)
  assert.deepEqual([run.game.charge, run.charge], [run.game.pops, run.game.pops])
  run.game.charge = run.game.weapon.charge
  until(run, r => r.game.enemies[0]?.distanceAlongPath > 100)
  const [{ x, y }] = run.game.enemies
  refuse(run, { kind: 'strike' }, { kind: 'strike', x: -5, y }, { kind: 'strike', x: 880, y: 560 })
  accept(run, { kind: 'pause' }, { kind: 'strike', x, y })
  assert.equal(Siege.canStrike(run), false)
  accept(run, { kind: 'pause' })
  run.charge = 5
  const [blast] = Siege.step(run)
  assert.deepEqual([blast.kind, run.game.strikes], ['strike', 1])
  assert.ok(run.charge >= 5)

  run.charge = run.weapon.charge
  run.game.charge = 7
  at(run, 0)
  until(run, Siege.canBarrage)
  accept(run, { kind: 'barrage' })
  assert.equal(Siege.step(run)[0].kind, 'barrage')
  assert.ok(run.game.charge >= 7 && run.game.strikes === 1)
})

test('medals and map goals track progress and close when the run breaks them', () => {
  const run = Siege.create('standard', 1)
  const states = () => Object.fromEntries(Siege.medals(run).map(({ id, state }) => [id, state]))
  assert.deepEqual(states(), { flawless: 'open', first: 'open', lean: 'open', book: 'open', volunteer: 'open' })
  assert.deepEqual(Siege.goals(run).map(({ id, done }) => [id, done]), [['clear', false], ['shields', true], ['swarms', false]])
  Object.assign(run.game, { phase: 'running', wave: 1 })
  assert.equal(states().volunteer, 'open')
  Object.assign(run.game, { phase: 'won', wave: 30, swarms: 3 })
  Object.assign(run, { contracts: 4, spent: Forces.medals.lean.spend })
  assert.deepEqual([...new Set(Object.values(states()))], ['earned'])
  assert.deepEqual(Siege.goals(run).map(g => g.done), [true, true, true])
  run.game.totalDamage = 1
  Object.assign(run, { retries: 1, spent: run.spent + 1, nuked: true, contracts: 3 })
  assert.deepEqual([...new Set(Object.values(states()))], ['lost'])
  assert.equal(Siege.goals(run)[1].done, false)
})

test('the tally starts empty for every site, resets on rebuild, and counts real damage and kills', () => {
  const run = before(3)
  assert.deepEqual(run.tally, pads.map(() => null))
  accept(run, ...everywhere.map(build), ...everywhere.map(pad => train(pad, units.infantry.next[pad % 5])), far, { kind: 'start' })
  run.hero.cooldown = Infinity
  const events = play(run)
  const rows = run.tally.filter(Boolean)
  assert.equal(rows.reduce((sum, { kills }) => sum + kills, 0), events.filter(e => e.kind === 'pop').length)
  const total = rows.reduce((sum, { damage }) => sum + damage, 0)
  const { enemies, sectors: { vega } } = Forces.rules('standard')
  const flown = Siege.engine('standard').fleet(run.game, 3).reduce((sum, { type, count }) => sum + count * Math.round(enemies[type].hp * vega.hull * vega.reinforcements[3]), 0)
  assert.equal(total, flown)
  const busy = run.tally.findIndex(Boolean)
  accept(run, { kind: 'sell', pad: busy }, build(busy))
  assert.equal(run.tally[busy], null)
  accept(run, { kind: 'start' })
  assert.ok(run.tally.every(row => row === null))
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
    assert.equal(until(run, r => ship.distanceAlongPath > 1200).filter(e => e.kind === 'warp').length, tech.length ? 0 : 1)
  }
})

const chiefs = Forces.chiefs
const homes = Object.fromEntries(maps.flatMap(map =>
  Object.values(Forces.rules().sectors[map].waves).flat().filter(({ chief }) => chief).map(({ chief }) => [chief, map])))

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

test('the Rift Skipper jumps three times, and never while chilled', () => {
  const free = lone('skipper')
  assert.equal(until(free.run, r => !r.game.enemies.length).filter(e => e.kind === 'warp').length, 3)
  const cold = lone('skipper'), warps = []
  while (cold.run.game.enemies.length) {
    Object.assign(cold.ship, { chill: 1, slow: .3 })
    warps.push(...Siege.step(cold.run).filter(e => e.kind === 'warp'))
  }
  assert.deepEqual(warps, [])
})

test('the Storm Warden pins past the usual limit', () => {
  const { run } = lone('warden', { guns: everywhere.map(build) })
  let most = 0
  while (run.game.enemies.length) {
    Siege.step(run)
    most = Math.max(most, run.game.towers.filter(tower => tower.pin > 0).length)
  }
  assert.ok(most > 1)
})

test('the Brood Queen drops drones on the way down and more at the end', () => {
  const { run, ship } = lone('queen', { tough: false })
  until(run, () => ship.distanceAlongPath > 200)
  const drones = []
  while (run.game.enemies.includes(ship)) {
    Object.assign(run.hero, { x: ship.x, y: ship.y, cooldown: 0 })
    ship.hp = Math.min(ship.hp, ship.maxHp * (.76 - drones.length * .25))
    if (drones.length === 3) ship.hp = 1
    const before = run.game.waveTotal
    assert.ok(!Siege.step(run).some(e => e.kind === 'barrier'))
    if (run.game.waveTotal > before) drones.push(run.game.waveTotal - before)
  }
  assert.deepEqual(drones, [5, 5, 5, 6])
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
  assert.ok(!run.game.enemies.includes(a) && pace(b) > calm * 1.7)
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

test('the Warlord sprints early, costs its own shields, and survives a nuke', () => {
  const { run, ship } = lone('warlord')
  const pace = () => { const from = ship.distanceAlongPath; Siege.step(run); return ship.distanceAlongPath - from }
  const calm = pace()
  ship.hp = Math.floor(ship.maxHp * .7)
  assert.ok(pace() > calm * 1.4)
  run.nukes = 1
  accept(run, { kind: 'nuke' })
  Siege.step(run)
  assert.ok(run.game.enemies.includes(ship) && ship.hp < ship.maxHp)
  const { lives } = run.game
  const [leak] = until(run, r => !r.game.enemies.length).filter(e => e.kind === 'leak')
  assert.deepEqual([leak.chief, leak.toll, lives - run.game.lives], ['warlord', 6, 6])
})

test('the Moss Surgeon heals allies while Menders cannot heal a mini-boss, and Iron Golem resists non-piercing hits', () => {
  const { run, ship } = lone('surgeon')
  const ally = { ...ship, chief: undefined, type: 'bulwark', hp: 100, maxHp: 500 }
  const mender = { ...ship, chief: undefined, type: 'mender', hp: 110, maxHp: 110 }
  ship.hp = 100
  run.game.enemies.push(ally, mender)
  for (let i = 0; i < 120; i++) Siege.step(run)
  assert.ok(ally.hp > 100)
  assert.equal(ship.hp, 100)

  const { armor } = Forces.chiefs.golem
  const hit = (...steps) => {
    const g = lone('golem', { guns: [build(2), ...steps.map(id => train(2, id))] })
    const before = g.ship.hp
    until(g.run, () => g.ship.hp < before)
    return before - g.ship.hp
  }
  assert.equal(hit('gunner'), Math.max(1, units.gunner.damage - armor))
  assert.equal(hit('marksman', 'railgun'), units.railgun.damage)
})
