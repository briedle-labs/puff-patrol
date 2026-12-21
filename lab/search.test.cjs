const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const RULES = require('../rules.js')
const Lab = require('./runner.js')
const LabSearch = require('./search.js')
const LabStrikes = require('./strikes.js')

const spent = towers => towers.reduce((sum, t) => sum + RULES.towers[t.type].cost * t.level, 0)
const key = towers => [...towers].sort((a, b) => a.pad - b.pad).map(t => `${t.pad}${t.type}${t.level}`).join()

function everyDefense(budget) {
  const one = []
  for (let pad = 0; pad < RULES.sectors.vega.pads.length; pad++) {
    for (const type of Object.keys(RULES.towers)) for (let level = 1; level <= 3; level++) one.push({ pad, type, level })
  }
  const all = [[]]
  for (const a of one) {
    all.push([a])
    for (const b of one) if (a.pad < b.pad) all.push([a, b])
  }
  return all.filter(towers => spent(towers) <= budget)
}

// The reference reading of "best": a perfect wave, then most shields, then fewest credits.
function bruteForce(scenario) {
  const rank = r => [r.perfect ? 1 : 0, r.shields, -r.spent]
  const runs = everyDefense(scenario.budget).map(towers => Lab.run({ ...scenario, towers }))
  return runs.reduce((best, r) => {
    const [a, b] = [rank(r), rank(best)]
    return a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2]))) ? r : best
  })
}

const outcome = ({ perfect, shields, spent }) => ({ perfect, shields, spent })

function cli(...args) {
  const run = spawnSync(process.execPath, [path.join(__dirname, 'cli.cjs'), ...args], { encoding: 'utf8' })
  return { status: run.status, stderr: run.stderr, json: run.status === 0 ? JSON.parse(run.stdout) : null }
}

test('outcomes rank by a perfect wave, then shields, then kills before a fall, then credits', () => {
  const r = (shields, spent, extra = {}) => ({ perfect: false, shields, spent, kills: 0, frames: 100, firstLeak: 50, ...extra })
  assert.ok(LabSearch.better(r(20, 345, { perfect: true, firstLeak: null }), r(19, 0)))
  assert.ok(LabSearch.better(r(18, 300), r(16, 60)))
  assert.ok(LabSearch.better(r(18, 200), r(18, 230)))
  assert.ok(LabSearch.better(r(0, 345, { kills: 34 }), r(0, 0, { kills: 1 })))
  assert.ok(LabSearch.better(r(18, 230, { firstLeak: 90 }), r(18, 230)))
  assert.equal(LabSearch.better(r(18, 230), r(18, 230)), false)
  assert.equal(LabSearch.better(r(20, 100, { perfect: true }), r(20, 90, { perfect: true })), false)
  assert.ok(LabSearch.better(r(0, 0), undefined))
})

test('plans start with your defense and cover every legal one- and two-tower defense once, within budget', () => {
  const preset = Lab.preset()
  const plans = LabSearch.plans(preset)
  assert.deepEqual(LabSearch.plans(Lab.preset()), plans)
  assert.deepEqual(plans[0], preset.towers)
  const keys = plans.map(key)
  assert.equal(new Set(keys).size, plans.length)
  assert.ok(plans.every(towers => spent(towers) <= preset.budget))
  const listed = new Set(keys)
  const missing = everyDefense(preset.budget).filter(towers => !listed.has(key(towers)))
  assert.deepEqual(missing, [])
  for (let i = 0; i < plans.length; i += 97) assert.doesNotThrow(() => Lab.create({ ...preset, towers: plans[i] }))
})

test('plans for a two-tower defense also try each one-tower change, including a third tower', () => {
  const scenario = { ...Lab.scenario(5), budget: 400, towers: [{ pad: 2, type: 'storm', level: 1 }, { pad: 8, type: 'dart', level: 2 }] }
  const keys = new Set(LabSearch.plans(scenario).map(key))
  for (const towers of [
    [{ pad: 2, type: 'storm', level: 1 }],
    [{ pad: 2, type: 'storm', level: 2 }, { pad: 8, type: 'dart', level: 2 }],
    [{ pad: 2, type: 'cannon', level: 1 }, { pad: 8, type: 'dart', level: 2 }],
    [{ pad: 2, type: 'storm', level: 1 }, { pad: 8, type: 'dart', level: 2 }, { pad: 0, type: 'frost', level: 1 }]
  ]) assert.ok(keys.has(key(towers)), key(towers))
})

