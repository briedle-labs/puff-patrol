const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

const source = fs.readFileSync(__dirname + '/opening.js','utf8')

function opens({ search = '', hash = '', saves = {}, campaign, blocked } = {}) {
  const localStorage = { getItem(key) {
    if (blocked) throw new Error('Storage is blocked')
    return saves[key] ?? null
  } }
  const page = {
    URLSearchParams, localStorage, location:{ search, hash },
    document:{ documentElement:{ dataset:{ campaign }, classList:{ add() {} } }, addEventListener() {} }
  }
  const opening = vm.runInNewContext(source + '\n;opening',page)
  return opening && opening.mode + ' ' + opening.map + (opening.origin === 'classic' ? ' earlier' : '')
}

const tower = { 'xeno-watch:run:1':'{}' }
const last = (mode, map) => ({ 'xeno-watch:last:1':mode, ...(map && { 'xeno-watch:last-map:1':map }) })

test('a first visit opens Vega Rift on Standard, with or without storage', () => {
  assert.equal(opens(),'standard vega')
  assert.equal(opens({ blocked:true }),'standard vega')
  assert.equal(opens({ search:'?campaign=nonsense&map=nowhere', saves:last('nonsense','nowhere') }),'standard vega')
})

test('an address that names a difficulty or a map beats what was played last', () => {
  const saves = last('veteran','bloom')
  assert.equal(opens({ search:'?campaign=standard&map=ember', saves }),'standard ember')
  assert.equal(opens({ search:'?campaign=standard', saves }),'standard bloom')
  assert.equal(opens({ search:'?map=ember', saves }),'veteran ember')
  assert.equal(opens({ search:'?campaign=veteran', hash:'#blitz=120000', campaign:'classic' }),'veteran vega')
})

test('a shared run without a map opens on Vega Rift, where they all were', () => {
  assert.equal(opens({ search:'?campaign=standard', hash:'#run=1AAAA', saves:last('veteran','ember') }),'standard vega')
  assert.equal(opens({ search:'?campaign=standard&map=bloom', hash:'#run=1AAAA' }),'standard bloom')
})

test('remix links, Blitz links, downloaded remixes and the old address open the tower game', () => {
  for (const visit of [{ hash:'#remix=vega.500.20.12' },{ hash:'#blitz=120000.4000' },{ campaign:'classic' },{ search:'?campaign=classic' }]) {
    assert.equal(opens({ ...visit, saves:last('veteran') }),null)
  }
})

test('a returning player gets the map and difficulty they last played, or the one save they have', () => {
  assert.equal(opens({ saves:{ ...tower, ...last('veteran','ember') } }),'veteran ember')
  assert.equal(opens({ saves:{ 'xeno-watch:siege-veteran:1':'{}' } }),'veteran vega')
  assert.equal(opens({ saves:{ 'xeno-watch:siege-standard:1':'{}', 'xeno-watch:siege-veteran:1':'{}' } }),'standard vega')
})

test('someone who last played before there was a hero carries on with that game, and it stays reachable', () => {
  const before = { 'xeno-watch:run:1':'{"planned":{"sector":"bloom"}}' }
  const hero = { 'xeno-watch:siege-standard:1':'{}' }
  assert.equal(opens({ saves:before }),'standard bloom earlier')
  assert.equal(opens({ saves:{ ...before, ...hero, ...last('classic') } }),'standard bloom earlier')
  assert.equal(opens({ saves:{ ...before, ...hero } }),'standard vega')
  assert.equal(opens({ saves:{ ...before, ...last('standard','ember') } }),'standard ember')
  assert.equal(opens({ saves:{ ...last('standard','ember'), 'xeno-watch:last-game:1':'classic' } }),'standard ember earlier')
  assert.equal(opens({ search:'?campaign=standard&map=vega&game=earlier' }),'standard vega earlier')
  assert.equal(opens({ search:'?campaign=standard&map=vega', saves:{ ...before, 'xeno-watch:last-game:1':'classic' } }),'standard vega')
})
