const SiegeSave = (() => {
  const node = typeof module !== 'undefined'
  const campaign = node ? require('./siege.js') : Siege
  const forces = node ? require('./forces.js') : Forces
  const { board } = node ? require('./command.js') : Command
  const Past = node ? require('./progress.js') : Progress

  const counters = ['wave','gold','lives','pops','charge','strikes','totalDamage','waveDamage','bestShot','waveBest']
  const planning = {
    build:['pad','id'], evolve:['pad','path'], upgrade:['pad','id'], sell:['pad'], aim:['pad','id'],
    move:['x','y'], skill:['id'], tech:['id'], merge:['pad','from'], contract:[]
  }

  // Saves from before seeds existed. This one offers the three upgrades they could already choose.
  const legacySeed = 113

  // Vega Rift keeps the names it had when it was the only map. A game brought over from the original campaign
  // sits beside the map's own, so neither replaces the other.
  const place = (mode, map) => 'xeno-watch:siege-' + mode + (map === 'vega' ? '' : '-' + map)
  const slot = (mode, map = 'vega', game = 'campaign') => (game === 'classic' ? place(mode,map) + '-classic' : place(mode,map)) + ':1'
  const recordSlot = (mode, map) => place(mode,map) + '-record:1'
  const within = (v, max = Infinity) => Number.isFinite(v) && v >= 0 && v <= max

  const kept = 3
  const purchases = ['build','upgrade','evolve'], ample = 1000

  const tallies = ['retries','contracts','spent']
  // The third entry is 1 for a platoon, or the level of a squad past the third or of any tower. An evolved tower adds its path.
  const squad = ({ unit, type, target, platoon, level, path }) => {
    const rank = platoon ? 1 : !unit || level > 3 ? level : 0
    return rank ? [unit || type,target || 'first',rank,...(path ? [path] : [])] : target ? [unit,target] : [unit]
  }
  const { evolveAfter, masterAfter } = forces.rules().upgrades
  const { towers:built, evolutions } = forces.rules()
  const lastWave = forces.waves().length

  function snapshot(run) {
    const { game, hero, rank, merit, skills, salvage, nukes, nuked, ruins, endless, seed } = run
    const start = {
      rank, merit, skills:[...skills], hero:[hero.x,hero.y],
      salvage, tech:[...game.tech],
      towers:game.towers.map(t => t && squad(t))
    }
    for (const key of counters) start[key] = game[key]
    for (const key of tallies) start[key] = run[key]
    start.swarms = game.swarms
    start.barrage = run.charge
    return Object.assign(start,{ nuked, seed, nukes, ...(ruins.length && { ruins:ruins.map(({ pad, ...lost }) => [pad,...squad(lost)]) }), ...(endless && { endless }) })
  }

  // Before contracts, salvage was true while unclaimed, then the one id claimed.
  function salvaged({ salvage, tech, wave }) {
    if (salvage === true || typeof salvage === 'string') {
      if (wave < 7) return null
      ;[salvage, tech] = salvage === true ? [1,[]] : [0,[salvage]]
    }
    salvage ??= 0
    tech ??= []
    const known = Array.isArray(tech) && new Set(tech).size === tech.length &&
      tech.every(id => typeof id === 'string' && Object.hasOwn(forces.salvage,id))
    return known && Number.isInteger(salvage) && within(salvage,Object.keys(forces.salvage).length - tech.length) ? { salvage, tech } : null
  }

  // Saves from the ten-wave campaign and from the original one carry no nukes. They get what those waves hand out today.
  const passed = (waves, wave) => waves.filter(w => w <= wave).length
  const drafted = (wave, tech) => Math.max(0,passed(forces.drafts,wave) - tech.length)

  function stocked({ nukes, nuked, wave }) {
    if (nukes === undefined) return Math.max(0,Math.min(forces.nuke.hold,Math.floor((wave + 10 - forces.nuke.after) / 10)) - (nuked === true ? 1 : 0))
    return Number.isInteger(nukes) && within(nukes,forces.nuke.hold) ? nukes : null
  }

  // What a defense cost, credits in hand included.
  function worth({ mode, game }) {
    const { stats } = campaign.engine(mode)
    return game.towers.reduce((sum, tower) => sum + (tower ? stats(tower,game).sell / .75 : 0),game.gold)
  }

  function modernize(run, claims) {
    const { game, mode } = run
    for (const id of claims) if (run.salvage && Object.hasOwn(forces.salvage,id) && !game.tech.includes(id)) {
      game.tech.push(id)
      run.salvage--
    }
    run.salvage = Math.max(run.salvage,drafted(game.wave,game.tech))
    run.merit = Math.max(run.merit,forces.ranks[run.rank].merit)
    game.gold = Math.max(game.gold,Math.round(game.gold + (forces.typical[mode][game.wave] || 0) - worth(run)))
  }

  // The orbital strike's own numbers come from the upgrades already claimed.
  function outfit(run) {
    const { game, mode } = run
    const fitted = campaign.engine(mode).newGame(game.sector)
    for (const id of game.tech) campaign.engine(mode).grant(fitted,id)
    game.weapon = fitted.weapon
    game.charge = Math.min(game.charge,game.weapon.charge)
  }

  function stationed(run, saved) {
    const { game, mode } = run
    const { unlocked } = campaign.engine(mode)
    const [id, target, rank, path] = Array.isArray(saved) ? saved : []
    if (typeof id !== 'string') return null
    const open = level => level < 4 || unlocked(game,level === 4 ? evolveAfter : masterAfter)
    if (Object.hasOwn(built,id)) {
      if (![1,2,3,4,5].includes(rank) || !open(rank) || (rank > 3) !== (typeof path === 'string' && Object.hasOwn(evolutions[id],path))) return null
      return { tower:{ type:id, level:rank, cooldown:0, ...(rank > 3 && { path }) }, target }
    }
    if (!Object.hasOwn(forces.units,id)) return null
    const { type, level:trained } = forces.units[id]
    const platoon = rank === 1, level = rank > 1 ? rank : trained
    if (trained === 3 && !unlocked(game,forces.advanced) || platoon && trained !== forces.platoon.level) return null
    if (level !== trained && !(trained === 3 && [4,5].includes(level) && open(level))) return null
    return { tower:{ unit:id, type, level, cooldown:0, ...(platoon && { platoon:true }) }, target }
  }

  // Craters nobody has built on yet. A damaged entry costs only itself.
  function wrecks(run, saved) {
    if (!Array.isArray(saved)) return []
    const { towers } = run.game
    const { priorities } = campaign.engine(run.mode)
    return saved.flatMap(entry => {
      const [pad, ...lost] = Array.isArray(entry) ? entry : []
      const site = towers[pad] === null && stationed(run,lost)
      if (!site) return []
      const { tower:{ cooldown, ...tower }, target } = site
      return [{ pad, ...tower, ...(target !== 'first' && priorities.includes(target) && { target }) }]
    })
  }

  function restore(mode, map, start, claims = []) {
    const seed = Number.isInteger(start?.seed) ? start.seed : legacySeed
    const run = campaign.create(mode,seed,map)
    const { game, hero } = run
    if (!start || !counters.every(key => within(start[key])) || !within(start.merit) ||
        !Number.isInteger(start.wave) || start.wave > lastWave && start.endless !== true ||
        !Number.isInteger(start.rank) || !within(start.rank,campaign.ranks.length - 1) ||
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
    if (within(start.swarms)) game.swarms = start.swarms
    for (const key of tallies) if (within(start[key])) run[key] = start[key]
    run.nuked = start.nuked === true
    run.nukes = stocked(start)
    if (run.nukes === null) return null
    for (const [pad, saved] of start.towers.entries()) {
      if (saved === null) continue
      const site = stationed(run,saved)
      if (!site) return null
      game.towers[pad] = site.tower
      if (site.target !== undefined && !campaign.order(run,{ kind:'aim', pad, id:site.target })) return null
    }
    run.ruins = wrecks(run,start.ruins)
    run.endless = start.endless === true && game.wave >= lastWave
    if (game.wave === lastWave && !run.endless) game.phase = 'won'
    const { barrage = start.charge } = start
    if (!within(barrage)) return null
    run.charge = barrage
    if (start.barrage === undefined) game.charge = 0
    if (start.nukes === undefined) modernize(run,claims)
    outfit(run)
    campaign.arm(run)
    return run
  }

  function planned(action) {
    if (!Object.hasOwn(planning,action?.kind)) return null
    return Object.fromEntries(['kind',...planning[action.kind]].filter(field => action[field] !== undefined).map(field => [field,action[field]]))
  }

  function jot(plan, action) {
    if (action.kind === 'move' && plan.at(-1)?.kind === 'move') plan[plan.length - 1] = action
    else plan.push(action)
  }

  function replay(mode, map, saved, orders) {
    const run = restore(mode,map,saved,orders.flatMap(raw => raw?.kind === 'tech' ? [raw.id] : []))
    if (!run) return null
    const start = snapshot(run)
    const { game } = run
    const plan = []
    for (const raw of orders) {
      const action = planned(raw)
      if (!action) continue
      if (!campaign.order(run,action)) {
        // Every saved plan was affordable when it was made. If prices rose since, the start gets the difference.
        const { gold } = game
        game.gold = gold + ample
        const bought = purchases.includes(action.kind) && campaign.order(run,action)
        const short = Math.max(0,ample - game.gold)
        game.gold = bought ? Math.max(0,game.gold - ample) : gold
        if (!bought) continue
        start.gold += short
      }
      jot(plan,action)
    }
    return { run, start, plan }
  }

  // The waves before this one, oldest first, each with its plan. A damaged one costs only itself.
  function recalled(mode, map, earlier, wave) {
    if (!Array.isArray(earlier)) return []
    return earlier.filter(was => was?.start?.wave < wave && Array.isArray(was.plan) && restore(mode,map,was.start))
      .sort((a, b) => a.start.wave - b.start.wave).filter(({ start }, i, all) => start.wave !== all[i + 1]?.start.wave).slice(-kept)
  }

  function parse(mode, map, text) {
    try {
      const { start, plan, earlier, falls } = JSON.parse(text)
      const state = replay(mode,map,start,Array.isArray(plan) ? plan : [])
      return state && { ...state, earlier:recalled(mode,map,earlier,start.wave), falls:Number.isInteger(falls) && falls > 0 ? falls : 0 }
    } catch { return null }
  }

  function fresh(mode, map, seed) {
    const run = campaign.create(mode,seed,map)
    return { run, start:snapshot(run), plan:[], earlier:[], falls:0 }
  }

  // A game still running in the original campaign. Reading it never changes it, so it stays as a backup.
  function original(storage, map) {
    const past = Past.create(() => storage,'xeno-watch')
    past.load()
    return past.defense(map)
  }

  function adopted(game, map) {
    const run = campaign.create('standard',legacySeed,map)
    const { gold, lives, wave, pops, charge, swarms, strikes, totalDamage, waveDamage, bestShot, waveBest, tech, towers } = game
    Object.assign(run.game,{ gold, lives, wave, pops, charge, swarms, strikes, totalDamage, waveDamage, bestShot, waveBest, tech:[...tech], towers:structuredClone(towers) })
    run.rank = forces.career.findLastIndex(from => wave >= from)
    run.merit = forces.ranks[run.rank].merit
    run.nukes = stocked({ wave })
    run.salvage = drafted(wave,tech)
    run.endless = wave >= lastWave
    outfit(run)
    campaign.arm(run)
    return { run, start:snapshot(run), plan:[], earlier:[], falls:0 }
  }

  // `cleared` is the most waves a win held out for. Wins from before thirty waves held ten.
  function record(mode, storage, map = 'vega') {
    const read = key => {
      try { return JSON.parse(storage.getItem(key)) }
      catch { return null }
    }
    const whole = v => Number.isInteger(v) && v > 0 ? v : 0
    const mine = read(recordSlot(mode,map))
    const past = mode === 'standard' && read('xeno-watch:records:1')?.[map] || {}
    const won = whole(mine?.shields) && Array.isArray(mine.medals)
    return {
      shields:won ? mine.shields : 0, medals:won ? Object.keys(forces.medals).filter(id => mine.medals.includes(id)) : [],
      cleared:Math.max(won ? whole(mine.cleared ?? 10) : 0,whole(past.cleared)), stars:Math.min(3,Math.max(won ? whole(mine.stars) : 0,whole(past.stars)))
    }
  }

  function celebrate(mode, map, run, storage) {
    const best = record(mode,storage,map)
    const earned = campaign.medals(run).filter(({ state }) => state === 'earned').map(({ id }) => id)
    const shields = run.endless && best.shields ? best.shields : Math.max(best.shields,run.game.lives)
    const cleared = Math.max(best.cleared,run.game.wave)
    const stars = Math.max(best.stars,campaign.goals(run).filter(({ done }) => done).length)
    const medals = Object.keys(forces.medals).filter(id => best.medals.includes(id) || earned.includes(id))
    try { storage.setItem(recordSlot(mode,map),JSON.stringify({ shields, medals, cleared, stars })) } catch {}
  }

  // `game` is 'campaign', or 'classic' for one that began in the original campaign on this map.
  function open(mode, storage, seed, map = 'vega', game = 'campaign') {
    const key = slot(mode,map,game)
    let text = null
    let persistent = true
    try { text = storage.getItem(key) }
    catch { persistent = false }
    const old = game === 'classic' && persistent && text === null && original(storage,map)
    let state = old ? adopted(old,map) : parse(mode,map,text) || fresh(mode,map,seed)

    function save() {
      const { start, plan, earlier, falls } = state
      try {
        if (start.wave || start.retries || plan.length) {
          storage.setItem(key,JSON.stringify({ start, plan, ...(earlier.length && { earlier }), ...(falls && { falls }) }))
        }
        else if (game === 'classic') storage.setItem(key,'{}')
        else storage.removeItem(key)
        persistent = true
      } catch { persistent = false }
    }

    function order(action) {
      const edit = state.run.game.phase === 'ready' && planned(action)
      if (!campaign.order(state.run,action)) return false
      if (action.kind === 'endless') {
        state = { ...state, start:snapshot(state.run), plan:[] }
        save()
      }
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
        if (run.game.phase === 'won' || run.endless) celebrate(mode,map,run,storage)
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
      state = { ...state, ...replay(mode,map,{ ...start, retries },keep ? plan : []) }
      save()
      return true
    }

    // Reopens the plan an earlier wave began with. Going back is one retry, and the loss that led here already was one.
    function back(wave) {
      const { run:{ game:{ phase } }, earlier } = state
      const was = phase !== 'won' && earlier.find(({ start }) => start.wave === wave - 1)
      if (!was) return false
      const retries = state.start.retries + (phase === 'lost' ? 0 : 1)
      state = { ...replay(mode,map,{ ...was.start, retries },was.plan), earlier:earlier.filter(({ start }) => start.wave < was.start.wave), falls:0 }
      save()
      return true
    }

    function canUndo() {
      return state.run.game.phase === 'ready' && state.plan.length > 0
    }

    function undo() {
      if (!canUndo()) return false
      state = { ...state, ...replay(mode,map,state.start,state.plan.slice(0,-1)) }
      save()
      return true
    }

    function reset(seed) {
      state = fresh(mode,map,seed)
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

  function summary(mode, storage, map = 'vega', which = 'campaign') {
    const { run:{ game }, canUndo } = open(mode,storage,undefined,map,which)
    if (!game.wave && !canUndo() && !(which === 'classic' && game.towers.some(Boolean))) return null
    const won = game.phase === 'won'
    return { wave:won ? game.wave : game.wave + 1, won }
  }

  // Every game waiting on a map, the campaign's own first.
  function games(mode, storage, map = 'vega') {
    return (mode === 'standard' ? ['campaign','classic'] : ['campaign']).flatMap(game => {
      const found = summary(mode,storage,map,game)
      return found ? [{ game, ...found }] : []
    })
  }

  return { open, summary, games, record, slot, worth }
})()

if (typeof module !== 'undefined') module.exports = SiegeSave
