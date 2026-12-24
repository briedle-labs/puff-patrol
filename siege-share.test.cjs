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
  const { text } = played('standard')
  const link = SiegeShare.link('standard',text)
  assert.equal(new URL(link).searchParams.get('campaign'),'standard')
  assert.match(hashOf(link),/^#run=[\w-]+$/)
  assert.ok(link.length < text.length / 2,link)
  assert.equal(SiegeShare.read(hashOf(link)),text)

  const utf8 = JSON.stringify({ start:{ seed:4294967295, later:'é👾"\\' }, plan:Array(200).fill({ kind:'build', pad:1 }) })
  assert.equal(SiegeShare.read(hashOf(SiegeShare.link('standard',utf8))),utf8)
})

test('links already sent keep opening', () => {
  const text = JSON.stringify({ start:{ wave:3, gold:176 }, plan:[{ kind:'build', pad:4 }] })
  assert.equal(SiegeShare.read('#run=1ktRFCMZxQmG42g96NJbgA'),text)
})

test('without a saved run the link is just the campaign, and damaged or oversized links return nothing', () => {
  for (const text of [null,'','{"start":1,"plan":[]}','x'.repeat(20000)]) {
    assert.equal(SiegeShare.link('veteran',text),url)
  }
  const hash = hashOf(SiegeShare.link('standard',played().text))
  const flood = '#run=1' + 'gA_'.repeat(8000)
  for (const bad of ['','#run=','#run=2' + hash.slice(6),hash.slice(0,10),hash.slice(0,-2),hash + '!',flood]) {
    assert.equal(SiegeShare.read(bad),null,bad.slice(0,30))
  }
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
  for (const hash of [hashOf(old),'#run=1broken']) {
    assert.deepEqual(SiegeShare.arrive('standard',hash,device),{ storage:device, visiting:null, unreadable:true })
  }
  assert.deepEqual(SiegeShare.arrive('standard','',device),{ storage:device, visiting:null, unreadable:false })
  assert.ok(SiegeShare.arrive('standard',hashOf(SiegeShare.link('standard',played().text)),null).visiting)
})

test('the way back to earlier waves never travels in shared links', () => {
  const plain = { start:{ wave:6, gold:90, seed:7 }, plan:[{ kind:'build', pad:3 }] }
  const text = JSON.stringify({ ...plain, earlier:[plain.start], falls:2 })
  assert.equal(SiegeShare.link('standard',text),SiegeShare.link('standard',JSON.stringify(plain)))
  assert.equal(SiegeShare.read(hashOf(SiegeShare.link('standard',text))),JSON.stringify(plain))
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

test('feedback and result format win, endless, and loss messages', () => {
  assert.equal(SiegeShare.feedback({ verdict:'Too hard', note:' Blinks jump past me. ', mode:'veteran', wave:6, shields:1, url }),
    'Saucer Siege: Too hard\nVeteran, wave 6, 1 shield left\nBlinks jump past me.\n' + url)
  const medals = [{ state:'earned' },{ state:'earned' },{ state:'lost' }]
  assert.equal(SiegeShare.result({ mode:'veteran', won:true, shields:20, wave:30, medals, url }),
    'I held Vega Rift on Veteran with all 20 shields and 2 medals. Your turn.\n' + url)
  assert.equal(SiegeShare.result({ mode:'standard', won:true, shields:17, wave:30, map:'bloom' }),
    'I held Spore Hollow with 17 of 20 shields. Your turn.')
  assert.equal(SiegeShare.result({ mode:'standard', won:false, shields:0, wave:7 }),
    'I made it to wave 7 of 30 at Vega Rift. Can you get further?')
  assert.equal(SiegeShare.result({ mode:'standard', won:false, shields:0, wave:34, map:'ember' }),
    'I reached wave 34 at Ember Divide, 4 past the Rift Titan. Can you get further?')
})
