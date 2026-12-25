const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

const read = name => fs.readFileSync(__dirname + '/' + name,'utf8')

// Stands in for anything a page hands out: every property and result is another stand-in, and whatever a script sets stays set.
function standIn() {
  const kept = new Map([[Symbol.iterator, () => [].values()], [Symbol.toPrimitive, () => 0]])
  return new Proxy(function () {}, {
    get: (_, key) => kept.has(key) ? kept.get(key) : kept.set(key,standIn()).get(key),
    set: (_, key, value) => { kept.set(key,value); return true },
    apply: standIn,
    construct: standIn
  })
}

// Only a downloaded copy has the first, and only an open tower the second.
const absent = ['packedLayout','buyLevel']

// Runs the scripts of index.html in the order the page lists them, then tells them that all have loaded.
function load(search, hash) {
  const elements = new Map(), waiting = []
  const byId = id => elements.get(id) ?? elements.set(id,standIn()).get(id)
  const shown = []
  byId('modal').showModal = () => shown.push(byId('modalTitle').textContent)
  const document = standIn()
  Object.assign(document,{
    getElementById:id => absent.includes(id) ? null : byId(id), querySelectorAll:() => [],
    documentElement:{ dataset:{}, classList:{ add() {} } },
    addEventListener:(type, act) => { if (type === 'DOMContentLoaded') waiting.push(act) }
  })
  const page = {
    document, URLSearchParams, URL, structuredClone, performance, setTimeout() {}, clearTimeout() {},
    location:{ search, hash, protocol:'https:' }, localStorage:{ getItem:() => null, setItem() {}, removeItem() {} },
    addEventListener() {}, requestAnimationFrame() {}, cancelAnimationFrame() {}, innerWidth:900, innerHeight:600, devicePixelRatio:1,
    ...Object.fromEntries(['matchMedia','navigator','history','Path2D','ResizeObserver','Option','Node','Element'].map(name => [name,standIn()]))
  }
  page.window = page
  vm.createContext(page)
  for (const [, name] of read('index.html').matchAll(/<script[^>]* src="([^"]+)"/g)) vm.runInContext(read(name),page,{ filename:name })
  for (const act of waiting) act()
  return shown
}

test('Make it yours opens the editor from its own link, and no other address does', () => {
  assert.deepEqual(load('?campaign=classic','#make'),['Make it yours'])
  assert.deepEqual(load('?campaign=classic',''),[])
})
