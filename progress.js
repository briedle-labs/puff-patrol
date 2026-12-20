const Progress = (() => {
  const game = typeof module === 'undefined' ? Game : require('./game.js')
  const rules = typeof module === 'undefined' ? RULES : require('./rules.js')
  const counters = ['gold','lives','wave','pops','charge','swarms','strikes','totalDamage',
    'waveDamage','bestShot','waveBest']

  // A checkpoint is a defense between waves. Ships, effects and timers stay in memory.
  function snapshot(s) {
    const data = {
      sector:s.sector, swarm:s.swarm, tech:[...s.tech],
      towers:s.towers.map(t => t && [t.type,t.level])
    }
    for (const key of counters) data[key] = s[key]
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
      if (!Array.isArray(tower) || tower.length !== 2) return null
      const [type, level] = tower
      if (typeof type !== 'string' || !Object.hasOwn(rules.towers,type) ||
          !Number.isInteger(level) || level < 1 || level > 3) return null
      s.towers[pad] = { type, level, cooldown:0 }
    }
    // Apply the saved shields after rebuilding tech so Repair bots cannot heal on reload.
    for (const key of counters) s[key] = data[key]
    s.swarm = data.swarm
    return s
  }

  function create(storage = () => localStorage, slot = 'xeno-watch') {
    const run = slot + ':run:1'
    const records = slot + ':records:1'
    let unspent = null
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

    function load() {
      const data = read(run)
      if (!data?.rules) return null
      const previous = { firstSector:'vega', ...data.rules }
      if (JSON.stringify(previous) !== JSON.stringify({ firstSector:'vega', ...rules })) return null
      const ready = restore(data.planned)
      const base = restore(data.unspent)
      if (!ready || !base || base.sector !== ready.sector || base.wave !== ready.wave) return null
      unspent = data.unspent
      return ready
    }

    function save(s) {
      if (s.blitz || s.phase !== 'ready') return false
      unspent ??= snapshot(game.newGame(s.sector))
      return write(run,{ rules, unspent, planned:snapshot(s) })
    }

    function checkpoint(s) {
      if (s.phase !== 'ready') return false
      unspent = snapshot(s)
      return save(s)
    }

    function clear() {
      unspent = null
      write(run,null)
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

    return { load, save, checkpoint, clear, retry:() => restore(unspent), record, bestBlitz }
  }
  return { create, snapshot, restore }
})()

if (typeof module !== 'undefined') module.exports = Progress
