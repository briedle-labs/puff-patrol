const test = require('node:test')
const assert = require('node:assert/strict')
const Siege = require('./siege.js')
const Forces = require('./forces.js')
const Progress = require('./progress.js')
const Game = require('./game.js')
const SiegeSave = require('./siege-save.js')

function memory(entries = {}) {
  const data = new Map(Object.entries(entries))
  return { data, getItem:k => data.get(k) ?? null, setItem:(k,v) => data.set(k,String(v)), removeItem:k => data.delete(k) }
}

function view({ mode, charge:barrage, game, hero, rank, merit, skills, salvage, contract, contracts, nukes, nuked, endless, spent }) {
  const { phase, wave, gold, lives, pops, charge, strikes, swarms, weapon, totalDamage, waveDamage, bestShot, waveBest, tech, towers } = game
  return structuredClone({
    mode, rank, merit, skills, salvage, contract, contracts, nukes, nuked, endless, spent, hero:[hero.x,hero.y],
    barrage, phase, wave, gold, lives, pops, charge, strikes, swarms, weapon, totalDamage, waveDamage, bestShot, waveBest, tech,
    towers:towers.map(t => t && { unit:t.unit, type:t.type, level:t.level, path:t.path, target:t.target, platoon:t.platoon })
  })
}

function accept(session, ...actions) {
  for (const action of actions) assert.equal(session.order(action), true, JSON.stringify(action))
}

function play(session) {
  accept(session,{ kind:'start' })
  while (session.run.game.phase === 'running') session.step()
}

function clear(session, waves = 1) {
  for (let i = 0; i < waves; i++) {
    accept(session,{ kind:'start' })
    session.run.game.queue.length = 0
    while (session.run.game.phase === 'running') session.step()
  }
}

function lose(session) {
  accept(session,{ kind:'start' })
  Object.assign(session.run.game,{ lives:1, queue:[{ type:'titan', gap:1 }] })
  while (session.run.game.phase === 'running') session.step()
  assert.equal(session.run.game.phase,'lost')
}

const build = pad => ({ kind:'build', pad })
const next = Forces.units.infantry.next[0]
const slot = mode => 'xeno-watch:siege-' + mode + ':1'
const elsewhere = mode => {
  const disk = memory()
  const session = SiegeSave.open(mode,disk,1)
  return { disk, session, again:() => SiegeSave.open(mode,disk) }
}

test('a planned defense survives a reload, even with fractional credits or from a paused wave', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  accept(session,build(2),{ kind:'upgrade', pad:2, id:next },{ kind:'aim', pad:2, id:'weakest' },{ kind:'move', x:300, y:341.5 })
  const planned = view(session.run)
  assert.deepEqual(view(SiegeSave.open('standard',disk).run),planned)
  const [key] = disk.data.keys()
  const raw = JSON.parse(disk.getItem(key))
  raw.start.gold += 0.5
  assert.equal(SiegeSave.open('standard',memory({ [key]:JSON.stringify(raw) })).run.game.gold,planned.gold + 0.5)
  accept(session,{ kind:'start' })
  for (let i = 0; i < 300; i++) session.step()
  accept(session,{ kind:'pause' },{ kind:'sell', pad:2 },{ kind:'move', x:20, y:500 })
  const { run } = SiegeSave.open('standard',disk)
  assert.deepEqual(view(run),planned)
  assert.deepEqual([run.game.enemies, run.hero.target, run.paused], [[], null, false])
})

test('a played wave checkpoints exactly what it earned, and reloading with repair never re-heals', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  for (const pad of [0,2,1,5]) session.order(build(pad))
  accept(session,{ kind:'move', x:180, y:250 })
  play(session)
  assert.deepEqual([session.run.game.phase, session.run.game.wave, session.canUndo()], ['ready', 1, false])
  assert.ok(session.run.game.pops > 0 && session.run.merit > 0)
  assert.deepEqual(view(SiegeSave.open('standard',disk).run), view(session.run))
  assert.deepEqual(SiegeSave.summary('standard',disk), { wave:2, won:false })

  session.run.game.lives = 12
  session.run.game.tech = ['repair']
  clear(session)
  const healed = session.run.game.lives
  assert.equal(healed, 13)
  for (let i = 0; i < 3; i++) assert.equal(SiegeSave.open('standard',disk).run.game.lives, healed)
})

