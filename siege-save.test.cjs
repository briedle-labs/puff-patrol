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

test('a planned defense survives a reload, even from the middle of a paused wave', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  const unspent = session.run.game.gold
  accept(session,build(2),{ kind:'upgrade', pad:2, id:next },
    { kind:'aim', pad:2, id:'weakest' },{ kind:'move', x:300, y:341.5 })
  const planned = view(session.run)
  assert.ok(planned.gold < unspent)
  assert.deepEqual(view(SiegeSave.open('standard',disk).run),planned)

  accept(session,{ kind:'start' })
  for (let i = 0; i < 300; i++) session.step()
  accept(session,{ kind:'pause' },{ kind:'sell', pad:2 },{ kind:'move', x:20, y:500 })
  const { run } = SiegeSave.open('standard',disk)
  assert.deepEqual(view(run),planned)
  assert.deepEqual(run.game.enemies,[])
  assert.equal(run.hero.target,null)
  assert.equal(run.paused,false)
})

test('a played wave checkpoints exactly what it earned', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  for (const pad of [0,2,1,5]) session.order(build(pad))
  accept(session,{ kind:'move', x:180, y:250 })
  play(session)
  assert.equal(session.run.game.phase,'ready')
  assert.equal(session.run.game.wave,1)
  assert.ok(session.run.game.pops > 0)
  assert.ok(session.run.merit > 0)
  assert.equal(session.canUndo(),false)
  const earned = view(session.run)
  assert.deepEqual(view(SiegeSave.open('standard',disk).run),earned)
  assert.deepEqual(view(SiegeSave.open('standard',disk).run),earned)
  assert.deepEqual(SiegeSave.summary('standard',disk),{ wave:2, won:false })
})

test('after a loss, reopening keeps the plan and retry returns the credits', () => {
  const disk = memory()
  const session = SiegeSave.open('veteran',disk)
  accept(session,build(3))
  clear(session)
  const unspent = view(session.run)
  accept(session,build(7),{ kind:'move', x:880, y:20 })
  const planned = view(session.run)
  lose(session)

  const reopened = SiegeSave.open('veteran',disk)
  assert.deepEqual(view(reopened.run),planned)
  for (const s of [session,reopened]) {
    assert.equal(s.retry(),true)
    assert.deepEqual(view(s.run),unspent)
    assert.equal(s.canUndo(),false)
  }
  assert.deepEqual(view(SiegeSave.open('veteran',disk).run),unspent)
})

test('undo steps back through accepted plans, including after a reload', () => {
  const disk = memory()
  let session = SiegeSave.open('standard',disk)
  const states = [view(session.run)]
  assert.equal(session.undo(),false)
  for (const action of [build(2),{ kind:'upgrade', pad:2, id:next },{ kind:'aim', pad:2, id:'last' },
    { kind:'move', x:100, y:100 },{ kind:'sell', pad:2 }]) {
    accept(session,action)
    states.push(view(session.run))
  }
  assert.equal(session.order(build(-1)),false)
  assert.equal(session.order({ kind:'upgrade', pad:0, id:next }),false)
  while (states.length > 1) {
    assert.deepEqual(view(session.run),states.pop())
    session = SiegeSave.open('standard',disk)
    assert.equal(session.undo(),true)
  }
  assert.deepEqual(view(session.run),states[0])
  assert.equal(session.canUndo(),false)
  assert.equal(SiegeSave.summary('standard',disk),null)

  accept(session,build(2),{ kind:'start' })
  assert.equal(session.canUndo(),false)
  assert.equal(session.undo(),false)
  assert.equal(session.run.game.phase,'running')
})

test('one undo takes back a whole walk, leaving the previous build in place', () => {
  for (const mode of Object.keys(Forces.modes)) {
    const disk = memory()
    const session = SiegeSave.open(mode,disk)
    accept(session,build(2))
    const built = view(session.run)
    for (let i = 1; i <= 10; i++) accept(session,{ kind:'move', x:200 + i * 20, y:260 + i * 6 })
    assert.equal(session.order({ kind:'move', x:-5, y:260 }),false)
    assert.equal(JSON.parse([...disk.data.values()][0]).plan.length,2)
    const reopened = SiegeSave.open(mode,disk)
    assert.deepEqual(view(reopened.run).hero,[400,320])
    assert.equal(reopened.run.hero.target,null)
    assert.equal(reopened.undo(),true)
    assert.deepEqual(view(reopened.run),built)
    assert.equal(reopened.undo(),true)
    assert.equal(reopened.canUndo(),false)
  }
})

