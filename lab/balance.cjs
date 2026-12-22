// Balance check. Plays curated Lab challenges on a base tree and a head tree and reports what changed.
//   node lab/balance.cjs                     measure this tree and check its replays
//   node lab/balance.cjs --base <checkout>   compare <checkout> (base) with this tree (head)
// Both trees run this tree's lab/ harness, so a base without the Lab still compares.
// Exit 0 when quiet or explained, 1 when outcomes changed without a `Balance:` line in PR_BODY,
// 2 when head rules are broken or a replay disagrees with the instant run.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const maxFrames = 60 * 60 * 60
const bend = { x: 252, y: 350 }

const CHALLENGES = [
  { id: 'stock-tesla', title: 'Wave 5, lone Tesla', setup: Lab => ({ ...Lab.preset(), groups: Lab.scenario(5).groups, hero: false }) },
  { id: 'extra-blink', title: 'Wave 5 + Blink, lone Tesla', setup: Lab => ({ ...Lab.preset(), hero: false }) },
  { id: 'soldier-stays', title: 'Hero drill, soldier stays home', setup: Lab => Lab.preset() },
  { id: 'soldier-moves', title: 'Hero drill, soldier holds the bend', setup: Lab => ({ ...Lab.preset(), actions: [{ frame: 0, kind: 'move', ...bend }] }) }
]

const text = value => String(value ?? 'none')
const yes = value => value ? 'yes' : 'no'
const frame = value => value === null ? 'none' : `frame ${value} (${(value / 60).toFixed(1)}s)`
const challengeColumns = [['perfect', 'Perfect', yes], ['shields', 'Shields', text], ['firstLeak', 'First leak', frame],
  ['spent', 'Spent', text], ['kills', 'Kills', text], ['frames', 'Frames', text]]

const TABLES = [
  {
    title: 'Challenges', columns: challengeColumns,
    rows: (Lab, replay) => CHALLENGES.map(({ id, title, setup }) => {
      const scenario = setup(Lab)
      const result = Lab.run(scenario)
      if (replay) checkReplay(Lab, scenario, result)
      return { id, title, result, hash: Lab.encode(scenario) }
    })
  },
  {
    title: 'Single-Tesla sweep, waves 1-10', columns: [['perfectWaves', 'Perfect waves', text],
      ['firstLeakWave', 'First leak wave', text], ['shields', 'Shields', text], ['spent', 'Spent', text]],
    rows: Lab => Lab.tesla().map(result => ({ id: 'tesla-pad-' + result.pad, title: 'Tesla on pad ' + result.pad, result }))
  }
]

function finish(Lab, session) {
  while (!session.done) {
    Lab.step(session)
    if (session.frame > maxFrames) throw new Error('a replay never finished')
  }
  return Lab.result(session)
}

// A watched replay, a branch from a mid-wave snapshot and a shared link must all match the instant run.
function checkReplay(Lab, scenario, instant) {
  const session = Lab.create(scenario)
  while (session.frame < Math.floor(instant.frames / 2) && !session.done) Lab.step(session)
  const branch = Lab.snapshot(session)
  const views = { replay: finish(Lab, session), branch: finish(Lab, branch), 'shared link': Lab.run(Lab.decode(Lab.encode(scenario))) }
  for (const [view, result] of Object.entries(views)) {
    const key = challengeColumns.map(([key]) => key).find(key => !Object.is(result[key], instant[key]))
    if (key) throw new Error(`replay mismatch: the ${view} gave ${key} ${result[key]}, the instant run ${instant[key]}`)
  }
}

function copyScripts(from, to) {
  fs.mkdirSync(to, { recursive: true })
  for (const name of fs.readdirSync(from)) {
    if (/\.(c?js|json)$/.test(name)) fs.copyFileSync(path.join(from, name), path.join(to, name))
  }
}

// Stage the engine files of one tree under the lab/ harness of another, so each side loads its own rules.
function load(engineRoot, labRoot) {
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'saucer-balance-'))
  try {
    copyScripts(engineRoot, stage)
    copyScripts(path.join(labRoot, 'lab'), path.join(stage, 'lab'))
    return require(path.join(stage, 'lab', 'runner.js'))
  } finally {
    fs.rmSync(stage, { recursive: true, force: true })
  }
}