test('undo steps back through plans across reloads and collapses consecutive walks', () => {
  const disk = memory()
  let session = SiegeSave.open('standard',disk)
  const states = [view(session.run)]
  assert.equal(session.undo(),false)
  for (const action of [build(2),{ kind:'upgrade', pad:2, id:next },{ kind:'aim', pad:2, id:'last' }]) {
    accept(session,action)
    states.push(view(session.run))
  }
  accept(session,{ kind:'move', x:220, y:260 },{ kind:'move', x:400, y:320 })
  assert.equal(JSON.parse([...disk.data.values()][0]).plan.length, 4)
  states.push(view(session.run))
  while (states.length > 1) {
    assert.deepEqual(view(session.run),states.pop())
    session = SiegeSave.open('standard',disk)
    assert.equal(session.undo(),true)
  }
  assert.deepEqual([session.canUndo(), SiegeSave.summary('standard',disk)], [false, null])
  accept(session,build(2),{ kind:'start' })
  assert.deepEqual([session.canUndo(), session.undo()], [false, false])
})

test('blocked storage and quota errors keep playing in memory and recover when space returns', () => {
  const blocked = SiegeSave.open('standard',null)
  assert.equal(blocked.persistent,false)
  accept(blocked,build(1),build(2))
  blocked.undo()
  lose(blocked)
  assert.equal(blocked.retry(),true)

  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  accept(session,build(1))
  const saved = view(session.run)
  const { setItem } = disk
  disk.setItem = () => { throw new DOMException('Full','QuotaExceededError') }
  accept(session,build(2))
  assert.equal(session.persistent,false)
  assert.deepEqual(view(SiegeSave.open('standard',disk).run),saved)
  disk.setItem = setItem
  accept(session,{ kind:'move', x:10, y:10 })
  assert.equal(session.persistent,true)
  assert.deepEqual(view(SiegeSave.open('standard',disk).run),view(session.run))
})

function saved() {
  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  accept(session,build(2))
  clear(session,2)
  accept(session,{ kind:'move', x:50, y:60 })
  const [[key, text]] = disk.data
  return { key, data:JSON.parse(text), run:session.run }
}

test('damaged saves open a fresh campaign and are left alone until the player acts', () => {
  const { key, data } = saved()
  const start = changes => JSON.stringify({ ...data, start:{ ...data.start, ...changes } })
  const towers = tower => ({ towers:data.start.towers.map((t,pad) => pad === 2 ? tower : t) })
  const damaged = ['','{',JSON.stringify({ plan:data.plan }),
    ...[{ wave:31 },{ nukes:3 },{ gold:-1 },{ lives:0 },{ lives:99 },{ rank:10 },{ skills:['signals'] },{ rank:4, skills:['point'] },
      { rank:4, skills:['signals','signals'] },{ hero:[-5,10] },{ salvage:true },{ wave:8, salvage:'laser' },{ salvage:14 },
      { salvage:13, tech:['split'] },{ tech:['split','split'] },towers(['infantry','first',1]),{ towers:[] },towers('dart'),
      towers(['__proto__']),towers(['infantry','nearest']),towers(['nest']),{ wave:11, ...towers(['nest','first',4]) },
      { wave:12, ...towers(['gunner','first',4]) },{ wave:19, ...towers(['nest','first',5]) },towers(['dart','first',6]),
      { wave:12, ...towers(['dart','first',4]) },{ wave:12, ...towers(['dart','first',4,'quake']) },
      { wave:12, ...towers(['dart','first',5,'volley']) },{ barrage:-1 }].map(start)]
  const untouched = view(Siege.create('standard'))
  for (const text of damaged) {
    const disk = memory({ [key]:text })
    assert.equal(SiegeSave.summary('standard',disk),null,text)
    const session = SiegeSave.open('standard',disk)
    assert.deepEqual(view(session.run),untouched,text)
    assert.equal(disk.data.get(key),text)
  }
})

