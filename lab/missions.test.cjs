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
      assert.match(listed.json.summary, new RegExp(`${example} ends with ${shown.examples[example].result.shields} shields`))
    }
  }
})

test('run replays a pasted mission link locally and names the example it matches', () => {
  for (const [name, { sim, names }] of Object.entries(missions)) {
    for (const example of names) {
      const plan = sim.examples()[example]
      const link = linkFor(name, plan)
      const ran = cli('run', link)
      assert.equal(ran.status, 0, ran.stderr)
      assert.equal(ran.json.mission, name)
      assert.equal(ran.json.example, example)
      assert.equal(ran.json.link, link)
      assert.deepEqual(ran.json.result, plain(sim.simulate(plan)))
      assert.match(ran.json.summary, new RegExp(`the ${example} example, ends with ${ran.json.result.shields} shields`))
    }
  }
})

test('run rejects mission links with a missing, damaged or swapped plan and links from other sites', () => {
  const ship = Mothership.encode(Mothership.examples().intercept)
  const order = Command.encode(Command.examples().local)
  for (const [input, reason] of [
    [site + 'command.html', /no plan/],
    [site + 'mothership.html#', /no plan/],
    [site + 'mothership.html#not-a-plan', /damaged/],
    [site + 'command.html#%E0%A4%A', /damaged/],
    [site + 'command.html' + ship, /damaged/],
    [site + 'mothership.html' + order, /damaged/],
    ['https://example.com/saucer-siege/mothership.html' + ship, /whole mission link/],
    ['http://briedle-labs.github.io/saucer-siege/command.html' + order, /whole mission link/]
  ]) {
    const ran = cli('run', input)
    assert.equal(ran.status, 1, input)
    assert.equal(ran.stdout, '', input)
    assert.match(ran.stderr, reason, input)
  }
  assert.match(cli('jump').stderr, /missions \| run \[file, hash or mission link\]/)
})
