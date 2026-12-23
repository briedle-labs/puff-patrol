const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

const source = fs.readFileSync(__dirname + '/experimental.js','utf8')

function opens({ search = '', hash = '', saves = {}, campaign, blocked } = {}) {
  const localStorage = { getItem(key) {
    if (blocked) throw new Error('Storage is blocked')
    return saves[key] ?? null
  } }
  const page = {
    URLSearchParams, localStorage, location:{ search, hash },
    document:{ documentElement:{ dataset:{ campaign }, classList:{ add() {} } }, addEventListener() {} }
  }
  return vm.runInNewContext(source + '\n;[opening,experimentalMode]',page)
}

const classic = { 'xeno-watch:run:1':'{}' }
const last = mode => ({ 'xeno-watch:last:1':mode })

test('a first visit opens Standard, with or without storage', () => {
  assert.equal(opens()[0],'standard')
  assert.equal(opens({ blocked:true })[0],'standard')
  assert.equal(opens({ search:'?campaign=nonsense', saves:last('nonsense') })[0],'standard')
})

test('an address that names a campaign beats every other rule', () => {
  for (const mode of ['standard','veteran','classic']) {
    const [opening, experimental] = opens({ search:'?campaign=' + mode, hash:'#blitz=120000', campaign:'classic', saves:last('veteran') })
    assert.equal(opening,mode)
    assert.equal(experimental,mode === 'classic' ? null : mode)
  }
})

test('remix links, Blitz links and downloaded remixes open Classic for someone playing Veteran', () => {
  for (const visit of [{ hash:'#remix=vega.500.20.12' },{ hash:'#blitz=120000.4000' },{ campaign:'classic' }]) {
    assert.equal(opens({ ...visit, saves:last('veteran') })[0],'classic')
  }
})

test('an old Classic game never takes over the bare address', () => {
  assert.equal(opens({ saves:classic })[0],'standard')
  assert.equal(opens({ saves:{ ...classic, ...last('classic') } })[0],'standard')
  assert.equal(opens({ saves:{ ...classic, ...last('classic'), 'xeno-watch:siege-veteran:1':'{}' } })[0],'veteran')
})

test('returning players get the difficulty they last played, or the one save they have', () => {
  assert.equal(opens({ saves:{ ...classic, ...last('veteran') } })[0],'veteran')
  assert.equal(opens({ saves:{ ...classic, 'xeno-watch:siege-standard:1':'{}', 'xeno-watch:siege-veteran:1':'{}' } })[0],'standard')
  assert.equal(opens({ saves:{ 'xeno-watch:siege-veteran:1':'{}' } })[0],'veteran')
})
