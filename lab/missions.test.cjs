const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const Mothership = require('../mothership.js')
const Command = require('../command.js')

const site = 'https://briedle-labs.github.io/saucer-siege/'
const missions = {
  mothership: { sim: Mothership, names: ['ignore', 'intercept', 'greedy'] },
  command: { sim: Command, names: ['idle', 'local', 'global', 'hunter'] }
}
const plain = value => JSON.parse(JSON.stringify(value))
const linkFor = (name, plan) => site + name + '.html' + missions[name].sim.encode(plan)

function cli(...args) {
  const run = spawnSync(process.execPath, [path.join(__dirname, 'cli.cjs'), ...args], { encoding: 'utf8' })
  return { status: run.status, stdout: run.stdout, stderr: run.stderr, json: run.status === 0 ? JSON.parse(run.stdout) : null }
}

test('missions lists each named example of both missions with its link and simulated result', () => {
  const listed = cli('missions')
  assert.equal(listed.status, 0, listed.stderr)
  for (const [name, { sim, names }] of Object.entries(missions)) {
    const shown = listed.json.missions[name]
    assert.deepEqual(Object.keys(shown.examples), names)
    for (const example of names) {
      const plan = sim.examples()[example]
      assert.equal(shown.examples[example].link, linkFor(name, plan))
      assert.deepEqual(shown.examples[example].result, plain(sim.simulate(plan)))
    }
  }
})

test('run replays pasted mission links locally and names the matching example', () => {
  for (const [name, example] of [['mothership', 'intercept'], ['command', 'local']]) {
    const sim = missions[name].sim
    const plan = sim.examples()[example]
    const link = linkFor(name, plan)
    const ran = cli('run', link)
    assert.equal(ran.status, 0, ran.stderr)
    assert.deepEqual([ran.json.mission, ran.json.example, ran.json.link], [name, example, link])
    assert.deepEqual(ran.json.result, plain(sim.simulate(plan)))
  }
})

test('run rejects mission links with missing, damaged, swapped, or foreign URLs', () => {
  const ship = Mothership.encode(Mothership.examples().intercept)
  for (const [input, reason] of [
    [site + 'command.html', /no plan/],
    [site + 'mothership.html#not-a-plan', /damaged/],
    [site + 'command.html' + ship, /damaged/],
    ['https://example.com/saucer-siege/mothership.html' + ship, /whole mission link/]
  ]) {
    const ran = cli('run', input)
    assert.deepEqual([ran.status, ran.stdout], [1, ''], input)
    assert.match(ran.stderr, reason, input)
  }
})
