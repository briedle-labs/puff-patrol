const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { measure, compare } = require('./balance.cjs')

const repo = path.join(__dirname, '..')
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'balance-test-'))
after(() => fs.rmSync(scratch, { recursive: true, force: true }))

function tree(file, from, to) {
  const root = fs.mkdtempSync(path.join(scratch, 'tree-'))
  for (const name of fs.readdirSync(repo)) if (name.endsWith('.js')) fs.copyFileSync(path.join(repo, name), path.join(root, name))
  fs.cpSync(path.join(repo, 'lab'), path.join(root, 'lab'), { recursive: true })
  const source = fs.readFileSync(path.join(root, file), 'utf8')
  assert.equal(source.split(from).length, 2, `${file} should contain ${from} once`)
  fs.writeFileSync(path.join(root, file), source.replace(from, to))
  return root
}

const base = measure(repo)
const head = measure(repo, repo, { replay: true })
const noWarp = tree('rules.js', 'jump: 240', 'jump: 0')
const noWarpHead = measure(noWarp, noWarp, { replay: true })
const withBlink = new Set(['extra-blink', 'soldier-stays', 'soldier-moves'])

test('an identical rerun stays quiet', () => {
  const verdict = compare(base, head)
  assert.deepEqual([verdict.code, verdict.changed], [0, []])
  assert.match(verdict.report, /No outcome changed/)
})

test('a deliberate rule change is caught only where a Blink flies', () => {
  const verdict = compare(base, noWarpHead)
  assert.equal(verdict.code, 1)
  assert.ok(verdict.changed.includes('extra-blink') && verdict.changed.includes('soldier-stays'))
  assert.deepEqual(verdict.changed.filter(id => !withBlink.has(id)), [])
  assert.match(verdict.report, /→/)
  assert.match(verdict.report, /`Balance:`/)
})

test('broken rules fail even with an explanation', () => {
  const renamed = tree('rules.js', "storm:  { name: 'Tesla'", "tesla:  { name: 'Tesla'")
  const verdict = compare(base, measure(renamed, renamed, { replay: true }), 'Renamed the Tesla')
  assert.equal(verdict.code, 2)
  assert.match(verdict.report, /### Broken/)
})

test('a replay that disagrees with the instant run fails', () => {
  const leaky = tree('game.js', 'distanceAlongPath, chill: 0 }', 'distanceAlongPath: distanceAlongPath + (spawn.count = (spawn.count ?? 0) + 1) % 9, chill: 0 }')
  const verdict = compare(base, measure(leaky, leaky, { replay: true }), 'Ships spawn a little apart')
  assert.equal(verdict.code, 2)
  assert.match(verdict.report, /### Broken\n\n- Challenges: replay mismatch/)
})

test('an incomplete comparison cannot claim that all outcomes stayed the same', () => {
  const verdict = compare({ ...base, rows: new Map(), errors: ['engine unavailable'] }, head)
  assert.match(verdict.report, /no comparison/)
  assert.doesNotMatch(verdict.report, /No outcome changed/)
})

test('the command fails an unexplained change and passes one explained in the pull request', () => {
  const run = body => spawnSync(process.execPath, [path.join(__dirname, 'balance.cjs'), '--base', repo, '--head', noWarp],
    { encoding: 'utf8', env: { ...process.env, PR_BODY: body } })
  assert.equal(run('## Why\nFaster fights.').status, 1)
  const explained = run('## Why\r\nFaster fights.\r\n\r\nBalance: Blinks no longer warp past the Tesla.\r\n')
  assert.equal(explained.status, 0, explained.stderr)
  assert.match(explained.stdout, /> Balance: Blinks no longer warp past the Tesla\.\n/)
})