test('promotions and doctrines carry over, and a retry takes back only the new choice', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  accept(session,{ kind:'start' })
  Object.assign(session.run,{ rank:4, merit:Siege.ranks[4].merit })
  session.run.game.queue.length = 0
  while (session.run.game.phase === 'running') session.step()
  accept(session,{ kind:'skill', id:'signals' })
  clear(session)
  assert.deepEqual(session.run.skills,['signals'])
  accept(session,{ kind:'skill', id:'order' })
  const reopened = SiegeSave.open('standard',disk)
  assert.deepEqual(view(reopened.run),view(session.run))
  assert.deepEqual(Siege.kit(reopened.run),Siege.kit(session.run))
  assert.deepEqual(reopened.run.skills,['signals','order'])
  assert.equal(reopened.run.weapon.radius,Siege.kit(reopened.run).strike.radius)
  reopened.retry()
  assert.deepEqual(reopened.run.skills,['signals'])
  assert.equal(reopened.run.weapon.radius,Siege.kit(reopened.run).strike.radius)
  assert.deepEqual(Siege.choices(reopened.run),Siege.tiers[1])
})

test('salvage is offered until claimed and can only be claimed once', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  clear(session,6)
  accept(session,{ kind:'start' })
  session.run.salvage = 1
  session.run.game.queue.length = 0
  while (session.run.game.phase === 'running') session.step()
  assert.equal(SiegeSave.open('standard',disk).run.salvage,1)

  const [first, second] = Siege.salvageChoices(session.run)
  accept(session,{ kind:'tech', id:first })
  for (const wave of [7,8]) {
    const reopened = SiegeSave.open('standard',disk)
    assert.equal(reopened.run.game.wave,wave)
    assert.deepEqual(reopened.run.game.tech,[first])
    assert.equal(reopened.run.salvage,0)
    assert.equal(reopened.order({ kind:'tech', id:second }),false)
    if (wave === 7) clear(session)
  }
})

test('advanced soldiers keep their orders and the wave five grant is paid once', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  accept(session,build(2))
  clear(session,Forces.rules('standard').upgrades.evolveAfter)
  accept(session,{ kind:'upgrade', pad:2, id:next },{ kind:'upgrade', pad:2, id:Forces.units[next].next[0] },
    { kind:'aim', pad:2, id:'last' })
  clear(session)
  const earned = view(session.run)
  assert.equal(earned.towers[2].level,3)
  assert.equal(earned.towers[2].target,'last')
  assert.deepEqual(view(SiegeSave.open('standard',disk).run),earned)
})

test('a victory reopens as a victory until the player starts over', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  accept(session,build(2))
  clear(session,Forces.waves().length)
  assert.equal(session.run.game.phase,'won')
  assert.deepEqual(SiegeSave.summary('standard',disk),{ wave:30, won:true })
  const reopened = SiegeSave.open('standard',disk)
  assert.deepEqual(view(reopened.run),view(session.run))
  assert.equal(reopened.order(build(3)),false)
  assert.equal(reopened.retry(),false)
  assert.equal(reopened.run.game.phase,'won')
  reopened.reset()
  assert.deepEqual(view(reopened.run),view(Siege.create('standard')))
  assert.equal(SiegeSave.summary('standard',disk),null)
  accept(reopened,build(2),{ kind:'start' })
})

test('each difficulty and the Classic campaign keep separate saves', () => {
  const disk = memory({ 'xeno-watch:records:1':'{"vega":{"stars":3,"cleared":30}}' })
  const classic = Progress.create(() => disk,'xeno-watch')
  const defense = Game.newGame('vega')
  classic.checkpoint(defense)
  Game.build(defense,2,'cannon')
  classic.save(defense)
  const before = new Map(disk.data)

  const standard = SiegeSave.open('standard',disk)
  const veteran = SiegeSave.open('veteran',disk)
  accept(standard,build(1))
  clear(standard,2)
  accept(veteran,build(4))
  assert.deepEqual(SiegeSave.summary('standard',disk),{ wave:3, won:false })
  assert.deepEqual(SiegeSave.summary('veteran',disk),{ wave:1, won:false })
  standard.reset()
  assert.equal(SiegeSave.summary('standard',disk),null)
  assert.deepEqual(view(SiegeSave.open('veteran',disk).run),view(veteran.run))
  veteran.reset()
  assert.deepEqual(disk.data,before)
  assert.equal(Progress.create(() => disk,'xeno-watch').load().towers[2].type,'cannon')
})

test('without storage the campaign still plays, undoes and retries', () => {
  const blocked = () => { throw new Error('Storage disabled') }
  for (const disk of [null,{ getItem:blocked, setItem:blocked, removeItem:blocked }]) {
    assert.equal(SiegeSave.summary('standard',disk),null)
    const session = SiegeSave.open('standard',disk)
    assert.equal(session.persistent,false)
    const { gold } = session.run.game
    accept(session,build(1),build(2))
    session.undo()
    assert.deepEqual(session.run.game.towers.map(Boolean).indexOf(true),1)
    lose(session)
    assert.equal(session.retry(),true)
    assert.equal(session.run.game.gold,gold)
    clear(session)
    session.reset()
    assert.equal(session.run.game.wave,0)
    assert.equal(session.persistent,false)
  }
})