test('a damaged plan loses only its bad orders, never the waves already cleared', () => {
  const { key, data, run } = saved()
  const good = data.plan[0]
  const junk = [null,{ kind:'start' },{ kind:'__proto__' },{ kind:'build', pad:2 },{ kind:'upgrade', pad:2, id:'nest' },{ kind:'move', x:null, y:3 }]
  const disk = memory({ [key]:JSON.stringify({ ...data, plan:[...junk,good] }) })
  const session = SiegeSave.open('standard',disk)
  assert.deepEqual(view(session.run),view(run))
  assert.deepEqual([session.undo(), session.canUndo()], [true, false])
  assert.deepEqual(SiegeSave.summary('standard',memory({ [key]:JSON.stringify({ ...data, plan:'build' }) })),{ wave:3, won:false })
})

test('saves from before seeds and contracts load with their salvage and nuke', () => {
  const old = (salvage, plan = []) => JSON.stringify({ plan, start:{ rank:2, merit:22, skills:['signals'], hero:[184,270], salvage,
    towers:[['gunner'],null,['mortar','last'],...Array(7).fill(null)], wave:7, gold:90, lives:15, pops:80, charge:3, strikes:1,
    totalDamage:5, waveDamage:0, bestShot:3, waveBest:2 } })
  const load = text => SiegeSave.open('standard',memory({ [slot('standard')]:text })).run
  const waiting = load(old(true))
  assert.deepEqual([waiting.salvage,waiting.game.tech,waiting.game.lives],[2,[],15])
  const claimed = load(old('winter'))
  assert.deepEqual([claimed.salvage,claimed.game.tech],[1,['winter']])
  const none = load(old(null))
  assert.deepEqual([none.salvage,none.nukes,none.game.towers[2].target],[2,1,'last'])
  assert.deepEqual(load(old(true,[{ kind:'tech', id:'scope' }])).game.tech,['scope'])
})

test('platoons, contracts and their undo survive a reload', () => {
  const { disk, session, again } = elsewhere('standard')
  clear(session,2)
  session.run.game.gold = 1e4
  clear(session)
  accept(session,build(2),build(1),...[2,1].map(pad => ({ kind:'upgrade', pad, id:'marksman' })),{ kind:'aim', pad:2, id:'last' })
  const apart = view(session.run)
  accept(session,{ kind:'merge', pad:2, from:1 })
  assert.deepEqual(view(again().run),view(session.run))
  const undone = again()
  assert.equal(undone.undo(),true)
  assert.deepEqual(view(undone.run),apart)

  disk.data.clear()
  while (!Siege.contract(session.run)) clear(session)
  accept(session,{ kind:'contract' })
  assert.equal(again().run.contract,true)
  clear(session)
  assert.deepEqual([again().run.contracts, again().run.contract], [1, false])
})

test('a retry can keep the plan, counts running or lost waves once across reload, and returns the nuke', () => {
  const first = elsewhere('standard')
  const { seed } = first.session.run
  lose(first.session)
  assert.equal(first.session.retry(),true)
  assert.deepEqual([first.again().run.seed, first.again().run.retries], [seed, 1])

  const { session, again } = elsewhere('standard')
  clear(session,5)
  session.run.game.gold = 1e4
  clear(session)
  accept(session,build(2),{ kind:'move', x:500, y:300 })
  const planned = view(session.run)
  accept(session,{ kind:'start' })
  while (!session.run.game.enemies.length) session.step()
  accept(session,{ kind:'nuke' })
  session.step()
  assert.equal(session.retry({ keep:true }),true)
  assert.deepEqual(view(session.run),planned)
  assert.deepEqual([session.run.retries, session.run.nuked, session.canUndo(), again().run.retries], [1, false, true, 1])

  lose(session)
  const reloaded = again()
  assert.equal(reloaded.run.retries,2)
  assert.equal(reloaded.retry(),true)
  assert.deepEqual([reloaded.run.retries, reloaded.run.game.towers.filter(Boolean).length], [2, 0])
  accept(reloaded,build(1))
  reloaded.retry()
  assert.equal(reloaded.run.retries,2)
})

