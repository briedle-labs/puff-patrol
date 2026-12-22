const fs = require('node:fs')
const rules = require('../rules.js')
const Lab = require('./runner.js')
const LabSearch = require('./search.js')
const LabStrikes = require('./strikes.js')

const site = 'https://briedle-labs.github.io/saucer-siege/'
const page = site + 'lab.html'
const usage = 'Usage: node lab/cli.cjs tesla | strikes | missions | run [file, hash or mission link] | find [file or hash] [limit]'
const seconds = frames => (frames / 60).toFixed(1) + 's'
const missions = {
  mothership: { title: 'Mothership', load: () => require('../mothership.js') },
  command: { title: 'Command', load: () => require('../command.js') }
}
const missionLink = /^https:\/\/briedle-labs\.github\.io\/saucer-siege\/(mothership|command)\.html(#.*)?$/

function load(arg) {
  if (arg === undefined) return Lab.preset()
  const at = arg.search(/(^|#)(lab|aim)=/)
  if (at >= 0) return Lab.decode(arg.slice(at).replace(/^#/, ''))
  const data = JSON.parse(fs.readFileSync(arg, 'utf8'))
  return Lab.decode(Lab.encode(data.best?.scenario ?? data.scenario ?? data))
}

function towers(list) {
  if (!list.length) return 'no towers'
  return list.map(t => {
    const priority = t.target === 'last' ? ' (Last)' : t.target === 'weakest' ? ' (Weakest)' : ''
    return `${rules.towers[t.type].name} L${t.level} on pad ${t.pad}${priority}`
  }).join(' + ')
}

function outcome(result) {
  const leak = result.breach && `, first leak a ${result.breach.type} at ${seconds(result.breach.frame)} with ${result.breach.hp} of ${result.breach.maxHp} hull`
  if (result.perfect) return `perfect wave, all ${result.shields} shields`
  if (result.shields) return `kept ${result.shields} of ${rules.lives} shields${leak}`
  return `base fell at ${seconds(result.frames)} after ${result.kills} kills${leak}`
}

function entry(scenario, result) {
  const hash = Lab.encode(scenario)
  return { defense: towers(scenario.towers), outcome: outcome(result), spent: result.spent, scenario, result, hash, link: page + hash }
}

function played(name, sim, plan) {
  const hash = sim.encode(plan)
  return { plan, result: sim.simulate(plan), hash, link: site + name + '.html' + hash }
}

function decodeMission(arg) {
  const [, name, hash = ''] = missionLink.exec(arg) ??
    fail(`Paste a whole mission link starting ${site}mothership.html# or ${site}command.html#`)
  const { title, load } = missions[name]
  if (hash.length < 2) fail(`This ${title} link has no plan. Paste the whole link, including everything after #`)
  const sim = load()
  let plan, back
  try {
    plan = sim.decode(hash)
    back = plan !== null && typeof plan === 'object' ? sim.encode(plan) : null
  } catch (error) {
    back = error
  }
  if (back !== hash) fail(`This ${title} link is damaged or incomplete${back instanceof Error ? ` (${back.message})` : ''}. Paste the whole link again`)
  return { name, title, sim, plan }
}

function runMission(arg) {
  const { name, title, sim, plan } = decodeMission(arg)
  const shown = played(name, sim, plan)
  const example = Object.entries(sim.examples()).find(([, p]) => sim.encode(p) === shown.hash)?.[0] ?? null
  return {
    summary: `${title} link${example ? `, the ${example} example,` : ''} ends with ${shown.result.shields} shields.`,
    mission: name, example, ...shown
  }
}

function listMissions() {
  const shown = {}
  const lines = Object.entries(missions).map(([name, { title, load }]) => {
    const sim = load()
    const examples = Object.fromEntries(Object.entries(sim.examples()).map(([key, plan]) => [key, played(name, sim, plan)]))
    shown[name] = { page: site + name + '.html', examples }
    return `${title}: ` + Object.entries(examples).map(([key, e]) => `${key} ends with ${e.result.shields} shields`).join(', ')
  })
  return { summary: lines.join('. ') + '.', missions: shown }
}

function fail(message) {
  throw new Error(message)
}

function run(args) {
  if (/(mothership|command)\.html/.test(args[0] ?? '')) return runMission(args[0])
  const scenario = load(args[0])
  const shown = entry(scenario, Lab.run(scenario))
  const ships = scenario.groups.reduce((sum, g) => sum + g.count, 0)
  return {
    summary: `Wave ${scenario.wave}, ${ships} ships${scenario.hero ? ' and the hero' : ''}, ${shown.defense} ` +
      `(${shown.spent} of ${scenario.budget} credits): ${shown.outcome}.`,
    ...shown
  }
}

function find(args) {
  const lone = args.length === 1 && /^\d+$/.test(args[0]) && !fs.existsSync(args[0])
  const [input, text = '250'] = lone ? [undefined, args[0]] : args
  if (!/^[1-9]\d*$/.test(text)) throw new Error('The limit must be a whole number of runs, 1 or more')
  const limit = Number(text)
  const scenario = load(input)
  const yours = entry(scenario, Lab.run(scenario))
  const found = LabSearch.find(scenario, { limit })
  const best = entry(found.scenario, found.result)
  const gain = LabSearch.better(found.result, yours.result)
  const verdict = !gain ? `No better defense found than yours, ${yours.defense} (${yours.spent} credits): ${yours.outcome}.` :
    `Found ${best.defense} for ${best.spent} credits: ${best.outcome}. Yours, ${yours.defense} for ${yours.spent} credits: ${yours.outcome}.`
  const scope = `Checked ${found.tested} runs over ${found.total} plans: yours, every one-tower change to it, and every one- and ` +
    `two-tower defense on any pad at levels 1 to 3 within ${scenario.budget} credits, keeping the fleet, hero, inputs and target priority on each pad fixed.`
  const reach = found.exhaustive ? 'No plan left unrun can beat this result.' :
    `Stopped at the limit of ${limit} runs. Rerun with a higher limit to cover the rest.`
  return { summary: `${verdict} ${scope} ${reach}`, tested: found.tested, total: found.total, exhaustive: found.exhaustive, limit, yours, best }
}

function strikes() {
  const { scenario, barrier, idle, strikes } = LabStrikes.sweep(LabStrikes.boss(), { count: 100 })
  const windows = []
  for (const s of strikes) {
    const last = windows.at(-1)
    if (last?.held === s.held) last.to = s.frame
    else windows.push({ held: s.held, from: s.frame, to: s.frame })
  }
  const matched = strikes.filter(s => s.matches).length
  const held = strikes.filter(s => s.held), fell = strikes.filter(s => !s.held)
  const spans = windows.map(w => `${w.held ? 'hold' : 'fall'} from ${seconds(w.from)} to ${seconds(w.to)}`).join(', then ')
  const summary = `Vega wave 12: ${towers(scenario.towers)} (${idle.spent} credits) and the hero face the Mothership. ` +
    `It raises its barrier at ${seconds(barrier)} (frame ${barrier}). With no strike, ${outcome(idle)}. ` +
    `From one snapshot at that frame, ${strikes.length} strikes at the boss on distinct frames: ${held.length} hold, ${fell.length} fall. ` +
    `Strikes ${spans}. ${matched} of ${strikes.length} final states match a replay from frame 0.`
  if (matched < strikes.length) process.exitCode = 1
  const example = s => s && { frame: s.frame, ...entry(s.scenario, s.result) }
  return {
    summary, barrier, windows,
    examples: { held: example(held[0]), fell: example(fell.find(s => s.frame > (held[0]?.frame ?? -1)) ?? fell[0]) },
    noStrike: entry(scenario, idle),
    timings: strikes.map(s => ({ frame: s.frame, afterBarrier: s.frame - barrier, x: s.x, y: s.y, landed: s.landed,
      held: s.held, shields: s.result.shields, kills: s.result.kills, matches: s.matches }))
  }
}

function tesla() {
  const rows = Lab.tesla()
  const rank = [...rows].sort((a, b) => b.perfectWaves - a.perfectWaves || b.shields - a.shields || a.pad - b.pad)
  const line = r => `pad ${r.pad} keeps ${r.perfectWaves} of ${r.waves.length} waves perfect and ends with ${r.shields} shields` +
    (r.breach ? `. ${r.breach.text}` : '')
  return { summary: `A lone Tesla from wave 1, upgraded whenever affordable. Best: ${line(rank[0])}. Worst: ${line(rank.at(-1))}.`, rows }
}

function show(value) {
  return JSON.stringify(value, null, 2)
    .replace(/\{\n\s+([^{}[\]]*?)\n\s*\}/g, (_, body) => '{ ' + body.replace(/\n\s+/g, ' ') + ' }')
    .replace(/\[\n\s+([^{}[\]]*?)\n\s*\]/g, (_, body) => '[' + body.replace(/\n\s+/g, ' ') + ']')
}

const commands = { tesla, strikes, missions: listMissions, run, find }
const [name, ...args] = process.argv.slice(2)
if (!Object.hasOwn(commands, name ?? '')) {
  console.error(usage)
  process.exitCode = 2
} else {
  try {
    console.log(show(commands[name](args)))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
