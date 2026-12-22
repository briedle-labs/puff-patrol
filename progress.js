const Progress = (() => {
  const game = typeof module === 'undefined' ? Game : require('./game.js')
  const rules = typeof module === 'undefined' ? RULES : require('./rules.js')
  const counters = ['gold','lives','wave','pops','charge','swarms','strikes','totalDamage',
    'waveDamage','bestShot','waveBest']

  // A checkpoint is a defense between waves. Ships, effects and timers stay in memory.
  function snapshot(s) {
    const data = {
      sector:s.sector, swarm:s.swarm, tech:[...s.tech],
      towers:s.towers.map(t => t && (t.path ? [t.type,t.level,t.path] : [t.type,t.level]))
    }
    for (const key of counters) data[key] = s[key]
    if (s.towers.some(t => t?.target)) data.aims = s.towers.map(t => t?.target ?? null)
    return data
  }

  function restore(data) {
    if (!data || typeof data.sector !== 'string' || !Object.hasOwn(rules.sectors,data.sector) ||
        typeof data.swarm !== 'boolean' || !Array.isArray(data.tech) || !Array.isArray(data.towers)) return null
    if (!counters.every(k => Number.isSafeInteger(data[k]) && data[k] >= 0)) return null
    const s = game.newGame(data.sector)
    if (!data.lives || data.lives > rules.lives || data.towers.length !== s.towers.length ||
        data.waveBest > data.bestShot || data.bestShot > data.pops || data.swarms > data.wave) return null
    s.wave = data.wave
    for (const id of data.tech) if (!game.discover(s,id)) return null
    if (data.charge > s.weapon.charge) return null
    for (const [pad, tower] of data.towers.entries()) {
      if (tower === null) continue
      if (!Array.isArray(tower)) return null
      const [type, level, path] = tower
      if (typeof type !== 'string' || !Object.hasOwn(rules.towers,type) ||
          !Number.isInteger(level) || level < 1 || level > 5) return null
      if (tower.length !== (level > 3 ? 3 : 2)) return null
      const t = { type, level, cooldown:0 }
      if (level > 3) {
        if (typeof path !== 'string' || !Object.hasOwn(rules.evolutions[type],path) ||
            !game.unlocked(s,rules.upgrades.evolveAfter)) return null
        if (level === 5 && !game.unlocked(s,rules.upgrades.masterAfter)) return null
        t.path = path
      }
      s.towers[pad] = t
    }
    if (Array.isArray(data.aims)) data.aims.forEach((key, pad) => game.aim(s,pad,key))
    // Apply the saved shields after rebuilding tech so Repair bots cannot heal on reload.
    for (const key of counters) s[key] = data[key]
    s.swarm = data.swarm
    return s
  }

  function sameRules(previous) {
    const current = { firstSector:'vega', ...rules }
    if (previous.waves?.length === 12 && rules.waves.length > 12) {
      // Only compare the chapters that existed when this defense was saved.
      delete current.upgrades
      delete current.evolutions
      current.waves = current.waves.slice(0,12)
      current.enemies = { ...rules.enemies }
      for (const key of ['bulwark','mender','blink','reaver','regent','titan']) delete current.enemies[key]
      current.sectors = {}
      for (const [key, sector] of Object.entries(rules.sectors)) {
        const map = current.sectors[key] = { ...sector }
        delete map.reinforcements
        if (map.waves) map.waves = Object.fromEntries(Object.entries(map.waves).filter(([wave]) => wave <= 12))
      }
    }
    return JSON.stringify({ firstSector:'vega', ...previous }) === JSON.stringify(current)
  }

  function create(storage = () => localStorage, slot = 'xeno-watch') {
    const run = slot + ':run:1'
    const records = slot + ':records:1'
    const plans = new Map()
    let active = null
    let best = read(records) || {}

    function read(key) {
      try { return JSON.parse(storage().getItem(key)) }
      catch { return null }
    }

    function write(key, value) {
      try {
        if (value === null) storage().removeItem(key)
        else storage().setItem(key,JSON.stringify(value))
        return true
      } catch { return false }
    }

    function remember(key, plan) {
      const ready = restore(plan?.planned)
      const base = restore(plan?.unspent)
      if (!ready || !base || ready.sector !== key || base.sector !== key || base.wave !== ready.wave) return null
      plans.set(key, { planned:plan.planned, unspent:plan.unspent })
      return ready
    }

    function defense(key) {
      return restore(plans.get(key)?.planned)
    }

    function load() {
      const data = read(run)
      if (!data?.rules || !sameRules(data.rules)) return null
      if (data.rules.waves.length === 12 && rules.waves.length > 12 && data.planned?.wave > 12) {
        // Old endless runs keep their defense and records and enter the new waves at 13.
        if (data.planned.wave !== data.unspent?.wave || !Number.isSafeInteger(data.planned.wave)) return null
        for (const plan of [data.planned, data.unspent]) {
          plan.wave = 12
          plan.swarms = Math.min(plan.swarms, 12)
        }
      }
      plans.clear()
      active = data.planned?.sector
      for (const key of Object.keys(rules.sectors)) {
        if (key !== active && data.others?.[key]) remember(key,data.others[key])
      }
      const restored = remember(active,data)
      if (restored) return restored
      active = rules.firstSector
      return defense(active)
    }

    function save(s, checkpoint = false) {
      if (s.blitz || s.phase !== 'ready') return false
      active = s.sector
      const planned = snapshot(s)
      const unspent = checkpoint ? planned : plans.get(active)?.unspent ?? snapshot(game.newGame(active))
      plans.set(active,{planned,unspent})
      const others = Object.fromEntries(plans)
      delete others[active]
      return write(run,{rules,planned,unspent,others})
    }

    function checkpoint(s) {
      return save(s,true)
    }

    function clear() {
      plans.delete(active)
      if (plans.size) return save(game.newGame(active))
      active = null
      return write(run,null)
    }

    function record(sector, stars = 0, cleared = 0) {
      const previous = best[sector]
      const high = {
        stars:Math.max(stars, [1,2,3].includes(previous?.stars) ? previous.stars : 0),
        cleared:Math.max(cleared, Number.isSafeInteger(previous?.cleared) ? previous.cleared : 0)
      }
      if (stars || cleared) {
        best = { ...best, [sector]:high }
        write(records,best)
      }
      return high
    }

    function bestBlitz(id, score = 0) {
      const previous = Number.isSafeInteger(best[id]) ? best[id] : 0
      if (score > previous) {
        best = { ...best, [id]:score }
        write(records,best)
      }
      return Math.max(previous, score)
    }

    return { load, save, checkpoint, clear, defense, retry:() => restore(plans.get(active)?.unspent), record, bestBlitz }
  }
  return { create, snapshot, restore }
})()

if (typeof module !== 'undefined') module.exports = Progress