test('an exhaustive search of a small fleet matches running every defense directly', () => {
  for (const scenario of [
    { ...Lab.scenario(1), budget: 120, groups: [{ type: 'yellow', count: 8, gap: 0.3 }] },
    { ...Lab.scenario(1), budget: 90, groups: [{ type: 'blue', count: 6, gap: 0.5 }, { type: 'blink', count: 1, gap: 1 }] }
  ]) {
    const found = LabSearch.find(scenario, { limit: 1000 })
    assert.equal(found.exhaustive, true)
    assert.ok(found.tested <= found.total)
    assert.deepEqual(outcome(found.result), outcome(bruteForce(scenario)))
    assert.deepEqual(found.result, Lab.run(found.scenario))
  }
})

test('a search cut short says so and never returns less than your own defense', () => {
  const preset = Lab.preset()
  const found = LabSearch.find(preset, { limit: 1 })
  assert.equal(found.tested, 1)
  assert.equal(found.exhaustive, false)
  assert.deepEqual(found.scenario.towers, preset.towers)
  assert.deepEqual(found.result, Lab.run(preset))
  assert.throws(() => LabSearch.find(preset, { limit: 0 }))
})

test('the browser search reports failed simulations instead of counting them as tested', () => {
  const ui = require('./ui.js')
  const broken = { run() { throw new Error('Simulation failed') } }
  const search = ui.createSearchRunner(broken, LabSearch, Lab.scenario(1))
  assert.throws(() => search.stepChunk(), /Simulation failed/)
})

test('the default bounded search beats the hero preset with a cheaper perfect defense', () => {
  const preset = Lab.preset()
  const yours = Lab.run(preset)
  assert.equal(yours.perfect, false)
  const found = LabSearch.find(preset)
  assert.ok(found.tested <= 250)
  assert.equal(found.result.perfect, true)
  assert.ok(found.result.spent < yours.spent, `spent ${found.result.spent}`)
  assert.deepEqual(found.result, Lab.run(found.scenario))
  assert.equal(found.scenario.hero, preset.hero)
  assert.deepEqual(found.scenario.groups, preset.groups)
})

test('strikes branched from one wave 12 barrier snapshot win early and lose late, and each replays from frame 0', () => {
  const { barrier, idle, strikes } = LabStrikes.sweep(LabStrikes.boss(), { count: 10 })
  assert.equal(idle.shields, 0)
  assert.equal(idle.breach.type, 'boss')
  assert.equal(strikes[0].frame, barrier)
  assert.ok(strikes.every((s, i) => i === 0 || s.frame > strikes[i - 1].frame))
  assert.ok(strikes.every(s => s.landed && s.matches))
  assert.equal(strikes[0].held, true)
  assert.ok(strikes.some(s => !s.held))
  for (const s of [strikes[0], strikes.at(-1)]) {
    assert.deepEqual(s.scenario.actions, [{ frame: s.frame, kind: 'strike', x: s.x, y: s.y }])
    assert.deepEqual(Lab.run(s.scenario), s.result)
  }
})

test('the CLI runs and searches a shared link or file and prints replayable JSON', () => {
  const preset = Lab.preset()
  const ran = cli('run', Lab.encode(preset))
  assert.equal(ran.status, 0)
  assert.deepEqual(ran.json.result, Lab.run(preset))
  assert.match(ran.json.summary, /kept 18 of 20 shields/)
  const file = path.join(os.tmpdir(), `lab-search-${process.pid}.json`)
  fs.writeFileSync(file, JSON.stringify(ran.json))
  try {
    const found = cli('find', file, '3')
    assert.equal(found.status, 0)
    assert.equal(found.json.tested, 3)
    assert.equal(found.json.exhaustive, false)
    assert.deepEqual(Lab.run(Lab.decode(found.json.best.hash)), found.json.best.result)
    assert.ok(found.json.best.link.endsWith(found.json.best.hash))
  } finally {
    fs.rmSync(file, { force: true })
  }
  assert.equal(cli('jump').status, 2)
  assert.equal(cli('run', '#lab=damaged').status, 1)
})