test('restarting deals a new campaign while records and classic stars stay isolated by map and mode', () => {
  const { disk, session } = elsewhere('standard')
  disk.setItem('xeno-watch:records:1',JSON.stringify({ ember:{ stars:2, cleared:34 } }))
  assert.deepEqual(SiegeSave.record('standard',disk,'ember'),{ shields:0, medals:[], cleared:34, stars:2 })
  assert.equal(SiegeSave.record('veteran',disk,'ember').stars,0)
  clear(session,30)
  const best = { shields:20, medals:['flawless','first','lean','book'], cleared:30, stars:2 }
  assert.deepEqual(SiegeSave.summary('standard',disk),{ wave:30, won:true })
  assert.deepEqual(SiegeSave.record('standard',disk),best)
  assert.equal(SiegeSave.record('standard',disk,'bloom').cleared,0)
  const bloom = SiegeSave.open('standard',disk,1,'bloom')
  clear(bloom,30)
  assert.equal(SiegeSave.record('standard',disk,'bloom').cleared,30)
  assert.equal(session.retry(),false)
  session.reset(1)
  assert.deepEqual(SiegeSave.record('standard',disk),best)
  session.run.game.lives = 7
  session.run.game.totalDamage = 13
  clear(session,30)
  assert.deepEqual(SiegeSave.record('standard',disk),best)
  for (const bad of ['{"shields":4}', '{']) {
    assert.deepEqual(SiegeSave.record('standard',memory({ 'xeno-watch:siege-standard-record:1':bad })),{ shields:0, medals:[], cleared:0, stars:0 })
  }
})

test('going back reopens an earlier wave with its plan and tracks falls until cleared', () => {
  const disk = memory()
  const again = () => SiegeSave.open('standard',disk)
  let session = SiegeSave.open('standard',disk,1)
  accept(session,build(2),build(0))
  const starts = {}
  for (let wave = 2; wave <= 7; wave++) {
    if (wave === 6) accept(session,build(5))
    clear(session)
    starts[wave] = view(session.run)
  }
  assert.deepEqual(session.past().waves.map(({ wave }) => wave),[4,5,6])
  lose(session)
  assert.equal(again().past().falls,1)
  assert.equal(session.retry(),true)
  assert.equal(again().past().falls,1)
  lose(session)
  assert.equal(again().past().falls,2)
  assert.equal(session.back(5),true)
  for (const { run, past } of [session,again()]) {
    assert.equal(run.game.towers[5]?.unit,'infantry')
    assert.deepEqual([run.retries, past().falls, past().waves.map(({ wave }) => wave)], [2, 0, [4]])
  }
  assert.equal(session.undo(),true)
  assert.deepEqual(view(session.run),starts[5])
  assert.equal(session.back(3),false)
  assert.equal(session.back(4),true)
  assert.equal(session.run.retries,3)
  lose(session)
  assert.equal(session.retry(),true)
  assert.equal(again().past().falls,1)
  clear(session)
  assert.equal(again().past().falls,0)
})

test('saves without earlier starts load, and damaged ones lose only the way back', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk,1)
  accept(session,build(2))
  clear(session,4)
  const now = view(session.run)
  const [key] = disk.data.keys()
  const saved = JSON.parse(disk.getItem(key))
  const waves = earlier => {
    const opened = SiegeSave.open('standard',memory({ [key]:JSON.stringify({ ...saved, earlier }) }))
    assert.deepEqual(view(opened.run),now)
    return opened.past().waves.map(({ wave }) => wave)
  }
  const [a, b, c] = saved.earlier
  assert.deepEqual(waves(null),[])
  assert.deepEqual(waves([c,{ ...b, start:{ ...b.start, lives:-1 } },a,{ ...a },{ ...a, plan:7 },{ start:saved.start, plan:[] }]),[2,4])
})

