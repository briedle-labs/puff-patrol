const SiegeSave = (() => {
  const node = typeof module !== 'undefined'
  const campaign = node ? require('./siege.js') : Siege
  const forces = node ? require('./forces.js') : Forces
  const { board, ranks, arm } = node ? require('./command.js') : Command

  const counters = ['wave','gold','lives','pops','charge','strikes','totalDamage','waveDamage','bestShot','waveBest']
  const planning = {
    build:['pad'], upgrade:['pad','id'], sell:['pad'], aim:['pad','id'],
    move:['x','y'], skill:['id'], tech:['id'], merge:['pad','from'], contract:[]
  }

  // Saves from before seeds existed. This one offers the three upgrades they could already choose.
  const legacySeed = 113

  const slot = mode => 'xeno-watch:siege-' + mode + ':1'
  const recordSlot = mode => 'xeno-watch:siege-' + mode + '-record:1'
  const within = (v, max = Infinity) => Number.isFinite(v) && v >= 0 && v <= max

  const kept = 3

  const tallies = ['retries','contracts','spent']
  const squad = ({ unit, target, platoon }) => platoon ? [unit,target || 'first',1] : target ? [unit,target] : [unit]

  function snapshot(run) {
    const { game, hero, rank, merit, skills, salvage, nuked, seed } = run
    const start = {
      rank, merit, skills:[...skills], hero:[hero.x,hero.y],
      salvage, tech:[...game.tech],
      towers:game.towers.map(t => t && squad(t))
    }
    for (const key of counters) start[key] = game[key]
    for (const key of tallies) start[key] = run[key]
    return Object.assign(start,{ nuked, seed })
  }

  // Before contracts, salvage was true while unclaimed, then the one id claimed.
  function salvaged({ salvage, tech, wave }) {
    if (salvage === true || typeof salvage === 'string') {
      if (wave < forces.flyover.wave) return null
      ;[salvage, tech] = salvage === true ? [1,[]] : [0,[salvage]]
    }
    salvage ??= 0
    tech ??= []
    const known = Array.isArray(tech) && new Set(tech).size === tech.length &&
      tech.every(id => typeof id === 'string' && Object.hasOwn(forces.salvage,id))
    return known && Number.isInteger(salvage) && within(salvage,Object.keys(forces.salvage).length - tech.length) ? { salvage, tech } : null
  }

  function restore(mode, start) {
    const seed = Number.isInteger(start?.seed) ? start.seed : legacySeed
    const run = campaign.create(mode,seed)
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
    const loot = salvaged(start)
    if (!loot) return null
    run.salvage = loot.salvage
    game.tech = [...loot.tech]
    for (const key of tallies) if (within(start[key])) run[key] = start[key]
    run.nuked = start.nuked === true
    const advanced = campaign.engine(mode).unlocked(game,forces.rules(mode).upgrades.evolveAfter)
    for (const [pad, saved] of start.towers.entries()) {
      if (saved === null) continue
      const [unit, target, platoon] = Array.isArray(saved) ? saved : []
      if (typeof unit !== 'string' || !Object.hasOwn(forces.units,unit)) return null
      const { type, level } = forces.units[unit]
      if (level === 3 && !advanced || platoon && level !== forces.platoon.level) return null
      game.towers[pad] = { unit, type, level, cooldown:0, ...(platoon && { platoon:true }) }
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

  function jot(plan, action) {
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
      if (action && campaign.order(run,action)) jot(plan,action)
    }
    return { run, start, plan }
  }

  // The waves before this one, oldest first, each with its plan. A damaged one costs only itself.
  function recalled(mode, earlier, wave) {
    if (!Array.isArray(earlier)) return []
    return earlier.filter(was => was?.start?.wave < wave && Array.isArray(was.plan) && restore(mode,was.start))
      .sort((a, b) => a.start.wave - b.start.wave).filter(({ start }, i, all) => start.wave !== all[i + 1]?.start.wave).slice(-kept)
  }

  function parse(mode, text) {
    try {
      const { start, plan, earlier, falls } = JSON.parse(text)
      const state = replay(mode,start,Array.isArray(plan) ? plan : [])
      return state && { ...state, earlier:recalled(mode,earlier,start.wave), falls:Number.isInteger(falls) && falls > 0 ? falls : 0 }
    } catch { return null }
  }

  function fresh(mode, seed) {
    const run = campaign.create(mode,seed)
    return { run, start:snapshot(run), plan:[], earlier:[], falls:0 }
  }

  function record(mode, storage) {
    try {
      const { shields, medals } = JSON.parse(storage.getItem(recordSlot(mode)))
      const known = Object.keys(forces.medals).filter(id => medals.includes(id))
      if (Number.isInteger(shields) && shields > 0) return { shields, medals:known }
    } catch {}
    return { shields:0, medals:[] }
  }

  function celebrate(mode, run, storage) {
    const best = record(mode,storage)
    const earned = campaign.medals(run).filter(({ state }) => state === 'earned').map(({ id }) => id)
    const shields = Math.max(best.shields,run.game.lives)
    const medals = Object.keys(forces.medals).filter(id => best.medals.includes(id) || earned.includes(id))
    try { storage.setItem(recordSlot(mode),JSON.stringify({ shields, medals })) } catch {}
  }

  function open(mode, storage, seed) {
    let text = null
    let persistent = true
    try { text = storage.getItem(slot(mode)) }
    catch { persistent = false }
    let state = parse(mode,text) || fresh(mode,seed)

    function save() {
      const { start, plan, earlier, falls } = state
      try {
        if (start.wave || start.retries || plan.length) {
          storage.setItem(slot(mode),JSON.stringify({ start, plan, ...(earlier.length && { earlier }), ...(falls && { falls }) }))
        }
        else storage.removeItem(slot(mode))
        persistent = true
      } catch { persistent = false }
    }

    function order(action) {
      const edit = state.run.game.phase === 'ready' && planned(action)
      if (!campaign.order(state.run,action)) return false
      if (edit) {
        jot(state.plan,edit)
        save()
      }
      return true
    }

    function step() {
      const { run } = state
      const running = run.game.phase === 'running'
      const events = campaign.step(run)
      if (running && ['ready','won'].includes(run.game.phase)) {
        state = { run, start:snapshot(run), plan:[], earlier:[...state.earlier, { start:state.start, plan:state.plan }].slice(-kept), falls:0 }
        save()
        if (run.game.phase === 'won') celebrate(mode,run,storage)
      }
      if (running && run.game.phase === 'lost') {
        state.start.retries = ++run.retries
        state.falls++
        save()
      }
      return events
    }

    // Clearing a plan before launch retries nothing, and a loss was counted when it happened.
    function retry({ keep = false } = {}) {
      const { start, plan, run:{ game:{ phase } } } = state
      if (phase === 'won') return false
      const retries = start.retries + (phase === 'running' ? 1 : 0)
      state = { ...state, ...replay(mode,{ ...start, retries },keep ? plan : []) }
      save()
      return true
    }

    // Reopens the plan an earlier wave began with. Going back is one retry, and the loss that led here already was one.
    function back(wave) {
      const { run:{ game:{ phase } }, earlier } = state
      const was = phase !== 'won' && earlier.find(({ start }) => start.wave === wave - 1)
      if (!was) return false
      const retries = state.start.retries + (phase === 'lost' ? 0 : 1)
      state = { ...replay(mode,{ ...was.start, retries },was.plan), earlier:earlier.filter(({ start }) => start.wave < was.start.wave), falls:0 }
      save()
      return true
    }

    function canUndo() {
      return state.run.game.phase === 'ready' && state.plan.length > 0
    }

    function undo() {
      if (!canUndo()) return false
      state = { ...state, ...replay(mode,state.start,state.plan.slice(0,-1)) }
      save()
      return true
    }

    function reset(seed) {
      state = fresh(mode,seed)
      save()
    }

    // The waves this campaign can return to, with the shields each began with, and how often this one was lost.
    function past() {
      const { start, earlier, falls } = state
      return { shields:start.lives, falls, waves:earlier.map(({ start }) => ({ wave:start.wave + 1, shields:start.lives })) }
    }

    return { order, step, retry, back, past, reset, undo, canUndo,
      get run() { return state.run }, get persistent() { return persistent } }
  }

  function summary(mode, storage) {
    const { run:{ game }, canUndo } = open(mode,storage)
    if (!game.wave && !canUndo()) return null
    const won = game.phase === 'won'
    return { wave:won ? game.wave : game.wave + 1, won }
  }

  return { open, summary, record }
})()

if (typeof module !== 'undefined') module.exports = SiegeSave