test('a full disk is reported, keeps the last good save and recovers', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  assert.equal(session.persistent,true)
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
  const damaged = ['','{','null','[]','7','{}',JSON.stringify({ plan:data.plan }),
    ...[{ wave:-1 },{ wave:31 },{ wave:'2' },{ nukes:3 },{ nukes:'1' },{ nukes:.5 },{ wave:1.5 },{ gold:null },{ gold:'90' },{ gold:-1 },{ lives:0 },{ lives:99 },{ merit:-4 },
      { rank:10 },{ rank:.5 },{ rank:'0' },{ skills:null },{ skills:['signals'] },{ rank:2, skills:['point'] },
      { rank:2, skills:['signals','signals'] },{ hero:null },{ hero:[1] },{ hero:[-5,10] },{ hero:['1',2] },
      { salvage:true },{ salvage:'split' },{ wave:8, salvage:'laser' },{ wave:8, salvage:{} },{ salvage:-1 },{ salvage:.5 },{ salvage:14 },
      { tech:'split' },{ tech:['laser'] },{ tech:['split','split'] },{ salvage:13, tech:['split'] },towers(['infantry','first',1]),
      { towers:null },{ towers:[] },towers('dart'),towers(['__proto__']),towers(['toString']),towers([['infantry']]),
      towers(['infantry','nearest']),towers(['nest']),towers(['gunner','first',4]),{ wave:11, ...towers(['nest','first',4]) },towers(['dart']),towers(['dart','first',6]),towers(['dart','first',4,'volley']),{ wave:12, ...towers(['dart','first',4]) },{ wave:12, ...towers(['dart','first',4,'quake']) },{ wave:12, ...towers(['dart','first',3,'volley']) },{ wave:12, ...towers(['dart','first',5,'volley']) },{ barrage:-1 },{ wave:19, ...towers(['nest','first',5]) },{ wave:25, ...towers(['nest','first',6]) },towers({})].map(start)]
  const untouched = view(Siege.create('standard'))
  for (const text of damaged) {
    const disk = memory({ [key]:text })
    assert.equal(SiegeSave.summary('standard',disk),null,text)
    const session = SiegeSave.open('standard',disk)
    assert.deepEqual(view(session.run),untouched,text)
    assert.equal(disk.data.get(key),text)
    accept(session,build(0))
    assert.deepEqual(view(SiegeSave.open('standard',disk).run),view(session.run))
  }
})

test('a damaged plan loses only its bad orders, never the waves already cleared', () => {
  const { key, data, run } = saved()
  const good = data.plan[0]
  const junk = [null,7,'build',{},{ kind:'start' },{ kind:'pause' },{ kind:'barrage' },{ kind:'intercept' },{ kind:'__proto__' },
    { kind:'build', pad:2 },{ kind:'build', pad:'3' },{ kind:'build', pad:99 },{ kind:'upgrade', pad:2, id:'__proto__' },
    { kind:'upgrade', pad:2, id:'nest' },{ kind:'aim', pad:2, id:'toString' },{ kind:'move', x:null, y:3 },
    { kind:'skill', id:'signals' },{ kind:'tech', id:'split' }]
  for (const plan of [[...junk,good],[good,...junk]]) {
    const disk = memory({ [key]:JSON.stringify({ ...data, plan }) })
    const session = SiegeSave.open('standard',disk)
    assert.deepEqual(view(session.run),view(run))
    assert.equal(session.undo(),true)
    assert.equal(session.canUndo(),false)
  }
  const disk = memory({ [key]:JSON.stringify({ ...data, plan:'build' }) })
  assert.deepEqual(SiegeSave.summary('standard',disk),{ wave:3, won:false })
})

test('fractional credits from a balance change do not cost the player a campaign', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk)
  accept(session,{ kind:'start' })
  session.run.game.gold += 2.5
  session.run.game.queue.length = 0
  while (session.run.game.phase === 'running') session.step()
  const earned = view(session.run)
  assert.deepEqual(view(SiegeSave.open('standard',disk).run),earned)
  assert.equal(session.retry(),true)
  assert.deepEqual(view(session.run),earned)
})

test('a full late campaign saves in under four kilobytes, two without the way back', () => {
  const disk = memory()
  const session = SiegeSave.open('veteran',disk)
  clear(session,8)
  session.run.game.gold = 1e6
  for (const pad of session.run.game.towers.keys()) {
    accept(session,build(pad),{ kind:'upgrade', pad, id:next },
      { kind:'upgrade', pad, id:Forces.units[next].next[0] },{ kind:'aim', pad, id:'last' })
  }
  clear(session)
  accept(session,{ kind:'move', x:400, y:400 })
  const [text] = disk.data.values()
  const { start, plan } = JSON.parse(text)
  const current = JSON.stringify({ start, plan })
  assert.ok(text.length < 4096,`${text.length} characters`)
  assert.ok(current.length < 2048,`${current.length} characters`)
})