const fixtures = require('./siege-save.fixtures.json')

test('campaigns saved when there were ten waves continue where they stood', () => {
  const [standard, veteran, finished] = ['standard','veteran','finished'].map(name => fixtures[name])
  for (const [mode, entries, wave] of [['standard',standard,6],['veteran',veteran,8]]) {
    const { start, plan, earlier } = JSON.parse(entries[slot(mode)])
    const disk = memory(entries)
    assert.deepEqual(SiegeSave.summary(mode,disk),{ wave, won:false })
    const session = SiegeSave.open(mode,disk), { run } = session
    assert.deepEqual([run.game.phase,run.game.lives,run.seed,run.nukes],['ready',start.lives,start.seed,1])
    assert.deepEqual([run.rank,run.skills,session.past().waves.length],[start.rank,start.skills,earlier.length])
    assert.ok(SiegeSave.worth(run) >= Forces.typical[mode][wave - 1] - 15)
    assert.equal(SiegeSave.open(mode,disk).run.game.gold,run.game.gold)
    clear(session,30 - run.game.wave)
    assert.equal(session.run.game.phase,'won')
  }
  const disk = memory(finished)
  const session = SiegeSave.open('standard',disk)
  assert.deepEqual([session.run.game.phase,session.run.game.wave],['ready',10])
  assert.equal(SiegeSave.record('standard',disk).cleared,10)
})

test('each map keeps its own campaign and record, and Vega Rift keeps its old names', () => {
  const disk = memory()
  for (const [i, map] of Object.keys(Forces.maps).entries()) {
    const session = SiegeSave.open('standard',disk,1,map)
    accept(session,build(i))
    clear(session,i + 1)
    assert.deepEqual(SiegeSave.summary('standard',disk,map),{ wave:i + 2, won:false })
    assert.equal(SiegeSave.open('standard',disk,undefined,map).run.game.sector,map)
  }
  assert.deepEqual([...disk.data.keys()],['xeno-watch:siege-standard:1','xeno-watch:siege-standard-bloom:1','xeno-watch:siege-standard-ember:1'])
})

test('elite squads, evolved towers, skills, and both charges survive reload, undo and retry', () => {
  const { session, again } = elsewhere('veteran')
  clear(session,20)
  session.run.game.gold = 1e5
  Object.assign(session.run,{ charge:3, rank:2, merit:Siege.ranks[2].merit })
  session.run.game.charge = 5
  clear(session)
  const weapon = Forces.units[next].next[0]
  accept(session,{ kind:'skill', id:'signals' },build(2),{ kind:'upgrade', pad:2, id:next },...Array(3).fill({ kind:'upgrade', pad:2, id:weapon }),
    { kind:'build', pad:3, id:'cannon' },{ kind:'upgrade', pad:3 },{ kind:'upgrade', pad:3 },{ kind:'evolve', pad:3, path:'siege' },{ kind:'aim', pad:3, id:'weakest' })
  const planned = view(session.run)
  assert.deepEqual([planned.charge, planned.barrage, again().run.skills, again().run.game.towers[2].level, again().run.game.towers[3].path], [5, 3, ['signals'], 5, 'siege'])
  const undone = again()
  undone.undo()
  undone.undo()
  assert.deepEqual(undone.run.game.towers[3],{ type:'cannon', level:3, cooldown:0 })
  assert.equal(undone.retry(),true)
  assert.deepEqual(undone.run.skills,[])
})

