const test = require('node:test')
const assert = require('node:assert/strict')
const SiegeSave = require('./siege-save.js')
const SiegeShare = require('./siege-share.js')

function memory(entries = {}) {
  const data = new Map(Object.entries(entries))
  return { data, getItem:k => data.get(k) ?? null, setItem:(k,v) => data.set(k,String(v)), removeItem:k => data.delete(k) }
}

function played(mode = 'standard') {
  const disk = memory()
  const session = SiegeSave.open(mode,disk)
  for (const action of [{ kind:'build', pad:2 },{ kind:'upgrade', pad:2, id:'demolition' },
    { kind:'aim', pad:2, id:'weakest' },{ kind:'move', x:300.25, y:241.5 }]) assert.ok(session.order(action))
  return { disk, session, text:SiegeShare.current(mode,disk) }
}

const hashOf = link => new URL(link).hash
const url = 'https://briedle-labs.github.io/saucer-siege/?campaign=veteran'

test('a run travels through a short, URL-safe link and comes back exactly as saved', () => {
  for (const mode of ['standard','veteran']) {
    const { text } = played(mode)
    assert.ok(text,'the save is where SiegeSave keeps it')
    const link = SiegeShare.link(mode,text)
    assert.equal(new URL(link).searchParams.get('campaign'),mode)
    assert.match(hashOf(link),/^#run=[\w-]+$/)
    assert.ok(link.length < text.length / 2,link)
    assert.equal(SiegeShare.read(hashOf(link)),text)
  }
})

test('fields from other versions, repeats and any character survive the trip', () => {
  const text = JSON.stringify({ start:{ seed:4294967295, later:'é👾"\\' }, plan:Array(200).fill({ kind:'build', pad:1 }) })
  const link = SiegeShare.link('standard',text)
  assert.equal(SiegeShare.read(hashOf(link)),text)
  assert.ok(link.length < 700,link.length)
})

test('links already sent keep opening', () => {
  const text = JSON.stringify({ start:{ wave:3, gold:176 }, plan:[{ kind:'build', pad:4 }] })
  assert.equal(SiegeShare.read('#run=1ktRFCMZxQmG42g96NJbgA'),text)
})

test('without a saved run the link is just the campaign', () => {
  for (const text of [null,undefined,'','[]','{"start":1,"plan":[]}','x'.repeat(20000)]) {
    assert.equal(SiegeShare.link('veteran',text),url)
  }
})

test('cut-off, altered and oversized links return nothing', () => {
  const hash = hashOf(SiegeShare.link('standard',played().text))
  for (let end = 0; end < hash.length - 1; end++) assert.equal(SiegeShare.read(hash.slice(0,end)),null,end)
  const flood = '#run=1' + 'gA_'.repeat(8000)
  for (const bad of ['','#run=','#run=2' + hash.slice(6),hash + '!','#blitz=120000',flood]) assert.equal(SiegeShare.read(bad),null)
})

test('a visitor plays the shared run while every save on the device stays put', () => {
  const { text, session } = played()
  const own = { 'xeno-watch:siege-standard:1':'mine', 'xeno-watch:siege-muted':'1' }
  const device = memory(own)
  const { storage, visiting, unreadable } = SiegeShare.arrive('standard',hashOf(SiegeShare.link('standard',text)),device)
  assert.deepEqual([visiting,unreadable],[{ wave:1, won:false },false])
  assert.equal(storage.getItem('xeno-watch:siege-muted'),'1')
  const visit = SiegeSave.open('standard',storage)
  assert.deepEqual(visit.run.game.towers,session.run.game.towers)
  assert.ok(visit.order({ kind:'sell', pad:2 }))
  assert.equal(SiegeSave.open('standard',storage).run.game.towers[2],null)
  visit.reset()
  assert.equal(storage.getItem('xeno-watch:siege-standard:1'),null)
  storage.setItem('xeno-watch:siege-muted','0')
  assert.deepEqual(Object.fromEntries(device.data),own)
})

test('a run this version cannot play falls back to the player’s own campaign', () => {
  const device = memory()
  const old = SiegeShare.link('standard',JSON.stringify({ start:{ wave:3 }, plan:[] }))
  for (const hash of [hashOf(old),'#run=1broken','#run=']) {
    assert.deepEqual(SiegeShare.arrive('standard',hash,device),{ storage:device, visiting:null, unreadable:true })
  }
  assert.deepEqual(SiegeShare.arrive('standard','',device),{ storage:device, visiting:null, unreadable:false })
  assert.ok(SiegeShare.arrive('standard',hashOf(SiegeShare.link('standard',played().text)),null).visiting)
})

test('feedback shows the makers everything it carries', () => {
  assert.equal(SiegeShare.feedback({ verdict:'Too hard', note:' Blinks jump past me. ', mode:'veteran', wave:6, shields:1, url }),
    'Saucer Siege: Too hard\nVeteran, wave 6, 1 shield left\nBlinks jump past me.\n' + url)
  assert.equal(SiegeShare.feedback({ verdict:'Just right', mode:'standard', wave:1, shields:0 }),
    'Saucer Siege: Just right\nStandard, wave 1, 0 shields left')
  assert.deepEqual(SiegeShare.verdicts,['Too easy','Just right','Too hard','Something broke'])
})

test('a result reads like something a friend would send', () => {
  const medals = [{ state:'earned' },{ state:'lost' },{ state:'open' }]
  const boast = extra => SiegeShare.result({ mode:'standard', won:true, shields:17, wave:30, ...extra })
  assert.equal(boast(),'I held Vega Rift with 17 of 20 shields. Your turn.')
  assert.equal(boast({ mode:'veteran', shields:20, medals, url }),
    'I held Vega Rift on Veteran with all 20 shields and 1 medal. Your turn.\n' + url)
  assert.equal(boast({ won:false, shields:0, wave:7 }),'I made it to wave 7 of 30 at Vega Rift. Can you get further?')
  assert.equal(boast({ map:'bloom' }),'I held Spore Hollow with 17 of 20 shields. Your turn.')
  assert.equal(boast({ map:'ember', won:false, wave:34 }),'I reached wave 34 at Ember Divide, 4 past the Rift Titan. Can you get further?')
})

test('the way back to earlier waves never travels, so links stay as short as before', () => {
  const plain = { start:{ wave:6, gold:90, seed:7 }, plan:[{ kind:'build', pad:3 }] }
  const text = JSON.stringify({ ...plain, earlier:[plain.start,plain.start,plain.start], falls:2 })
  assert.equal(SiegeShare.link('standard',text),SiegeShare.link('standard',JSON.stringify(plain)))
  assert.equal(SiegeShare.read(new URL(SiegeShare.link('standard',text)).hash),JSON.stringify(plain))
})

test('a run on another map names it in the address and opens only there', () => {
  const disk = memory()
  const session = SiegeSave.open('veteran',disk,3,'ember')
  assert.ok(session.order({ kind:'build', pad:5 }))
  const link = new URL(SiegeShare.link('veteran',SiegeShare.current('veteran',disk,'ember'),'ember'))
  assert.deepEqual([link.searchParams.get('campaign'),link.searchParams.get('map')],['veteran','ember'])
  const { storage, visiting } = SiegeShare.arrive('veteran',link.hash,memory(),'ember')
  assert.deepEqual(visiting,{ wave:1, won:false })
  assert.equal(SiegeSave.open('veteran',storage,undefined,'ember').run.game.towers[5].unit,'infantry')
  assert.equal(SiegeShare.link('standard',null,'bloom'),'https://briedle-labs.github.io/saucer-siege/?campaign=standard&map=bloom')
})

test('a full army on wave thirty still fits in a message', () => {
  const start = { rank:9, merit:812, skills:['signals','point','tempo','medic'], hero:[612.5,241.25], salvage:1,
    tech:['split','winter','scope','shatter','pierce','drive','repair','nova'], towers:Array(10).fill(['railgun','weakest',5]),
    wave:29, gold:431, lives:12, pops:1804, charge:5, strikes:61, totalDamage:23, waveDamage:3, bestShot:9, waveBest:6,
    retries:4, contracts:7, spent:6120, nuked:true, seed:3141592653, nukes:1 }
  const text = JSON.stringify({ start, plan:Array.from({ length:12 },(_, pad) => ({ kind:'upgrade', pad:pad % 10, id:'railgun' })) })
  const link = SiegeShare.link('standard',text,'ember')
  assert.equal(SiegeShare.read(hashOf(link)),text)
  assert.ok(link.length < 700,link.length)
})

test('links to runs from the ten-wave campaign open on Vega Rift', () => {
  const fixtures = require('./siege-save.fixtures.json')
  for (const [mode, name, wave] of [['standard','standard',6],['veteran','veteran',8],['standard','finished',11]]) {
    const link = SiegeShare.link(mode,fixtures[name]['xeno-watch:siege-' + mode + ':1'])
    assert.equal(new URL(link).searchParams.has('map'),false)
    assert.deepEqual(SiegeShare.arrive(mode,hashOf(link),memory()).visiting,{ wave, won:false })
  }
})