const slot = mode => 'xeno-watch:siege-' + mode + ':1'
const elsewhere = mode => {
  const disk = memory()
  const session = SiegeSave.open(mode,disk,1)
  return { disk, session, again:() => SiegeSave.open(mode,disk) }
}

test('saves from before seeds and contracts load with their salvage', () => {
  const old = (salvage, plan = [], wave = 7) => JSON.stringify({ plan, start:{ rank:2, merit:22, skills:['signals'], hero:[184,270], salvage,
    towers:[['gunner'],null,['mortar','last'],...Array(7).fill(null)], wave, gold:90, lives:15, pops:80, charge:3, strikes:1,
    totalDamage:5, waveDamage:0, bestShot:3, waveBest:2 } })
  for (const mode of Object.keys(Forces.modes)) {
    const load = text => SiegeSave.open(mode,memory({ [slot(mode)]:text })).run
    const waiting = load(old(true))
    assert.deepEqual([waiting.salvage,waiting.game.tech,waiting.game.lives],[2,[],15],'the prize and a missed draft')
    assert.equal(Siege.salvageChoices(waiting).length,3)
    const claimed = load(old('winter'))
    assert.deepEqual([claimed.salvage,claimed.game.tech],[1,['winter']])
    const none = load(old(null))
    assert.deepEqual([none.salvage,none.game.tech,none.nuked,none.retries,none.spent],[2,[],false,0,0])
    assert.equal(none.nukes,1,'the nuke it had not used')
    assert.equal(none.game.towers[2].target,'last')
    assert.deepEqual(load(old(true,[{ kind:'tech', id:'scope' }])).game.tech,['scope'])
  }
})

test('platoons, contracts and their undo survive a reload', () => {
  for (const target of [undefined,'last']) {
    const { disk, session, again } = elsewhere('standard')
    clear(session,2)
    session.run.game.gold = 1e4
    clear(session)
    accept(session,build(2),build(1),...[2,1].map(pad => ({ kind:'upgrade', pad, id:'marksman' })))
    if (target) accept(session,{ kind:'aim', pad:2, id:target })
    const apart = view(session.run)
    accept(session,{ kind:'merge', pad:2, from:1 })
    const merged = view(session.run)
    assert.deepEqual(view(again().run),merged)
    const undone = again()
    assert.equal(undone.undo(),true)
    assert.deepEqual(view(undone.run),apart)

    disk.data.clear()
    while (!Siege.contract(session.run)) clear(session)
    const { salvage, game:{ gold, wave } } = session.run
    const { kind, amount } = Siege.contract(session.run).pay
    assert.ok(Siege.contract(session.run))
    accept(session,{ kind:'contract' })
    const reopened = again()
    assert.deepEqual(view(reopened.run),view(session.run))
    assert.equal(reopened.run.contract,true)
    assert.deepEqual(reopened.run.game.towers[2],{ unit:'marksman', type:'dart', level:2, cooldown:0, ...(target && { target }), platoon:true })
    clear(session)
    const { run } = again()
    if (kind === 'upgrade') assert.ok(run.salvage > salvage)
    if (kind === 'gold') assert.ok(run.game.gold >= gold + amount,wave + '')
    assert.equal(again().run.contracts,1)
    assert.equal(again().run.contract,false)
  }
})

test('repair bots give back a share of the lost shields once and one a wave, however often the save is opened', () => {
  const { session, again } = elsewhere('standard')
  clear(session,2)
  session.run.game.lives = 9
  session.run.salvage = 1
  clear(session)
  while (!Siege.salvageChoices(session.run).includes('repair')) session.run.seed++
  accept(session,{ kind:'tech', id:'repair' })
  const { lives } = session.run.game
  assert.equal(lives,9 + Math.ceil(11 * .3))
  clear(session)
  assert.equal(again().run.game.lives,lives + 1)
  assert.deepEqual(view(again().run),view(session.run))
})

