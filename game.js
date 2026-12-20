const Game = (() => {
  const rules = typeof module === 'undefined' ? RULES : require('./rules.js')
  const blitzRules = typeof module === 'undefined' ? Blitz : require('./blitz.js')
  const tech = rules.tech
  const routes = new Map()
  for (const map of Object.values(rules.sectors)) {
    routes.set(map, map.paths.map(path => {
      const segments = path.slice(1).map(([endX, endY], i) => {
        const [x, y] = path[i]
        const dx = endX - x, dy = endY - y
        return { x, y, dx, dy, length: Math.hypot(dx, dy) }
      })
      return { segments, end: path.at(-1), length: segments.reduce((sum, p) => sum+p.length, 0) }
    }))
  }

  function sector(s) {
    return rules.sectors[s.sector]
  }

  function newGame(key = rules.firstSector) {
    if (!Object.hasOwn(rules.sectors, key)) key = 'vega'
    return {
      sector: key, launched: 0, waveTotal: 0, swarms: 0, strikes: 0, totalDamage: 0,
      phase: 'ready', gold: rules.gold, lives: rules.lives, wave: 0, pops: 0, charge: 0,
      swarm: false, waveDamage: 0, bestShot: 0, waveBest: 0,
      tech: [], weapon: { ...rules.strike }, boost: 0,
      towers: rules.sectors[key].pads.map(() => null), enemies: [], queue: [], delay: 0
    }
  }

  function blitz(id, target = 0) {
    const mission = blitzRules.mission(id)
    const s = newGame(mission.sector)
    s.blitz = { ...mission, target }
    s.gold = mission.budget
    s.lives = 20
    kit(s,'fork')
    return s
  }

  function kit(s, key) {
    if (!s.blitz || s.phase !== 'ready' || typeof key !== 'string' || !Object.hasOwn(blitzRules.kits,key)) return false
    s.blitz.kit = key
    s.weapon = { ...rules.strike, charge:12 }
    s.tech = []
    for (const id of blitzRules.kits[key].tech) grant(s,id)
    return true
  }

  function offer(s) {
    if (s.blitz) return null
    const draft = rules.drafts[s.tech.length]
    return s.phase === 'ready' && draft && s.wave >= draft.wave ? draft : null
  }

  function repair(s) {
    if (s.tech.includes('repair')) s.lives = Math.min(rules.lives, s.lives + tech.repair.shields)
  }

  function batteryCharge() {
    const base = rules.strike.charge
    return tech.battery.charge < base ? tech.battery.charge : Math.max(1,Math.floor(base * 2 / 3))
  }

  function discover(s, id) {
    if (!offer(s)?.choices.includes(id)) return false
    grant(s,id)
    return true
  }

  function grant(s,id) {
    s.tech.push(id)
    if (id === 'repair') repair(s)
    if (id === 'battery') {
      s.weapon.charge = s.blitz ? tech.battery.charge : batteryCharge()
      s.charge = Math.min(s.charge, s.weapon.charge)
    }
    if (id === 'nova') {
      s.weapon.radius += tech.nova.extraRadius
      s.weapon.damage += tech.nova.extraDamage
    }
  }

  function continueEndless(s) {
    if (s.blitz || s.phase !== 'won') return false
    s.phase = 'ready'
    return true
  }

  function wavePlan(number, key = 'vega') {
    const count = rules.waves.length
    const repeat = Math.min(count, rules.endless.repeat)
    const wave = number <= count ? number : count - repeat + 1 + (number - count - 1) % repeat
    return rules.sectors[key].waves?.[wave] ?? rules.waves[wave - 1]
  }

  function fleet(s, number) {
    return s.blitz?.fleet || wavePlan(number, s.sector)
  }

  function start(s, swarm = false) {
    if (s.phase !== 'ready' || (s.blitz && swarm)) return false
    const groups = fleet(s, s.wave + 1)
    s.queue = groups.flatMap(group => Array(group.count).fill(group))
    s.launched = 0
    s.waveTotal = s.queue.length
    s.swarm = swarm
    s.waveDamage = 0
    s.waveBest = 0
    s.delay = 0
    s.wave++
    s.phase = 'running'
    for (const tower of s.towers) if (tower) tower.cooldown = 0
    return true
  }

  function range({ type, level }, s) {
    const bonus = s?.tech.includes('scope') ? tech.scope.extraRange : 0
    return rules.towers[type].range + 12 * (level - 1) + bonus
  }

  function stats(tower, s) {
    const { type, level } = tower
    const base = rules.towers[type]
    const shot = {
      ...base,
      range: range(tower, s),
      damage: base.damage[level - 1],
      upgrade: level < 3 ? base.cost : null,
      sell: Math.floor(base.cost * level * 0.75)
    }
    if (s?.tech.includes('split')) {
      if (type === 'dart') shot.targets = tech.split.pulseTargets
      if (type === 'storm') shot.chain += tech.split.extraJumps
    }
    if (s?.tech.includes('winter')) {
      if (type === 'cannon') {
        shot.slow = tech.winter.chill
        shot.duration = tech.winter.duration
      }
      if (type === 'frost') shot.chillRadius = tech.winter.radius
    }
    return shot
  }

  function canEdit(s, pad) {
    return (s.phase === 'ready' || s.phase === 'running') &&
      Number.isInteger(pad) && pad >= 0 && pad < s.towers.length
  }

  function build(s, pad, type) {
    if (!canEdit(s, pad) || s.towers[pad] || typeof type !== 'string' ||
        !Object.hasOwn(rules.towers, type)) return false
    const cost = rules.towers[type].cost
    if (s.gold < cost) return false
    s.gold -= cost
    s.towers[pad] = { type, level: 1, cooldown: 0 }
    return true
  }

  function upgrade(s, pad) {
    if (!canEdit(s, pad) || !s.towers[pad]) return false
    const cost = stats(s.towers[pad]).upgrade
    if (cost === null || s.gold < cost) return false
    s.gold -= cost
    s.towers[pad].level++
    return true
  }

  function sell(s, pad) {
    if (!canEdit(s, pad) || !s.towers[pad]) return false
    s.gold += stats(s.towers[pad]).sell
    s.towers[pad] = null
    return true
  }

  function spawn(s, type, lane, distanceAlongPath = 0) {
    const endless = Math.max(0, s.wave - rules.waves.length) * rules.endless.extraHealth
    const hull = s.blitz ? (type === 'boss' ? s.blitz.bossHull : s.blitz.hull) :
      s.wave === 1 ? 1 : sector(s).hull
    const hp = Math.round(rules.enemies[type].hp * hull * (1 + endless))
    const ship = { type, lane, hp, maxHp: hp, distanceAlongPath, chill: 0 }
    s.enemies.push(ship)
    return ship
  }

  function move(enemy, dt, route) {
    const speed = rules.enemies[enemy.type].speed
    enemy.distanceAlongPath += speed * dt * (enemy.chill > 0 ? 1 - enemy.slow : 1)
    enemy.chill = Math.max(0, enemy.chill - dt)
    let left = enemy.distanceAlongPath
    enemy.remaining = route.length - left
    for (const { x, y, dx, dy, length } of route.segments) {
      if (left < length) {
        enemy.x = x + dx * left / length
        enemy.y = y + dy * left / length
        return true
      }
      left -= length
    }
    [enemy.x, enemy.y] = route.end
    return false
  }

  function inView(enemy) {
    return enemy.hp > 0 && enemy.distanceAlongPath >= rules.safeEntryPixels
  }

  function within(enemy, x, y, radius) {
    return inView(enemy) && (enemy.x - x) ** 2 + (enemy.y - y) ** 2 <= radius ** 2
  }

  function chill(enemy, shot) {
    if (enemy.chill > 0 && enemy.slow > shot.slow) return
    enemy.chill = shot.duration
    enemy.slow = shot.slow
  }

  function hit(s, enemy, shot, events) {
    let damage = shot.damage
    if (enemy.chill > 0 && s.tech.includes('shatter')) damage *= 1 + tech.shatter.extraDamage
    if ((enemy.type === 'green' || enemy.type === 'boss') && s.tech.includes('pierce')) {
      damage *= 1 + tech.pierce.extraDamage
    }
    damage = Math.round(damage)
    if (enemy.barrier > 0) {
      if (shot === s.weapon) enemy.barrier = 0
      else {
        const blocked = Math.min(enemy.barrier, damage)
        enemy.barrier -= blocked
        damage -= blocked
      }
      if (!enemy.barrier) events.push({ kind:'break', x:enemy.x, y:enemy.y })
    }
    const before = enemy.hp
    enemy.hp -= damage
    const barrier = rules.enemies[enemy.type].barrier
    if (barrier && before > enemy.maxHp / 2 && enemy.hp <= enemy.maxHp / 2 && enemy.hp > 0) {
      enemy.barrier = barrier
      s.charge = s.weapon.charge
      events.push({ kind:'barrier', x:enemy.x, y:enemy.y })
    }
    if (shot.slow) chill(enemy, shot)
    if (enemy.hp > 0) return
    const { type, x, y } = enemy
    if (shot !== s.weapon) s.charge = Math.min(s.weapon.charge, s.charge + 1)
    s.pops++
    if (s.blitz) blitzRules.kill(s.blitz)
    s.gold += rules.enemies[type].gold
    events.push({ kind: 'pop', type, x, y })
    const count = rules.enemies[type].hatch
    if (count) {
      const route = routes.get(sector(s))[enemy.lane]
      for (let i = 0; i < count; i++) {
        const drone = spawn(s, 'drone', enemy.lane, Math.max(0, enemy.distanceAlongPath - i*27))
        move(drone, 0, route)
      }
      s.waveTotal += count
      s.enemies.sort(closestToBaseFirst)
    }
  }

  function strikeTarget(s, aim) {
    if (s.phase !== 'running' || s.charge < s.weapon.charge) return
    if (aim === undefined) {
      return s.enemies.find(e => e.barrier && inView(e)) || s.enemies.find(inView)
    }
    if (aim && Number.isFinite(aim.x) && Number.isFinite(aim.y) &&
        aim.x >= 0 && aim.x <= 900 && aim.y >= 0 && aim.y <= 576) return aim
  }

  function recordShot(s, before, target, events) {
    const count = s.pops - before
    if (count <= s.waveBest) return
    s.waveBest = count
    s.bestShot = Math.max(s.bestShot, count)
    if (count >= 3) events.push({kind:'combo', count, x:target.x, y:target.y})
  }

  function swarmBonus(s) {
    return s.swarm && s.waveBest >= rules.swarm.target && s.waveDamage === 0
      ? rules.swarm.bonus : 0
  }

  function strikeTargets(s, aim) {
    const target = strikeTarget(s, aim)
    if (!target) return []
    return s.enemies.filter(e => within(e, target.x, target.y, s.weapon.radius))
  }

  function strike(s, aim) {
    const targets = strikeTargets(s, aim)
    if (!targets.length) return []
    const { x, y } = strikeTarget(s, aim)
    const events = [{ kind: 'strike', x, y, radius: s.weapon.radius }]
    s.charge = 0
    s.strikes++
    if (s.tech.includes('drive')) s.boost = tech.drive.duration
    const before = s.pops
    for (const enemy of targets) hit(s, enemy, s.weapon, events)
    if (s.blitz) events[0].bonus = blitzRules.strike(s.blitz,s.pops-before)
    recordShot(s, before, { x, y }, events)
    s.enemies = s.enemies.filter(enemy => enemy.hp > 0)
    return events
  }

  function fire(s, pad, tower, events) {
    const [x, y] = sector(s).pads[pad]
    const radius = range(tower, s)
    const first = s.enemies.find(e => within(e, x, y, radius))
    if (!first) return
    const shot = stats(tower, s)
    let targets = [first]
    if (shot.targets) {
      targets = s.enemies.filter(e => within(e, x, y, radius)).slice(0, shot.targets)
    }
    if (shot.chillRadius) {
      for (const enemy of s.enemies) {
        if (enemy !== first && within(enemy, first.x, first.y, shot.chillRadius)) chill(enemy, shot)
      }
    }
    if (shot.splash) {
      targets = s.enemies.filter(e => within(e, first.x, first.y, shot.splash))
    }
    if (shot.chain) {
      while (targets.length < shot.chain) {
        const last = targets.at(-1)
        const next = s.enemies.find(e => within(e, last.x, last.y, shot.reach) && !targets.includes(e))
        if (!next) break
        targets.push(next)
      }
    }

    tower.cooldown += shot.interval
    const before = s.pops
    let from = null
    for (const enemy of targets) {
      const { x, y } = enemy
      if (enemy === first || shot.chain || shot.targets) {
        events.push({ kind: 'shot', pad, x, y, from, radius: shot.splash || shot.chillRadius })
        if (shot.chain) from = { x, y }
      }
      hit(s, enemy, shot, events)
    }
    recordShot(s, before, first, events)
  }

  function closestToBaseFirst(a, b) {
    return a.remaining - b.remaining
  }

  function tick(s, dt) {
    const events = []
    if (s.phase !== 'running' || !Number.isFinite(dt) || dt <= 0) return events

    if (s.blitz) blitzRules.elapse(s.blitz,dt)
    const lanes = routes.get(sector(s))
    s.delay -= dt
    if (s.queue.length && s.delay <= 0) {
      const group = s.queue.shift()
      spawn(s, group.type, s.launched % lanes.length)
      s.launched++
      const { minimumGap, gapScale } = rules.swarm
      s.delay += s.swarm ? Math.min(group.gap, Math.max(minimumGap, group.gap * gapScale)) : group.gap
    }

    s.enemies = s.enemies.filter(enemy => {
      if (move(enemy, dt, lanes[enemy.lane ?? 0])) return true
      const { type, x, y } = enemy
      if (s.blitz) blitzRules.breakChain(s.blitz)
      s.waveDamage += rules.enemies[type].lives
      s.totalDamage += rules.enemies[type].lives
      s.lives = Math.max(0, s.lives - rules.enemies[type].lives)
      events.push({ kind: 'leak', type, x, y })
      return false
    })
    if (s.lives === 0) {
      s.phase = 'lost'
      return events
    }

    s.enemies.sort(closestToBaseFirst)
    const before = s.pops
    const reload = dt * (s.boost > 0 ? tech.drive.speed : 1)
    s.boost = Math.max(0, s.boost - dt)
    s.towers.forEach((tower, pad) => {
      if (!tower) return
      if (tower.cooldown > 0) tower.cooldown -= reload
      if (tower.cooldown <= 0) fire(s, pad, tower, events)
    })
    if (s.pops !== before) s.enemies = s.enemies.filter(enemy => enemy.hp > 0)
    if (s.queue.length === 0 && s.enemies.length === 0) {
      s.boost = 0
      if (s.blitz) {
        s.blitz.score += s.lives * blitzRules.perShield
        s.phase = 'won'
        return events
      }
      if (swarmBonus(s)) s.swarms++
      s.gold += rules.waveBonus + swarmBonus(s)
      repair(s)
      s.phase = s.wave === rules.waves.length ? 'won' : 'ready'
    }
    return events
  }

  return { newGame, blitz, kit, sector, fleet, start, continueEndless, wavePlan, build, upgrade, sell, stats,
    offer, discover, batteryCharge, strikeTarget, strikeTargets, strike, swarmBonus, tick }
})()

if (typeof module !== 'undefined') module.exports = Game