test('endless rounds resume, retry and raise the record without another win', () => {
  const { disk, session, again } = elsewhere('standard')
  clear(session,30)
  const won = SiegeSave.record('standard',disk)
  accept(session,{ kind:'endless' })
  assert.deepEqual([again().run.game.phase, again().run.endless, SiegeSave.summary('standard',disk)], ['ready', true, { wave:31, won:false }])
  lose(session)
  assert.equal(session.retry(),true)
  clear(session,3)
  assert.deepEqual([again().run.game.wave, SiegeSave.record('standard',disk)], [33, { ...won, cleared:33 }])
})

const classicRun = 'xeno-watch:run:1'

function original(maps) {
  const disk = memory()
  const progress = Progress.create(() => disk,'xeno-watch')
  for (const [map, wave] of Object.entries(maps)) {
    const game = Game.newGame(map)
    game.wave = wave
    for (const id of ['split','nova','scope'].slice(0,Math.floor(Math.min(wave,9) / 3))) assert.ok(Game.discover(game,id))
    game.gold = 1e5
    Game.build(game,2,'dart')
    Game.build(game,5,'storm')
    Game.aim(game,5,'last')
    for (const pad of [2,5]) for (let i = 0; i < 2; i++) Game.upgrade(game,pad)
    if (wave >= 12) Game.evolve(game,2,'rail')
    if (wave >= 20) Game.upgrade(game,2)
    Object.assign(game,{ gold:321, lives:13, pops:200, bestShot:6, waveBest:2, charge:4, swarms:Math.min(2,wave), strikes:5, totalDamage:7 })
    progress.checkpoint(game)
  }
  return disk
}

test('a game from the original campaign opens at its map and wave with everything it had', () => {
  for (const [map, wave] of [['bloom',13],['vega',33]]) {
    const disk = original({ [map]:wave })
    const kept = disk.getItem(classicRun)
    assert.deepEqual(SiegeSave.games('standard',disk,map),[{ game:'classic', wave:wave + 1, won:false }])
    assert.deepEqual(SiegeSave.games('veteran',disk,map),[])
    const open = () => SiegeSave.open('standard',disk,undefined,map,'classic')
    const session = open(), { run } = session, { game } = run
    assert.deepEqual([game.sector,game.wave,game.gold,game.lives,run.endless], [map,wave,321,13,wave > 30])
    assert.equal(game.weapon.radius,165)
    assert.ok(run.rank > 0)
    assert.equal(game.towers[2].path,'rail')
    assert.equal(game.towers[5].target,'last')
    accept(session,build(0))
    clear(session)
    assert.deepEqual(view(open().run),view(session.run))
    assert.equal(disk.getItem(classicRun),kept)
  }
})

test('an original game and a hero campaign on one map both stay on offer', () => {
  const disk = original({ vega:8, ember:2 })
  for (const [key, text] of Object.entries(fixtures.standard)) disk.setItem(key,text)
  assert.deepEqual(SiegeSave.games('standard',disk),[{ game:'campaign', wave:6, won:false },{ game:'classic', wave:9, won:false }])
  const classic = SiegeSave.open('standard',disk,undefined,'vega','classic')
  classic.reset()
  assert.deepEqual(SiegeSave.games('standard',disk).map(({ game }) => game),['campaign'])
  assert.deepEqual(SiegeSave.games('standard',null),[])
})

test('games saved by the first release open on every map with everything they had', () => {
  for (const { mode, map, entries } of fixtures.release) {
    const disk = memory(entries)
    const { start, plan, earlier } = JSON.parse(entries[SiegeSave.slot(mode,map)])
    const session = SiegeSave.open(mode,disk,undefined,map)
    const { run } = session, { game } = run
    assert.deepEqual([game.phase,game.sector,game.wave,game.lives,run.seed,run.rank,run.nukes],['ready',map,start.wave,start.lives,start.seed,start.rank,start.nukes])
    assert.deepEqual([session.past().waves.length,run.charge,game.charge],[earlier.length,start.barrage,start.charge])
    while (session.canUndo()) session.undo()
    assert.deepEqual([session.run.game.gold,session.run.game.tech],[start.gold,start.tech])
  }
})

