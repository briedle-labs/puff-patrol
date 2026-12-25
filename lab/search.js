const LabSearch = (() => {
  const node = typeof module !== 'undefined'
  const rules = node ? require('../rules.js') : RULES
  const engine = node ? require('../game.js') : Game
  const lab = node ? require('./runner.js') : Lab
  const types = Object.keys(rules.towers)
  const levels = [1, 2, 3]
  const sample = 4

  const price = ({ type, level }) => rules.towers[type].cost * level
  const cost = towers => towers.reduce((sum, tower) => sum + price(tower), 0)
  const tidy = towers => towers.map(({ pad, type, level }) => ({ pad, type, level })).sort((a, b) => a.pad - b.pad)
  const key = towers => tidy(towers).map(t => t.pad + t.type + t.level).join()

  function better(result, best) {
    if (!best) return true
    if (result.perfect !== best.perfect) return result.perfect
    if (result.shields !== best.shields) return result.shields > best.shields
    if (!result.shields && result.kills !== best.kills) return result.kills > best.kills
    if (!result.shields && result.frames !== best.frames) return result.frames > best.frames
    if (result.spent !== best.spent) return result.spent < best.spent
    return (result.firstLeak ?? Infinity) > (best.firstLeak ?? Infinity)
  }

  function promising(towers, best) {
    return better({ perfect: true, shields: rules.lives, spent: cost(towers), firstLeak: null }, best)
  }

  function estimator(scenario, game) {
    const map = engine.sector(game)
    const first = game.enemies[0]
    const hull = first ? first.maxHp / rules.enemies[first.type].hp : 1
    const lanes = map.paths.length
    const points = map.paths.flatMap(path => {
      const legs = path.slice(1).map(([x, y], i) => ({ from: path[i], dx: x - path[i][0], dy: y - path[i][1], length: Math.hypot(x - path[i][0], y - path[i][1]) }))
      const length = legs.reduce((sum, leg) => sum + leg.length, 0)
      const out = []
      let leg = 0, start = 0
      for (let d = rules.safeEntryPixels; d < length; d += sample) {
        while (d >= start + legs[leg].length) start += legs[leg++].length
        const { from, dx, dy, length: span } = legs[leg]
        out.push({ d, length, x: from[0] + dx * (d - start) / span, y: from[1] + dy * (d - start) / span })
      }
      return out
    })
    const groups = scenario.groups.map(({ type, count, gap }) => {
      const spec = rules.enemies[type]
      const warped = ({ d, length }) => {
        const at = Math.max(length * 0.42, spec.speed * 1.2)
        return !!spec.jump && at + spec.jump < length - 100 && d >= at && d < at + spec.jump
      }
      return { spec, count, gap, hp: spec.hp * hull, open: points.map(p => !warped(p)) }
    })
    const placements = new Map()
    map.pads.forEach(([x, y], pad) => {
      for (const type of types) for (const level of levels) {
        const shot = engine.stats({ type, level })
        const covered = []
        points.forEach((p, i) => { if ((p.x - x) ** 2 + (p.y - y) ** 2 <= shot.range ** 2) covered.push(i) })
        placements.set(pad + type + level, { shot, covered })
      }
    })

    return towers => {
      const placed = towers.map(t => placements.get(t.pad + t.type + t.level))
      const slow = new Float64Array(points.length).fill(1)
      for (const { shot, covered } of placed) {
        if (shot.slow) for (const i of covered) slow[i] = Math.max(slow[i], 1 / (1 - shot.slow))
      }
      let saved = 0, total = 0
      for (const { spec, count, gap, hp, open } of groups) {
        const spacing = spec.speed * gap * lanes
        let damage = 0
        for (const { shot, covered } of placed) {
          let time = 0
          for (const i of covered) if (open[i]) time += slow[i]
          time *= sample / spec.speed / lanes
          const hits = shot.chain ? Math.min(shot.chain, 1 + Math.floor(shot.reach / spacing)) :
            shot.splash ? 1 + 2 * Math.floor(shot.splash / spacing) : shot.targets || 1
          const hit = spec.armor && !shot.pierces ? Math.max(1, shot.damage - spec.armor) : shot.damage
          damage += hit / shot.interval * Math.min(time, gap * hits)
        }
        saved += count * spec.lives * Math.min(1, damage / hp)
        total += count * spec.lives
      }
      return total ? saved / total : 1
    }
  }

  function plans(scenario) {
    const held = new Map(lab.create(scenario).scenario.towers.filter(t => t.target).map(t => [t.pad, t.target]))
    const hold = towers => towers.map(t => held.has(t.pad) ? { ...t, target: held.get(t.pad) } : t)
    const empty = lab.create({ ...scenario, towers: [], actions: [] })
    lab.step(empty)
    const pads = engine.sector(empty.game).pads.length
    const options = []
    for (let pad = 0; pad < pads; pad++) for (const type of types) for (const level of levels) options.push({ pad, type, level })
    const original = tidy(scenario.towers)
    const taken = new Set(original.map(t => t.pad))
    const edits = [
      ...original.flatMap((tower, i) => [
        original.filter((_, j) => j !== i),
        ...options.filter(t => t.pad === tower.pad).map(t => original.with(i, t))
      ]),
      ...options.filter(t => !taken.has(t.pad)).map(t => [...original, t])
    ]
    const pairs = [[]]
    options.forEach((a, i) => {
      pairs.push([a])
      for (const b of options.slice(i + 1)) if (b.pad !== a.pad) pairs.push([a, b])
    })
    const estimate = estimator(scenario, empty.game)
    const seen = new Set([key(original)])
    const rank = list => list.filter(towers => cost(towers) <= scenario.budget).map(tidy)
      .filter(towers => !seen.has(key(towers)) && seen.add(key(towers)))
      .map(towers => ({ towers, score: estimate(towers), spent: cost(towers) }))
      .sort((a, b) => b.score - a.score || a.spent - b.spent).map(p => p.towers)
    return [original, ...rank(edits), ...rank(pairs)].map(hold)
  }

  // `advance` runs plans until `limit` are simulated or `ms` have passed. It skips any that cannot beat the best so far.
  function start(scenario) {
    const list = plans(scenario)
    let best = null, tested = 0, index = 0
    const hopeless = () => best && !promising(list[index], best.result)

    function advance({ limit = Infinity, ms = Infinity }) {
      const stop = performance.now() + ms
      for (let left = limit; index < list.length && left > 0;) {
        if (hopeless()) {
          index++
          continue
        }
        const candidate = { ...scenario, towers: list[index++] }
        const result = lab.run(candidate)
        tested++
        left--
        if (better(result, best?.result)) best = { scenario: candidate, result }
        if (performance.now() >= stop) break
      }
      while (index < list.length && hopeless()) index++
      return { ...best, covered: index, tested, total: list.length, exhaustive: index === list.length }
    }

    return { total: list.length, advance }
  }

  function find(scenario, { limit = 250 } = {}) {
    if (!(limit >= 1)) throw new Error('Search at least one plan')
    return start(scenario).advance({ limit })
  }

  return { plans, better, start, find }
})()

if (typeof module !== 'undefined') module.exports = LabSearch