test('a retry can keep the plan, counts either way and returns the nuke', () => {
  const { session, again } = elsewhere('standard')
  clear(session,5)
  session.run.game.gold = 1e4
  clear(session)
  accept(session,build(2),{ kind:'move', x:500, y:300 })
  const planned = view(session.run)
  assert.equal(planned.nukes,1)
  accept(session,{ kind:'start' })
  while (!session.run.game.enemies.length) session.step()
  accept(session,{ kind:'nuke' })
  session.step()
  assert.equal(session.run.nuked,true)
  assert.equal(session.retry({ keep:true }),true)
  assert.deepEqual(view(session.run),planned)
  assert.deepEqual([session.run.retries,session.run.nuked,session.canUndo()],[1,false,true])
  assert.equal(again().run.retries,1)

  lose(session)
  assert.equal(session.retry(),true)
  assert.equal(session.run.retries,2)
  assert.deepEqual(session.run.game.towers.filter(Boolean),[])
  accept(session,build(1))
  session.retry()
  assert.equal(session.run.retries,2,'clearing a plan before launch retries nothing')
})

test('a retried first wave keeps its seed and its count through a reload', () => {
  const { session, again } = elsewhere('veteran')
  lose(session)
  session.retry()
  const { run } = again()
  assert.deepEqual([run.seed,run.retries],[1,1])
})

test('reloading after a loss counts as a retry, once', () => {
  const { session, again } = elsewhere('standard')
  clear(session,2)
  lose(session)
  assert.equal(again().run.retries,1)
  assert.equal(Siege.medals(session.run).find(({ id }) => id === 'first').state,'lost')
  session.retry()
  assert.equal(again().run.retries,1)
})

test('restarting deals a new campaign and the record outlives it', () => {
  const { disk, session } = elsewhere('standard')
  assert.deepEqual(SiegeSave.record('standard',disk),{ shields:0, medals:[], cleared:0, stars:0 })
  clear(session,30)
  assert.equal(session.run.game.phase,'won')
  const best = { shields:20, medals:['flawless','first','lean','book'], cleared:30, stars:2 }
  assert.deepEqual(SiegeSave.record('standard',disk),best)
  assert.deepEqual(SiegeSave.record('veteran',disk),{ shields:0, medals:[], cleared:0, stars:0 })
  session.reset()
  assert.notEqual(session.run.seed,1)
  assert.deepEqual(SiegeSave.record('standard',disk),best)
  session.reset(1)
  session.run.game.lives = 7
  session.run.game.totalDamage = 13
  clear(session,30)
  assert.deepEqual(SiegeSave.record('standard',disk),best,'a worse win takes nothing away')
  for (const text of ['','null','{}','{"shields":"9","medals":[]}','{"shields":4}']) {
    assert.deepEqual(SiegeSave.record('standard',memory({ 'xeno-watch:siege-standard-record:1':text })),{ shields:0, medals:[], cleared:0, stars:0 })
  }
  assert.deepEqual(SiegeSave.record('standard',null),{ shields:0, medals:[], cleared:0, stars:0 })
})

test('going back reopens an earlier wave exactly as it began, as one retry, even after a reload', () => {
  const disk = memory()
  const again = () => SiegeSave.open('standard',disk)
  let session = SiegeSave.open('standard',disk,1)
  accept(session,build(2),build(0))
  const starts = {}
  for (let wave = 2; wave <= 7; wave++) {
    clear(session)
    starts[wave] = view(session.run)
    if (wave === 6) accept(session,build(5),{ kind:'aim', pad:2, id:'last' })
  }
  assert.deepEqual(session.past().waves.map(({ wave }) => wave),[4,5,6])
  assert.deepEqual(again().past(),session.past())
  lose(session)
  assert.equal(session.past().falls,1)

  session = again()
  assert.deepEqual([session.past().falls,session.run.retries],[1,1])
  assert.equal(session.back(3),false)
  assert.equal(session.back(7),false)
  assert.deepEqual(view(session.run),starts[7],'a refused way back changes nothing')
  assert.equal(session.back(5),true)
  for (const { run, past } of [session,again()]) {
    assert.deepEqual(view(run),starts[5])
    assert.equal(run.retries,2,'one for the loss before the reload and one for going back')
    assert.deepEqual([past().falls,past().waves.map(({ wave }) => wave)],[0,[4]])
  }
  clear(session)
  assert.deepEqual(again().past().waves.map(({ wave }) => wave),[4,5])
})

test('going back brings the plan that wave was played with, and undo takes it apart', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk,1)
  accept(session,build(2))
  clear(session,2)
  const bare = view(session.run)
  accept(session,build(0),{ kind:'move', x:500, y:300 })
  const planned = view(session.run)
  clear(session,2)
  assert.equal(session.back(3),true)
  const reopened = SiegeSave.open('standard',disk)
  for (const { run } of [session,reopened]) assert.deepEqual(view(run),planned)
  assert.deepEqual([reopened.undo(),reopened.undo(),reopened.canUndo()],[true,true,false])
  assert.deepEqual(view(reopened.run),bare)
})