test('a plan saved when squads were cheaper keeps every purchase across reload and undo', () => {
  const storage = memory({ 'xeno-watch:siege-standard:1':'{"start":{"rank":2,"merit":35,"skills":["marksman"],"hero":[47.49999999999993,175],"salvage":0,"tech":[],"towers":[["gunner"],["science"],null,null,null,["infantry"],null,null,null,null],"wave":3,"gold":133,"lives":20,"pops":49,"charge":5,"strikes":3,"totalDamage":0,"waveDamage":0,"bestShot":1,"waveBest":0,"retries":0,"contracts":0,"spent":235,"nuked":false,"seed":113},"plan":[{"kind":"upgrade","pad":5,"id":"marksman"},{"kind":"build","pad":8}]}' })
  const save = SiegeSave.open('standard',storage)
  assert.deepEqual([5,8].map(pad => save.run.game.towers[pad]?.unit),['marksman','infantry'])
  assert.ok(save.run.game.gold >= 0)
  const { gold } = save.run.game
  assert.ok(save.undo() && save.order({ kind:'build', pad:8 }))
  assert.equal(save.run.game.gold,gold)
})

const ruined = { rank:3, merit:120, skills:['signals'], hero:[184,270], salvage:0, tech:[], wave:14, gold:900, lives:20, pops:300, charge:0, strikes:0,
  totalDamage:0, waveDamage:0, bestShot:0, waveBest:0, retries:0, contracts:0, spent:900, swarms:0, barrage:0, nuked:true, seed:3, nukes:1,
  towers:[null,null,['cannon','weakest',4,'quake'],null,null,null,null,null,null,null] }

test('what a nuke destroyed can still be rebuilt after the wave and a reload', () => {
  const key = slot('standard'), start = { ...ruined, wave:6, lives:20 , towers:[['dart','last',3],['tesla'],['cannon','first',3],null,null,null,null,null,null,null] }
  const storage = memory({ [key]:JSON.stringify({ start, plan:[] }) })
  const session = SiegeSave.open('standard',storage)
  accept(session,{ kind:'start' })
  while (!session.run.game.enemies.length) session.step()
  accept(session,{ kind:'nuke' })
  session.step()
  const lost = structuredClone(session.run.ruins)
  assert.equal(lost?.length,2)
  assert.ok(lost.every(({ pad, level }) => session.run.game.towers[pad] === null && level === 3))
  session.run.game.lives = 20
  session.run.game.queue.length = 0
  session.run.game.enemies.length = 0
  while (session.run.game.phase === 'running') session.step()
  assert.equal(session.run.game.phase,'ready')
  assert.deepEqual(SiegeSave.open('standard',storage).run.ruins,lost)
})

test('a list of ruins follows building, undo and retry, and damage to it costs only itself', () => {
  const ruins = [[5,'gunner','first',1],[1,'cannon','weakest',4,'quake'],[2,'infantry'],[99,'infantry'],[6,'nonsense'],'junk']
  const storage = memory({ [slot('standard')]:JSON.stringify({ start:{ ...ruined, ruins }, plan:[] }) })
  const session = SiegeSave.open('standard',storage)
  const again = () => SiegeSave.open('standard',storage).run.ruins
  const lost = [{ pad:5, unit:'gunner', type:'dart', level:2, platoon:true }, { pad:1, type:'cannon', level:4, path:'quake', target:'weakest' }]
  assert.deepEqual(session.run.ruins,lost)
  accept(session,{ kind:'build', pad:5, id:'dart' })
  assert.deepEqual(again(),lost.slice(1))
  assert.ok(session.undo())
  assert.deepEqual(session.run.ruins,lost)
  accept(session,{ kind:'start' })
  assert.ok(session.retry())
  assert.deepEqual(again(),lost)
  assert.deepEqual(SiegeSave.open('standard',memory({ [slot('standard')]:JSON.stringify({ start:{ ...ruined, ruins:7 }, plan:[] }) })).run.game.wave,14)
})
