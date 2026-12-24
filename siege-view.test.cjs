const test = require('node:test')
const assert = require('node:assert/strict')
const View = require('./siege-view.js')
const Command = require('./command.js')
const Siege = require('./siege.js')

const { wide, upright } = View
const map = Siege.engine('standard').sector(Siege.create('standard', 0).game)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' is not ' + b)
const inside = ([x, y], view, margin = 0) => x >= margin && y >= margin && x <= view.width - margin && y <= view.height - margin

test('points and headings transform and invert cleanly in both views', () => {
  for (const view of [wide, upright]) {
    for (const [x, y] of [[0, 0], [450, 288], [Command.board.width, Command.board.height]]) {
      assert.ok(inside(view.point(x, y), view))
      assert.deepEqual(view.back(...view.point(x, y)), [x, y])
    }
  }
  near(View.heading(upright, 1), Math.PI / 2)
  near(View.heading(wide, 1), 0)
  const seen = View.sector(upright, map)
  assert.ok(seen.paths[0][0][1] < 0 && seen.paths[0].at(-1)[1] > upright.height * .9)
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
  assert.equal(View.look(upright, run).game.enemies[0], picture.game.enemies[0])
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
  assert.equal(View.fit(390, 844, { top: 47, bottom: 34 }).room.height, 844 - 47 - 34 - 138)
})

test('fit picks upright, docked or wide layout across distinct screen shapes', () => {
  for (const [w, h, least, shape] of [
    [390, 844, .70, 'upright'],
    [844, 390, .68, 'docked'],
    [1280, 800, .60, 'docked'],
    [1024, 900, .60, 'wide']
  ]) {
    const fit = View.fit(w, h)
    assert.equal(fit.docked ? 'docked' : fit.view.upright ? 'upright' : 'wide', shape, `${w}x${h}`)
    assert.ok(fit.width * fit.height / (w * h) >= least)
    assert.ok(fit.left >= 0 && fit.top >= 0 && fit.left + fit.width <= fit.room.width + 1e-6 && fit.top + fit.height <= fit.room.height + 1e-6)
    assert.ok(fit.room.width + fit.dock <= w)
  }
})