test('going back straight from a loss is one retry, and it returns the nuke, upgrades and contracts', () => {
  const disk = memory()
  const session = SiegeSave.open('standard',disk,1)
  accept(session,build(2))
  clear(session,5)
  Object.assign(session.run,{ salvage:1, contracts:1 })
  clear(session)
  accept(session,{ kind:'tech', id:Siege.salvageChoices(session.run)[0] })
  const before = view(session.run)
  accept(session,{ kind:'start' })
  while (!Siege.canNuke(session.run)) session.step()
  accept(session,{ kind:'nuke' })
  session.step()
  session.run.game.queue.length = 0
  while (session.run.game.phase === 'running') session.step()
  assert.equal(session.run.nuked,true)
  lose(session)
  assert.equal(session.back(7),true)
  assert.deepEqual(view(session.run),before)
  assert.deepEqual([session.run.retries,session.run.nuked,session.run.salvage,session.run.contracts],[1,false,before.salvage,1])
  assert.deepEqual(view(SiegeSave.open('standard',disk).run),before)
})

test('losses count toward one wave, survive both retries and a reload, and end with the wave', () => {
  const disk = memory()
  const session = SiegeSave.open('veteran',disk)
  clear(session)
  lose(session)
  session.retry({ keep:true })
  lose(session)
  session.retry()
  accept(session,build(1))
  session.undo()
  assert.equal(session.past().falls,2)
  assert.equal(SiegeSave.open('veteran',disk).past().falls,2)
  clear(session)
  assert.equal(session.past().falls,0)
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
  assert.deepEqual(waves(undefined),[])
  for (const broken of [null,7,'x',{},[null,3,{}]]) assert.deepEqual(waves(broken),[])
  assert.deepEqual(waves([c,{ ...b, start:{ ...b.start, lives:-1 } },a,{ ...a },{ ...a, plan:7 },{ start:saved.start, plan:[] }]),[2,4])
})

const fixtures = require('./siege-save.fixtures.json')

test('campaigns saved when there were ten waves continue where they stood', () => {
  const squads = run => run.game.towers.map(t => t && t.unit)
  const [standard, veteran, finished] = ['standard','veteran','finished'].map(name => fixtures[name])
  for (const [mode, entries, wave] of [['standard',standard,6],['veteran',veteran,8]]) {
    const { start, plan, earlier } = JSON.parse(entries[slot(mode)])
    const disk = memory(entries)
    assert.deepEqual(SiegeSave.summary(mode,disk),{ wave, won:false })
    const session = SiegeSave.open(mode,disk)
    const { run } = session
    assert.deepEqual([run.game.phase,run.game.lives,run.seed,run.game.sector,run.nukes],['ready',start.lives,start.seed,'vega',1])
    assert.ok(run.merit >= start.merit && run.merit >= Siege.ranks[run.rank].merit)
    assert.deepEqual([run.rank,run.skills,run.game.tech],[start.rank,start.skills,[...start.tech,...plan.filter(({ kind }) => kind === 'tech').map(({ id }) => id)]])
    for (const { kind, pad, id } of plan) if (kind === 'upgrade') assert.equal(run.game.towers[pad].unit,id)
    assert.ok(squads(run).filter(Boolean).length >= start.towers.filter(Boolean).length)
    assert.equal(session.past().waves.length,earlier.length)
    const offered = Siege.contractsOf(run)
    assert.equal(offered.size,6)
    assert.ok(SiegeSave.worth(run) >= Forces.typical[mode][wave - 1] - 15,'enough to meet the fleets ahead')
    clear(session,30 - run.game.wave)
    assert.equal(session.run.game.phase,'won')
  }

  const { start } = JSON.parse(finished[slot('standard')])
  const disk = memory(finished)
  const session = SiegeSave.open('standard',disk)
  assert.deepEqual([session.run.game.phase,session.run.game.wave,session.run.game.lives],['ready',10,start.lives])
  assert.deepEqual(squads(session.run),start.towers.map(t => t && t[0]))
  assert.ok(session.run.game.gold >= start.gold)
  assert.equal(SiegeSave.open('standard',disk).run.game.gold,session.run.game.gold)
  const { shields, medals } = JSON.parse(finished['xeno-watch:siege-standard-record:1'])
  assert.ok(medals.length)
  assert.deepEqual(SiegeSave.record('standard',disk),{ shields, medals, cleared:10, stars:0 })
  clear(session)
  const paid = session.run.game.gold
  assert.equal(SiegeSave.open('standard',disk).run.game.gold,paid,'the top-up is paid once')
  assert.deepEqual(SiegeSave.record('standard',disk).medals,medals)
})

