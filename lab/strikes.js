const LabStrikes = (() => {
  const node = typeof module !== 'undefined'
  const rules = node ? require('../rules.js') : RULES
  const lab = node ? require('./runner.js') : Lab

  function boss() {
    const scenario = lab.scenario(12)
    scenario.hero = true
    scenario.towers = [
      { pad: 0, type: 'cannon', level: 3 }, { pad: 1, type: 'frost', level: 2 }, { pad: 2, type: 'storm', level: 3 },
      { pad: 8, type: 'storm', level: 3 }, { pad: 9, type: 'frost', level: 3 }
    ]
    scenario.budget = scenario.towers.reduce((sum, t) => sum + rules.towers[t.type].cost * t.level, 0)
    return scenario
  }

  const finish = session => {
    while (!session.done) lab.step(session)
    return session
  }

  function sweep(scenario, { count = 100 } = {}) {
    const start = lab.create(scenario)
    while (!start.done && !lab.step(start).some(e => e.kind === 'barrier')) {}
    if (start.done) throw new Error('No ship raises a barrier in this wave')
    const snapshot = lab.snapshot(start)
    const idle = lab.result(finish(lab.snapshot(snapshot)))
    const span = idle.frames - snapshot.frame
    if (span < count) throw new Error(`Only ${span} frames follow the barrier, too few for ${count} strike timings`)
    const strikes = Array.from({ length: count }, (_, k) => {
      const frame = snapshot.frame + Math.floor(k * span / count)
      const branch = lab.snapshot(snapshot)
      while (branch.frame < frame) lab.step(branch)
      const target = branch.game.enemies.find(e => rules.enemies[e.type].barrier)
      const landed = !!target && lab.act(branch, { kind: 'strike', x: target.x, y: target.y }).length > 0
      const result = lab.result(finish(branch))
      const replay = finish(lab.create(branch.scenario))
      const aim = branch.scenario.actions.at(-1)
      return {
        frame, x: landed ? aim.x : null, y: landed ? aim.y : null, landed, held: result.shields > 0, result,
        scenario: branch.scenario, matches: JSON.stringify(replay) === JSON.stringify(branch)
      }
    })
    return { scenario: start.scenario, barrier: snapshot.frame, idle, strikes }
  }

  return { boss, sweep }
})()

if (typeof module !== 'undefined') module.exports = LabStrikes
