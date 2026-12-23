const test = require('node:test')
const assert = require('node:assert/strict')
const View = require('./siege-view.js')
const Command = require('./command.js')
const Siege = require('./siege.js')

const { wide, upright } = View
const map = Siege.engine('standard').sector(Siege.create('standard', 0).game)
const seen = View.sector(upright, map)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' is not ' + b)
const inside = ([x, y], view, margin = 0) => x >= margin && y >= margin && x <= view.width - margin && y <= view.height - margin

test('every point survives the round trip in both views', () => {
  for (const view of [wide, upright]) {
    for (let x = 0; x <= Command.board.width; x += 75) {
      for (let y = 0; y <= Command.board.height; y += 48) {
        assert.ok(inside(view.point(x, y), view))
        assert.deepEqual(view.back(...view.point(x, y)), [x, y])
      }
    }
  }
})

test('turning the map keeps every distance, so rings stay circles', () => {
  const spots = [...map.pads, ...map.paths[0], [0, 0], [900, 576]]
  for (const a of spots) {
    for (const b of spots) {
      const [ax, ay] = upright.point(...a), [bx, by] = upright.point(...b)
      near(Math.hypot(ax - bx, ay - by), Math.hypot(a[0] - b[0], a[1] - b[1]))
    }
  }
})

test('ships enter at the top and every site and the whole road fit in the upright view', () => {
  const [gate, ...road] = seen.paths[0]
  assert.ok(gate[1] < 0)
  near(View.heading(upright, 1), Math.PI / 2)
  near(View.heading(wide, 1), 0)
  for (const pad of seen.pads) assert.ok(inside(pad, upright, 45), pad)
  for (const bend of road) assert.ok(inside(bend, upright, 41), bend)
  assert.ok(road.at(-1)[1] > upright.height * .9)
})

test('a view of the run moves every position and leaves the run alone', () => {
  const run = Siege.create('standard', 0)
  const ship = { type: 'red', x: 180, y: 300 }
  run.game.enemies = [ship]
  run.hero.target = [400, 100]
  run.ufo = { status: 'flying', x: 900, y: 62 }
  const before = structuredClone(run)
  const picture = View.look(upright, run)
  assert.deepEqual([picture.hero.x, picture.hero.y], upright.point(run.hero.x, run.hero.y))
  assert.deepEqual(picture.hero.target, [476, 400])
  assert.deepEqual([picture.ufo.x, picture.ufo.y], [514, 900])
  assert.deepEqual([picture.game.enemies[0].x, picture.game.enemies[0].y], [276, 180])
  assert.deepEqual(run, before)
  ship.x = 190
  assert.equal(View.look(upright, run).game.enemies[0], picture.game.enemies[0], 'a ship keeps its copy')
  assert.equal(picture.game.enemies[0].y, 190)
  assert.equal(View.look(wide, run), run)
})

test('events turn their position and where the shot came from', () => {
  const shot = { kind: 'bolt', x: 10, y: 20, from: { x: 30, y: 40 } }
  assert.deepEqual(View.event(upright, shot), { kind: 'bolt', x: 556, y: 10, from: { x: 536, y: 30 } })
  assert.deepEqual(shot.from, { x: 30, y: 40 })
  assert.deepEqual(View.event(upright, { kind: 'won' }), { kind: 'won' })
  assert.equal(View.event(wide, shot), shot)
})

test('a notch moves the map, not the ground', () => {
  const plain = View.fit(844 - 59, 390 - 21), notched = View.fit(844, 390, { left: 59, bottom: 21 })
  assert.equal(notched.scale, plain.scale)
  assert.equal(notched.left, plain.left + 59)
  assert.equal(notched.room.width + notched.dock, 844)
  assert.equal(notched.room.height, 390)
  const phone = View.fit(390, 844, { top: 47, bottom: 34 })
  assert.equal(phone.room.height, 844 - 47 - 34 - 138)
})

const screens = [
  [390, 844, .70, 'upright'], [390, 664, .66, 'upright'], [320, 568, .62, 'upright'], [430, 932, .70, 'upright'], [768, 1024, .62, 'upright'],
  [844, 390, .68, 'docked'], [667, 375, .66, 'docked'], [1366, 768, .70, 'docked'], [1920, 945, .74, 'docked'], [1280, 800, .60, 'docked'],
  [720, 720, .60, 'wide'], [1024, 900, .60, 'wide'], [1024, 768, .70, 'wide']
]
for (const [w, h, least, shape] of screens) {
  test('the map fills the screen at ' + w + 'x' + h, () => {
    const fit = View.fit(w, h)
    assert.equal(fit.docked ? 'docked' : fit.view.upright ? 'upright' : 'wide', shape)
    assert.ok(fit.width * fit.height / (w * h) >= least, String(fit.width * fit.height / (w * h)))
    assert.ok(fit.left >= 0 && fit.top >= 0 && fit.left + fit.width <= fit.room.width + 1e-6 && fit.top + fit.height <= fit.room.height + 1e-6)
    assert.ok(fit.room.width + fit.dock <= w)
  })
}