test('each map keeps its own campaign and record, and Vega Rift keeps its old names', () => {
  const disk = memory()
  for (const [i, map] of Object.keys(Forces.maps).entries()) {
    const session = SiegeSave.open('standard',disk,1,map)
    accept(session,build(i))
    clear(session,i + 1)
    assert.deepEqual(SiegeSave.summary('standard',disk,map),{ wave:i + 2, won:false })
    assert.deepEqual(view(SiegeSave.open('standard',disk,undefined,map).run),view(session.run))
    assert.equal(SiegeSave.open('standard',disk,undefined,map).run.game.sector,map)
  }
  assert.deepEqual([...disk.data.keys()],['xeno-watch:siege-standard:1','xeno-watch:siege-standard-bloom:1','xeno-watch:siege-standard-ember:1'])
  const session = SiegeSave.open('standard',disk,1,'bloom')
  clear(session,28)
  assert.equal(SiegeSave.record('standard',disk,'bloom').cleared,30)
  assert.equal(SiegeSave.record('standard',disk).cleared,0)
  assert.ok(disk.data.has('xeno-watch:siege-standard-bloom-record:1'))
})

test('levels 4 and 5 survive a reload, an undo and a retry', () => {
  const { session, again } = elsewhere('standard')
  clear(session,20)
  session.run.game.gold = 1e5
  clear(session)
  const weapon = Forces.units[next].next[0]
  accept(session,build(2),{ kind:'upgrade', pad:2, id:next },...Array(3).fill({ kind:'upgrade', pad:2, id:weapon }))
  assert.equal(again().run.game.towers[2].level,5)
  const undone = again()
  undone.undo()
  assert.equal(undone.run.game.towers[2].level,4)
  accept(session,{ kind:'aim', pad:2, id:'last' })
  clear(session)
  assert.deepEqual(again().run.game.towers[2],{ unit:weapon, type:Forces.units[weapon].type, level:5, cooldown:0, target:'last' })
  assert.deepEqual(view(again().run),view(session.run))
})

test('endless rounds resume, retry and raise the record without another win', () => {
  const { disk, session, again } = elsewhere('standard')
  clear(session,30)
  const won = SiegeSave.record('standard',disk)
  accept(session,{ kind:'endless' })
  assert.equal(session.canUndo(),false)
  assert.deepEqual([again().run.game.phase,again().run.endless],['ready',true])
  assert.deepEqual(SiegeSave.summary('standard',disk),{ wave:31, won:false })
  lose(session)
  assert.equal(session.retry(),true)
  assert.deepEqual([session.run.game.phase,session.run.game.wave],['ready',30])
  clear(session,3)
  assert.equal(again().run.game.wave,33)
  assert.deepEqual(SiegeSave.record('standard',disk),{ ...won, cleared:33 })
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
  for (const [map, wave] of [['vega',4],['bloom',13],['ember',24],['vega',33]]) {
    const disk = original({ [map]:wave })
    const kept = disk.getItem(classicRun)
    assert.deepEqual(SiegeSave.games('standard',disk,map),[{ game:'classic', wave:wave + 1, won:false }])
    assert.deepEqual(SiegeSave.games('veteran',disk,map),[])
    const open = () => SiegeSave.open('standard',disk,undefined,map,'classic')
    const session = open(), { run } = session, { game } = run
    assert.deepEqual([game.sector,game.wave,game.phase,game.gold,game.lives,game.swarms,game.strikes,game.totalDamage,game.bestShot,game.charge],
      [map,wave,'ready',321,13,Math.min(2,wave),5,7,6,4])
    assert.deepEqual(game.tech,['split','nova','scope'].slice(0,Math.floor(Math.min(wave,9) / 3)))
    assert.equal(game.weapon.radius,game.tech.includes('nova') ? 165 : 125)
    const level = wave >= 20 ? 5 : wave >= 12 ? 4 : 3
    assert.deepEqual(game.towers[2],{ type:'dart', level, cooldown:0, ...(level > 3 && { path:'rail' }) })
    assert.deepEqual(game.towers[5],{ type:'storm', level:3, cooldown:0, target:'last' })
    assert.ok(run.rank > 0,'the hero joins with the rank others hold by then')
    assert.equal(run.endless,wave > 30)

    accept(session,build(0))
    clear(session)
    assert.deepEqual(view(open().run),view(session.run))
    assert.equal(open().run.game.wave,wave + 1)
    assert.equal(disk.getItem(classicRun),kept,'the stored original is the backup')
  }
})

test('an original game and a hero campaign on one map both stay on offer', () => {
  const disk = original({ vega:8, ember:2 })
  for (const [key, text] of Object.entries(fixtures.standard)) disk.setItem(key,text)
  assert.deepEqual(SiegeSave.games('standard',disk),[{ game:'campaign', wave:6, won:false },{ game:'classic', wave:9, won:false }])
  assert.deepEqual(SiegeSave.games('standard',disk,'ember').map(({ game }) => game),['classic'])
  const classic = SiegeSave.open('standard',disk,undefined,'vega','classic')
  clear(classic)
  assert.deepEqual(SiegeSave.games('standard',disk).map(({ wave }) => wave),[6,10])
  clear(SiegeSave.open('standard',disk))
  assert.deepEqual(SiegeSave.games('standard',disk).map(({ wave }) => wave),[7,10])
  classic.reset()
  assert.deepEqual(SiegeSave.games('standard',disk).map(({ game }) => game),['campaign'],'starting over does not bring the old game back')
  assert.deepEqual(SiegeSave.games('standard',memory()),[])
  assert.deepEqual(SiegeSave.games('standard',null),[])
})

