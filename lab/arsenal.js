const LabArsenal = (() => {
  const node = typeof module !== 'undefined'
  const rules = node ? require('../rules.js') : RULES
  const forces = node ? require('../forces.js') : Forces
  const engine = (node ? require('../game.js') : Game).withRules({ ...rules, unitStats: forces.stats })
  const lab = node ? require('./runner.js') : Lab
  const search = node ? require('./search.js') : LabSearch
  const dt = 1 / 60
  const slice = 60
  const sides = { classic: 'Classic', experimental: 'Experimental' }

  // Units are bought by promotion, so each price includes every step before it.
  function promotions(id, before = [], paid = 0) {
    const { name, cost, type, level, next } = forces.units[id]
    const path = [...before, name], spent = paid + cost
    return [{ side: 'experimental', name, path, spent, tower: { unit: id, type, level } },
      ...next.flatMap(step => promotions(step, path, spent))]
  }

  const options = [
    ...Object.entries(rules.towers).flatMap(([type, { name, cost }]) => [1, 2, 3].map(level => (
      { side: 'classic', name: name + ' Lv' + level, path: [], spent: cost * level, tower: { type, level } }))),
    ...promotions('infantry')
  ]

  function example() {
    return { ...lab.scenario(5), groups: [{ type: 'bulwark', count: 4, gap: 1.5 }, { type: 'red', count: 10, gap: 0.4 }] }
  }

  function deploy(opening, pad, option) {
    const game = structuredClone(opening)
    game.towers[pad] = { ...option.tower, cooldown: 0 }
    return { option, game, frame: 0, leak: null }
  }

  function fight(run) {
    const { game } = run
    for (let i = 0; i < slice && game.phase === 'running' && run.frame < lab.limits.frames; i++) {
      const leak = engine.tick(game, dt).find(e => e.kind === 'leak')
      if (leak) run.leak ??= { frame: run.frame, type: leak.type }
      run.frame++
    }
    return game.phase !== 'running' || run.frame >= lab.limits.frames
  }

  function report({ option: { side, name, path, spent }, game, frame, leak }) {
    return {
      side, name, path, spent, shields: game.lives, kills: game.pops, frames: frame,
      perfect: game.phase !== 'running' && !game.waveDamage, firstLeak: leak && leak.frame, leaker: leak && leak.type
    }
  }

  // Runs in short slices because a long custom wave can take seconds to test on every option.
  function create(input, pad) {
    const { scenario, game: opening } = lab.create({ ...input, towers: [], hero: false, actions: [] })
    if (!Number.isInteger(pad) || !(pad in opening.towers)) throw new Error('Choose a site from 1 to ' + opening.towers.length)
    const entries = options.filter(o => o.spent <= scenario.budget)
    const over = options.filter(o => o.spent > scenario.budget)
      .map(({ side, name, spent }) => ({ side, name, spent })).sort((a, b) => a.spent - b.spent)
    const rows = []
    let run = null
    function advance(ms = Infinity) {
      const stop = performance.now() + ms
      while (rows.length < entries.length) {
        run ??= deploy(opening, pad, entries[rows.length])
        if (fight(run)) {
          rows.push(report(run))
          run = null
        }
        if (performance.now() >= stop) break
      }
      return rows.length === entries.length
    }
    return { scenario, pad, total: entries.length, over, rows, advance }
  }

  // Both sides sell a Tesla and a Cryo, so every sentence says whose it is.
  function explain(classic, experimental, winner) {
    if (!classic && !experimental) return 'Nothing fits this budget.'
    if (!classic || !experimental) return `Only ${sides[winner]} fits this budget.`
    const [best, rival] = winner === 'classic' ? [classic, experimental] : [experimental, classic]
    const top = `${sides[best.side]}'s ${best.name}`, other = `${sides[rival.side]}'s ${rival.name}`
    if (!best.shields) {
      return 'Nothing holds this wave alone. ' + (winner
        ? `${top} gets closest with ${best.kills} ships down. ${other} downs ${rival.kills}.`
        : `${top} and ${other} both down ${best.kills} ships.`)
    }
    if (best.shields !== rival.shields) {
      return `${top} does better. It keeps ${best.shields}/${rules.lives} shields. ${other} keeps ${rival.shields}.`
    }
    return `Both sides keep ${best.shields}/${rules.lives} shields. ` + (winner
      ? `${top} costs ${rival.spent - best.spent} credits less than ${other}.`
      : `${top} and ${other} cost the same.`)
  }

  function verdict(rows) {
    const ranked = rows.toSorted((a, b) => search.better(a, b) ? -1 : search.better(b, a) ? 1 : 0)
    const [classic, experimental] = Object.keys(sides).map(side => ranked.find(r => r.side === side) || null)
    const even = classic && experimental && classic.shields === experimental.shields &&
      (classic.shields ? classic.spent === experimental.spent : classic.kills === experimental.kills)
    const winner = even || !ranked.length ? null : ranked[0].side
    return { ranked, classic, experimental, winner, text: explain(classic, experimental, winner) }
  }

  return { example, create, verdict }
})()

if (typeof module !== 'undefined') module.exports = LabArsenal