const valid = value => value === null || typeof value === 'boolean' || Number.isFinite(value)

function measure(engineRoot, labRoot = engineRoot, { replay = false } = {}) {
  const side = { revision: null, rows: new Map(), errors: [] }
  let Lab
  try {
    Lab = load(engineRoot, labRoot)
  } catch (error) {
    side.errors.push('the Lab did not load: ' + error.message)
    return side
  }
  side.revision = Lab.revision
  for (const table of TABLES) {
    try {
      for (const row of table.rows(Lab, replay)) {
        const bad = table.columns.find(([key]) => !valid(row.result[key]))
        if (bad) throw new Error(`${row.title} reported ${bad[0]} ${row.result[bad[0]]}`)
        side.rows.set(row.id, { ...row, table })
      }
    } catch (error) {
      side.errors.push(`${table.title}: ${error.message}`)
    }
  }
  return side
}

function explanation(body) {
  return /^\s*balance:\s*(\S.*)$/im.exec(body ?? '')?.[1].trim() ?? null
}

const same = (a, b) => a.table.columns.every(([key]) => Object.is(a.result[key], b.result[key]))

function compare(base, head, note = null) {
  const changed = [...head.rows.values()].filter(row => base?.rows.has(row.id) && !same(base.rows.get(row.id), row))
  const unmatched = [...head.rows.values()].filter(row => !base?.rows.has(row.id))
  const code = head.errors.length ? 2 : changed.length && !note ? 1 : 0
  const lines = ['## Balance check', '', base
    ? `Head revision \`${head.revision}\` against base revision \`${base.revision}\`.`
    : `Head revision \`${head.revision}\`. No base given, so nothing is compared.`]
  for (const table of TABLES) {
    const rows = [...head.rows.values()].filter(row => row.table === table)
    if (!rows.length) continue
    lines.push('', '### ' + table.title, '', `| ${['Setup', ...table.columns.map(c => c[1])].join(' | ')} |`,
      `|${' --- |'.repeat(table.columns.length + 1)}`)
    for (const row of rows) {
      const before = base?.rows.get(row.id)
      const cells = table.columns.map(([key, , show]) => before && !Object.is(before.result[key], row.result[key])
        ? `**${show(before.result[key])} → ${show(row.result[key])}**` : show(row.result[key]))
      lines.push(`| ${[row.title, ...cells].join(' | ')} |`)
    }
  }
  if (head.errors.length) lines.push('', '### Broken', '', ...head.errors.map(e => '- ' + e), '',
    'Fix the head rules or the Lab before merging. An explanation cannot excuse this.')
  if (base?.errors.length) lines.push('', 'The base could not run everything, so those rows have no comparison:', ...base.errors.map(e => '- ' + e))
  const replayable = [...changed, ...(base ? [] : unmatched)].filter(row => row.hash)
  if (replayable.length) lines.push('', 'Replay in the Lab by opening `lab.html` with the hash:', ...replayable.map(row => `- ${row.title}: \`lab.html${row.hash}\``))
  if (base && !base.errors.length && !unmatched.length && !changed.length && !head.errors.length) lines.push('', 'No outcome changed.')
  if (changed.length) lines.push('', `**${changed.length} outcome${changed.length > 1 ? 's' : ''} changed.**`, '', note
    ? '> Balance: ' + note
    : 'If this is intended, add a line starting with `Balance:` to the pull request description that explains it. Otherwise restore these outcomes.')
  lines.push('', 'Reproduce with `git worktree add --detach ../base origin/main` and `node lab/balance.cjs --base ../base`.', '')
  return { code, changed: changed.map(row => row.id), report: lines.join('\n') }
}

if (require.main === module) {
  const args = process.argv.slice(2)
  const option = name => args.includes(name) ? path.resolve(args[args.indexOf(name) + 1]) : null
  const head = option('--head') ?? path.join(__dirname, '..')
  const base = option('--base')
  for (const root of [head, base]) {
    if (root && !fs.existsSync(path.join(root, 'rules.js'))) {
      console.error(`No Saucer Siege rules at ${root}`)
      process.exit(2)
    }
  }
  const verdict = compare(base && measure(base, head), measure(head, head, { replay: true }), explanation(process.env.PR_BODY))
  process.stdout.write(verdict.report)
  process.exitCode = verdict.code
}

module.exports = { measure, compare }