test('stars earned in the original campaign stay on the map', () => {
  const disk = memory({ 'xeno-watch:records:1':JSON.stringify({ ember:{ stars:2, cleared:34 }, vega:{ stars:9, cleared:-1 } }) })
  assert.deepEqual(SiegeSave.record('standard',disk,'ember'),{ shields:0, medals:[], cleared:34, stars:2 })
  assert.deepEqual(SiegeSave.record('veteran',disk,'ember').stars,0)
  const session = SiegeSave.open('standard',disk,1,'ember')
  clear(session,29)
  session.run.game.strikes = 6
  clear(session)
  assert.deepEqual(SiegeSave.record('standard',disk,'ember').stars,3)
})

test('towers, their evolutions and both charges survive a reload, an undo and a retry', () => {
  const { session, again } = elsewhere('veteran')
  clear(session,12)
  session.run.game.gold = 1e5
  Object.assign(session.run,{ charge:3 })
  session.run.game.charge = 5
  clear(session)
  accept(session,{ kind:'build', pad:2, id:'cannon' },{ kind:'upgrade', pad:2 },{ kind:'upgrade', pad:2 },{ kind:'evolve', pad:2, path:'siege' },{ kind:'aim', pad:2, id:'weakest' })
  const planned = view(session.run)
  assert.deepEqual([planned.charge,planned.barrage],[5,3])
  assert.deepEqual(view(again().run),planned)
  const undone = again()
  undone.undo()
  undone.undo()
  assert.deepEqual(undone.run.game.towers[2],{ type:'cannon', level:3, cooldown:0 })
  clear(session)
  assert.deepEqual(view(again().run),view(session.run))
  assert.equal(again().run.game.towers[2].path,'siege')
})

test('games saved by the first release open on every map with everything they had', () => {
  for (const { mode, map, entries } of fixtures.release) {
    const disk = memory(entries)
    const { start, plan, earlier } = JSON.parse(entries[SiegeSave.slot(mode,map)])
    const session = SiegeSave.open(mode,disk,undefined,map)
    const { run } = session, { game } = run
    assert.deepEqual([game.phase,game.sector,game.wave,game.lives,run.seed,run.rank,run.nukes],['ready',map,start.wave,start.lives,start.seed,start.rank,start.nukes])
    assert.deepEqual([session.past().waves.length,run.charge,game.charge],[earlier.length,start.barrage,start.charge])
    const claimed = plan.filter(({ kind }) => kind === 'tech').map(({ id }) => id)
    assert.deepEqual(game.tech,[...start.tech,...claimed])
    const names = game.towers.map(t => t && (t.unit || t.type))
    for (const [pad, saved] of start.towers.entries()) if (saved && !plan.some(order => order.pad === pad)) assert.equal(names[pad],saved[0])
    while (session.canUndo()) session.undo()
    assert.deepEqual([session.run.game.gold,session.run.game.tech],[start.gold,start.tech])
    session.retry()
    clear(session,30 - start.wave)
    assert.equal(session.run.game.phase,'won')
  }
})

test('a plan saved when squads were cheaper keeps every purchase, and stays paid for after a reload and an undo', () => {
  const storage = memory({ 'xeno-watch:siege-standard:1':'{"start":{"rank":2,"merit":35,"skills":["marksman"],"hero":[47.49999999999993,175],"salvage":0,"tech":[],"towers":[["gunner"],["science"],null,null,null,["infantry"],null,null,null,null],"wave":3,"gold":133,"lives":20,"pops":49,"charge":5,"strikes":3,"totalDamage":0,"waveDamage":0,"bestShot":1,"waveBest":0,"retries":0,"contracts":0,"spent":235,"nuked":false,"seed":113},"plan":[{"kind":"upgrade","pad":5,"id":"marksman"},{"kind":"build","pad":8}]}' })
  const save = SiegeSave.open('standard',storage)
  assert.deepEqual([5,8].map(pad => save.run.game.towers[pad]?.unit),['marksman','infantry'])
  assert.ok(save.run.game.gold >= 0)
  const { gold } = save.run.game
  assert.ok(save.undo())
  assert.ok(save.order({ kind:'build', pad:8 }))
  assert.equal(save.run.game.gold,gold)
  assert.deepEqual(view(SiegeSave.open('standard',storage).run),view(save.run))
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
