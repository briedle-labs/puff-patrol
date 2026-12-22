const SiegeSave = (() => {
  const node = typeof module !== 'undefined'
  const campaign = node ? require('./siege.js') : Siege
  const forces = node ? require('./forces.js') : Forces
  const { board, ranks, arm } = node ? require('./command.js') : Command

  const counters = ['wave','gold','lives','pops','charge','strikes','totalDamage','waveDamage','bestShot','waveBest']
  const planning = {
    build:['pad'], upgrade:['pad','id'], sell:['pad'], aim:['pad','id'],
    move:['x','y'], skill:['id'], tech:['id']
  }

  const slot = mode => 'xeno-watch:siege-' + mode + ':1'
  const within = (v, max = Infinity) => Number.isFinite(v) && v >= 0 && v <= max

  // A save is the state after the last cleared wave plus the orders planned since.
  // Reload, undo and retry all rebuild from these, so a wave in progress is never saved.
  function snapshot({ game, hero, rank, merit, skills, salvage }) {
    const start = {
      rank, merit, skills:[...skills], hero:[hero.x,hero.y],
      salvage:salvage || game.tech[0] || null,
      towers:game.towers.map(t => t && (t.target ? [t.unit,t.target] : [t.unit]))
    }
    for (const key of counters) start[key] = game[key]
    return start
  }

  function restore(mode, start) {
    const run = campaign.create(mode)
    const { game, hero } = run
    if (!start || !counters.every(key => within(start[key])) || !within(start.merit) ||
        !Number.isInteger(start.wave) || start.wave > forces.waves.length ||
        !Number.isInteger(start.rank) || !within(start.rank,ranks.length - 1) ||
        !start.lives || start.lives > game.lives || !Array.isArray(start.skills) ||
        !Array.isArray(start.hero) || !within(start.hero[0],board.width) || !within(start.hero[1],board.height) ||
        !Array.isArray(start.towers) || start.towers.length !== game.towers.length) return null
    for (const key of counters) game[key] = start[key]
    run.rank = start.rank
    run.merit = start.merit
    ;[hero.x, hero.y] = start.hero
    if (!start.skills.every(id => campaign.order(run,{ kind:'skill', id }))) return null
    if (start.salvage) {
      if (start.wave < forces.flyover.wave) return null
      run.salvage = true
      if (start.salvage !== true && !campaign.order(run,{ kind:'tech', id:start.salvage })) return null
    }
    const advanced = campaign.engine(mode).unlocked(game,forces.rules(mode).upgrades.evolveAfter)
    for (const [pad, saved] of start.towers.entries()) {
      if (saved === null) continue
      const [unit, target] = Array.isArray(saved) ? saved : []
      if (typeof unit !== 'string' || !Object.hasOwn(forces.units,unit)) return null
      const { type, level } = forces.units[unit]
      if (level === 3 && !advanced) return null
      game.towers[pad] = { unit, type, level, cooldown:0 }
      if (target !== undefined && !campaign.order(run,{ kind:'aim', pad, id:target })) return null
    }
    arm(run,campaign.kit(run))
    if (game.wave === forces.waves.length) game.phase = 'won'
    return run
  }

  function planned(action) {
    if (!Object.hasOwn(planning,action?.kind)) return null
    return Object.fromEntries(['kind',...planning[action.kind]].map(field => [field,action[field]]))
  }

  function record(plan, action) {
    if (action.kind === 'move' && plan.at(-1)?.kind === 'move') plan[plan.length - 1] = action
    else plan.push(action)
  }

  function replay(mode, saved, orders) {
    const run = restore(mode,saved)
    if (!run) return null
    const start = snapshot(run)
    const plan = []
    for (const raw of orders) {
      const action = planned(raw)
      if (action && campaign.order(run,action)) record(plan,action)
    }
    return { run, start, plan }
  }

  function parse(mode, text) {
    try {
      const { start, plan } = JSON.parse(text)
      return replay(mode,start,Array.isArray(plan) ? plan : [])
    } catch { return null }
  }

  function fresh(mode) {
    const run = campaign.create(mode)
    return { run, start:snapshot(run), plan:[] }
  }

  function open(mode, storage) {
    let text = null
    let persistent = true
    try { text = storage.getItem(slot(mode)) }
    catch { persistent = false }
    let state = parse(mode,text) || fresh(mode)

    function save() {
      const { start, plan } = state
      try {
        if (start.wave || plan.length) storage.setItem(slot(mode),JSON.stringify({ start, plan }))
        else storage.removeItem(slot(mode))
        persistent = true
      } catch { persistent = false }
    }

    function order(action) {
      const edit = state.run.game.phase === 'ready' && planned(action)
      if (!campaign.order(state.run,action)) return false
      if (edit) {
        record(state.plan,edit)
        save()
      }
      return true
    }

    function step() {
      const { run } = state
      const running = run.game.phase === 'running'
      const events = campaign.step(run)
      if (running && ['ready','won'].includes(run.game.phase)) {
        state = { run, start:snapshot(run), plan:[] }
        save()
      }
      return events
    }

    function retry() {
      if (state.run.game.phase === 'won') return false
      state = replay(mode,state.start,[])
      save()
      return true
    }

    function canUndo() {
      return state.run.game.phase === 'ready' && state.plan.length > 0
    }

    function undo() {
      if (!canUndo()) return false
      state = replay(mode,state.start,state.plan.slice(0,-1))
      save()
      return true
    }

    function reset() {
      state = fresh(mode)
      save()
    }

    return { order, step, retry, reset, undo, canUndo,
      get run() { return state.run }, get persistent() { return persistent } }
  }

  function summary(mode, storage) {
    const { run:{ game }, canUndo } = open(mode,storage)
    if (!game.wave && !canUndo()) return null
    const won = game.phase === 'won'
    return { wave:won ? game.wave : game.wave + 1, won }
  }

  return { open, summary }
})()

if (typeof module !== 'undefined') module.exports = SiegeSave
