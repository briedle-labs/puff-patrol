const Game = (function withRules(rules) {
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

  // A mini-boss borrows a ship's picture and has numbers of its own.
  function specOf({ chief, type }) {
    return chief ? rules.chiefs[chief] : rules.enemies[type]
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
    return !!offer(s)?.choices.includes(id) && grant(s, id)
  }

  function grant(s, id) {
    if (!(s?.phase === 'ready' || s?.phase === 'running') || typeof id !== 'string' ||
        !Object.hasOwn(tech, id) || s.tech.includes(id)) return false
    s.tech.push(id)
    for (const tower of s.towers) if (tower) shots.delete(tower)
    if (id === 'repair') repair(s)
    if (id === 'battery') {
      s.weapon.charge = s.blitz ? tech.battery.charge : batteryCharge()
      s.charge = Math.min(s.charge, s.weapon.charge)
    }
    if (id === 'nova') {
      s.weapon.radius += tech.nova.extraRadius
      s.weapon.damage += tech.nova.extraDamage
    }
    return true
  }

  function continueEndless(s) {
    if (s.blitz || s.phase !== 'won') return false
    s.phase = 'ready'
    return true
  }

  function campaignWave(number) {
    const count = rules.waves.length
    const repeat = Math.min(count, rules.endless.repeat)
    return number <= count ? number : count - repeat + 1 + (number - count - 1) % repeat
  }

  function wavePlan(number, key = 'vega') {
    const wave = campaignWave(number)
    return rules.sectors[key].waves?.[wave] ?? rules.waves[wave - 1]
  }

  function fleet(s, number) {
    return s.blitz?.fleet || wavePlan(number, s.sector)
  }

  const shots = new WeakMap()

  function start(s, swarm = false) {
    if (s.phase !== 'ready' || (s.blitz && swarm)) return false
    const groups = fleet(s, s.wave + 1)
    s.queue = groups.flatMap(({count, ...ship}) => Array(count).fill(ship))
    s.launched = 0
    s.waveTotal = s.queue.length
    s.swarm = swarm
    s.waveDamage = 0
    s.waveBest = 0
    s.delay = 0
    s.wave++
    s.phase = 'running'
    for (const tower of s.towers) {
      if (!tower) continue
      tower.cooldown = 0
      shots.delete(tower)
    }
    return true
  }

  function unlocked(s, wave) {
    if (!s || s.blitz) return false
    const cleared = s.phase === 'ready' || s.phase === 'won' ? s.wave : s.wave - 1
    return cleared >= wave
  }

  function evolution(tower) {
    return tower.path && rules.evolutions[tower.type][tower.path]
  }

  function range(tower, s) {
    const bonus = s?.tech.includes('scope') ? tech.scope.extraRange : 0
    return rules.towers[tower.type].range + 12 * (tower.level - 1) + bonus + (evolution(tower)?.extraRange || 0)
  }

  function stats(tower, s) {
    if (tower.unit) return rules.unitStats(tower, s)
    const { type, level } = tower
    const base = rules.towers[type]
    const path = evolution(tower)
    const { evolveCost, masterAfter, masterCost } = rules.upgrades
    let price = base.cost * Math.min(3,level)
    if (level >= 4) price += evolveCost
    if (level >= 5) price += masterCost
    const shot = {
      ...base, ...path,
      range: range(tower, s),
      damage: path ? path.damage[level - 4] : base.damage[level - 1],
      upgrade: level < 3 ? base.cost : null,
      sell: Math.floor(price * 0.75)
    }
    if (level === 4 && unlocked(s,masterAfter)) shot.upgrade = masterCost
    if (s?.tech.includes('split')) {
      if (type === 'dart') shot.targets = (shot.targets || 1) + tech.split.pulseTargets - 1
      if (type === 'storm') shot.chain += tech.split.extraJumps
    }
    if (s?.tech.includes('winter')) {
      if (type === 'cannon') {
        shot.slow = tech.winter.chill
        shot.duration = tech.winter.duration
      }
      if (type === 'frost') shot.chillRadius = Math.max(shot.chillRadius || 0, tech.winter.radius)
    }
    return rules.temper ? rules.temper(shot, s) : shot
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
    if (!canEdit(s, pad) || !s.towers[pad] || s.towers[pad].unit) return false
    const cost = stats(s.towers[pad],s).upgrade
    if (cost === null || s.gold < cost) return false
    s.gold -= cost
    s.towers[pad].level++
    shots.delete(s.towers[pad])
    return true
  }

  function evolve(s, pad, path) {
    const { evolveAfter, evolveCost } = rules.upgrades
    if (!canEdit(s,pad) || !unlocked(s,evolveAfter) || s.gold < evolveCost) return false
    const tower = s.towers[pad]
    if (tower?.level !== 3 || tower.unit || typeof path !== 'string' ||
        !Object.hasOwn(rules.evolutions[tower.type],path)) return false
    s.gold -= evolveCost
    tower.path = path
    tower.level = 4
    shots.delete(tower)
    return true
  }

  const priorities = {
    first: ships => ships,
    last: ships => ships.reverse(),
    weakest: ships => ships.sort((a, b) => a.hp - b.hp)
  }

  function aim(s, pad, priority) {
    const tower = canEdit(s, pad) && s.towers[pad]
    if (!tower || typeof priority !== 'string' || !Object.hasOwn(priorities, priority)) return false
    if (priority === 'first') delete tower.target
    else tower.target = priority
    return true
  }

  function sell(s, pad) {
    if (!canEdit(s, pad) || !s.towers[pad]) return false
    s.gold += stats(s.towers[pad], s).sell
    s.towers[pad] = null
    return true
  }

  // A group may carry its own strength (might), the shields it costs (toll) and a mini-boss (chief).
  function spawn(s, type, lane, distanceAlongPath = 0, { might = 1, toll, chief } = {}) {
    const endless = Math.max(0, s.wave - rules.waves.length) * rules.endless.extraHealth
    const strength = sector(s).reinforcements?.[campaignWave(s.wave)] ?? 1
    const hull = s.blitz ? (type === 'boss' ? s.blitz.bossHull : s.blitz.hull) :
      s.wave === 1 ? 1 : sector(s).hull
    const spec = specOf({ type, chief })
    const hp = Math.round(spec.hp * hull * strength * (1 + endless) * might)
    const ship = { type, lane, hp, maxHp: hp, distanceAlongPath, chill: 0 }
    if (chief) ship.chief = chief
    if (spec.heal) ship.nextPulse = spec.interval
    if (spec.jump) {
      const route = routes.get(sector(s))[lane]
      const point = Math.max(route.length * .42, distanceAlongPath + spec.speed * 1.2)
      if (point + spec.jump < route.length - 100) ship.jumpAt = point
    }
    if (spec.jumps) Object.assign(ship, { jumpAt: spec.first, jumps: spec.jumps - 1 })
    if (spec.crossings) ship.crossings = 0
    if (spec.barrier || spec.barriers) ship.phases = spec.barriers || 1
    if (might !== 1) ship.might = might
    if (toll || chief) ship.toll = toll || spec.lives
    s.enemies.push(ship)
    return ship
  }

  function move(enemy, dt, route, events) {
    const spec = specOf(enemy)
    const speed = spec.rush && (enemy.fury || enemy.hp <= enemy.maxHp * (spec.rushAt ?? .5)) ? spec.speed * spec.rush : spec.speed
    enemy.distanceAlongPath += speed * dt * (enemy.chill > 0 ? 1 - enemy.slow : 1)
    if (enemy.jumpAt && !(spec.jumps && enemy.chill > 0)) {
      const distance = enemy.jumpAt - enemy.distanceAlongPath
      enemy.warp = Math.max(0, 1 - distance / spec.speed)
      if (distance <= 0) {
        events.push({ kind:'warp', x:enemy.x, y:enemy.y })
        enemy.jumpAt = 0
        enemy.warp = 0
        enemy.distanceAlongPath += spec.jump
        const next = enemy.distanceAlongPath + spec.every
        if (enemy.jumps && next + spec.jump < route.length - 100) {
          enemy.jumps--
          enemy.jumpAt = next
        }
      }
    }
    if (spec.crossings?.[enemy.crossings] <= enemy.distanceAlongPath) {
      events.push({ kind:'warp', x:enemy.x, y:enemy.y })
      enemy.crossings++
      enemy.lane = 1 - enemy.lane
    }
    if (spec.regrow) {
      enemy.calm = (enemy.calm || 0) + dt
      if (enemy.calm > spec.regrow.after && enemy.hp < enemy.maxHp) enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.maxHp * spec.regrow.rate * dt)
    }
    enemy.chill = Math.max(0, enemy.chill - dt)
    if (enemy.brittle) {
      if (enemy.brittleTime) enemy.brittleTime = Math.max(0, enemy.brittleTime - dt)
      if (!(enemy.brittleTime ?? enemy.chill)) enemy.brittle = 0
    }
    return place(enemy, route)
  }

  function place(enemy, route) {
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

  function locate(s, distanceAlongPath, lane = 0) {
    const spot = { distanceAlongPath }
    place(spot, routes.get(sector(s))[lane])
    return { x: spot.x, y: spot.y }
  }

  function inView(enemy) {
    return enemy.hp > 0 && enemy.distanceAlongPath >= rules.safeEntryPixels
  }

  function within(enemy, x, y, radius) {
    return inView(enemy) && (enemy.x - x) ** 2 + (enemy.y - y) ** 2 <= radius ** 2
  }

  function chill(enemy, shot) {
    if (shot.brittle) {
      enemy.brittle = shot.brittle
      if (shot.unit) enemy.brittleTime = shot.duration
    }
    if (!shot.slow || (enemy.chill > 0 && enemy.slow > shot.slow)) return
    enemy.chill = shot.duration
    enemy.slow = shot.slow
  }

  const burnInterval = 0.5

  function ignite(enemy, { burn, ticks, pierces }, pad) {
    const lit = enemy.heat ? enemy.burn : null
    if (lit && (lit.damage > burn || (lit.damage === burn && lit.ticks > ticks))) return
    enemy.heat = burn
    enemy.burn = { damage: burn, ticks, pierces, pad, wait: lit ? lit.wait : burnInterval }
  }

  function smolder(s, enemy, dt, events) {
    const { burn } = enemy
    burn.wait -= dt
    if (burn.wait > 0) return
    burn.wait += burnInterval
    if (!--burn.ticks) enemy.heat = 0
    hit(s, enemy, burn, events, burn.pad)
  }

  function repairFleet(s, healer, events) {
    const spec = specOf(healer)
    healer.nextPulse += spec.interval
    let repaired = 0
    for (const ally of s.enemies) {
      if (ally.type === healer.type || ally.hp === ally.maxHp || ally.chief || rules.enemies[ally.type].barrier ||
          !within(ally,healer.x,healer.y,spec.radius)) continue
      ally.hp = Math.min(ally.maxHp, ally.hp + spec.heal)
      repaired++
    }
    if (repaired) events.push({ kind:'heal', x:healer.x, y:healer.y, radius:spec.radius })
  }

  function launchEscorts(s, ship, type, count) {
    const route = routes.get(sector(s))[ship.lane]
    for (let i = 0; i < count; i++) {
      const escort = spawn(s, type, ship.lane, Math.max(0, ship.distanceAlongPath - i*27))
      if (ship.unpaid) escort.unpaid = true
      move(escort, 0, route)
    }
    s.waveTotal += count
    s.enemies.sort(closestToBaseFirst)
  }

  function strikePower(s) {
    const { evolveAfter, masterAfter, evolvedStrike, masterStrike } = rules.upgrades
    const scale = s.weapon.fixed ? 1 : unlocked(s,masterAfter) ? masterStrike : unlocked(s,evolveAfter) ? evolvedStrike : 1
    return Math.round(s.weapon.damage * scale)
  }

  function score(s, pad, damage, kills) {
    const { unit, path, type } = s.towers[pad] || {}
    const name = unit || path || type
    const row = s.tally[pad] ??= { unit: name, damage: 0, kills: 0 }
    if (name) row.unit = name
    row.damage += damage
    row.kills += kills
  }

  function hit(s, enemy, shot, events, pad) {
    const spec = specOf(enemy)
    let damage = shot === s.weapon ? strikePower(s) : shot.damage
    if (enemy.chill > 0 && s.tech.includes('shatter')) damage *= 1 + tech.shatter.extraDamage
    if (enemy.brittle) damage *= 1 + enemy.brittle
    const breaker = s.tech.includes('pierce')
    if (breaker && (enemy.type === 'green' || enemy.chief || spec.barrier || spec.armor || spec.rush)) {
      damage *= 1 + tech.pierce.extraDamage
    }
    if (spec.armor && !breaker && !shot.pierces && shot !== s.weapon) damage = Math.max(1,damage - spec.armor)
    damage = Math.round(damage)
    const { hp, barrier = 0 } = enemy
    if (enemy.barrier > 0) {
      if (shot === s.weapon) enemy.barrier = 0
      else {
        const blocked = Math.min(enemy.barrier, damage)
        enemy.barrier -= blocked
        damage -= blocked
      }
      if (!enemy.barrier) events.push({ kind:'break', x:enemy.x, y:enemy.y })
    }
    enemy.hp -= damage
    if (spec.regrow) enemy.calm = 0
    if (s.tally && pad !== undefined) score(s, pad, barrier - (enemy.barrier || 0) + Math.min(hp, damage), enemy.hp > 0 ? 0 : 1)
    if (enemy.phases && enemy.hp > 0 && enemy.hp <= enemy.maxHp * enemy.phases / ((spec.barriers || 1) + 1)) {
      enemy.phases--
      if (spec.barrier) {
        enemy.barrier = Math.round(spec.barrier * (enemy.might || 1))
        s.charge = s.weapon.charge
        events.push({ kind:'barrier', x:enemy.x, y:enemy.y })
      }
      if (spec.escort) launchEscorts(s,enemy,spec.escort,spec.count)
    }
    if (shot.slow || shot.brittle) chill(enemy, shot)
    if (shot.burn) ignite(enemy, shot, pad)
    if (enemy.hp > 0) return
    const { type, x, y } = enemy
    if (shot !== s.weapon) s.charge = Math.min(s.weapon.charge, s.charge + 1)
    s.pops++
    if (s.blitz) blitzRules.kill(s.blitz)
    if (!enemy.unpaid) s.gold += spec.gold
    events.push({ kind: 'pop', type, x, y, pad, ...(enemy.might && { might: enemy.might }), ...(enemy.chief && { chief: enemy.chief }) })
    if (spec.pact) for (const other of s.enemies) if (other.chief === enemy.chief) other.fury = true
    if (spec.hatch) launchEscorts(s,enemy,'drone',spec.hatch)
  }

  function strikeTarget(s, aim) {
    if (s.phase !== 'running' || s.charge < s.weapon.charge) return
    if (aim === undefined) {
      let lead
      for (const enemy of s.enemies) {
        if (!inView(enemy)) continue
        if (enemy.barrier) return enemy
        lead ??= enemy
      }
      return lead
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

  function strikeCount(s, aim) {
    return strikeTargets(s, aim).length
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

  function sight(s, pad, shot) {
    const { target } = s.towers[pad]
    const [x, y] = sector(s).pads[pad]
    const count = shot.targets || 1
    let ships
    for (const enemy of s.enemies) {
      if (!within(enemy, x, y, shot.range)) continue
      ships ??= []
      ships.push(enemy)
      if (!target && ships.length >= count) break
    }
    return ships && target ? priorities[target](ships).slice(0, count) : ships
  }

  function aimedAt(s, pad) {
    const tower = s.towers[pad]
    return tower && !(tower.pin > 0) && sight(s, pad, shots.get(tower) || stats(tower, s)) || []
  }

  function fire(s, pad, tower, events, divert) {
    let shot = shots.get(tower)
    if (!shot) {
      shot = stats(tower, s)
      shots.set(tower, shot)
    }
    if (divert?.(pad, shot, events)) {
      tower.cooldown += shot.interval
      return
    }
    let targets = sight(s, pad, shot)
    if (!targets) return
    const first = targets[0]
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
      hit(s, enemy, shot, events, pad)
    }
    recordShot(s, before, first, events)
  }

  function attack(s, x, y, radius, shot) {
    const closestToBase = s.phase === 'running' && s.enemies.find(enemy => within(enemy, x, y, radius))
    if (!closestToBase) return []
    const events = [{ kind: 'bolt', type: closestToBase.type, x: closestToBase.x, y: closestToBase.y }]
    hit(s, closestToBase, shot, events)
    s.enemies = s.enemies.filter(enemy => enemy.hp > 0)
    return events
  }

  // Ships without a lane of their own take the portals in turn.
  function portal({ lane }, launched, lanes) {
    return lane ?? launched % lanes.length
  }

  // The portal each boss of a wave comes out of, as [lane, type].
  function bossPortals(s, number) {
    const ships = fleet(s, number).flatMap(({ count, ...ship }) => Array(count).fill(ship))
    return ships.flatMap((ship, i) => rules.enemies[ship.type].barrier ? [[portal(ship, i, sector(s).paths), ship.type]] : [])
  }

  function closestToBaseFirst(a, b) {
    return a.remaining - b.remaining
  }

  // divert(pad, shot, events) may claim a loaded tower's shot by returning true.
  function tick(s, dt, divert) {
    const events = []
    if (s.phase !== 'running' || !Number.isFinite(dt) || dt <= 0) return events

    if (s.blitz) blitzRules.elapse(s.blitz,dt)
    const lanes = routes.get(sector(s))
    s.delay -= dt
    if (s.queue.length && s.delay <= 0) {
      const group = s.queue.shift()
      const lane = portal(group, s.launched, lanes)
      const ship = spawn(s, group.type, lane, group.at, group)
      if (group.unpaid) ship.unpaid = true
      if (group.at) {
        // Arriving through the rift is the jump.
        delete ship.jumpAt
        if (s.tech.includes('anchor')) Object.assign(ship, { chill: tech.anchor.duration, slow: tech.anchor.slow })
        place(ship, lanes[lane])
        events.push({ kind: 'rift', x: ship.x, y: ship.y })
      }
      s.launched++
      const { minimumGap, gapScale } = rules.swarm
      s.delay += s.swarm ? Math.min(group.gap, Math.max(minimumGap, group.gap * gapScale)) : group.gap
    }

    const enemies = s.enemies
    let keep = 0
    let sorted = true
    for (const enemy of enemies) {
      if (move(enemy, dt, lanes[enemy.lane ?? 0], events)) {
        if (keep && enemies[keep - 1].remaining > enemy.remaining) sorted = false
        enemies[keep++] = enemy
        continue
      }
      const { type, x, y } = enemy
      const { toll = rules.enemies[type].lives } = enemy
      if (s.blitz) blitzRules.breakChain(s.blitz)
      s.waveDamage += toll
      s.totalDamage += toll
      s.lives = Math.max(0, s.lives - toll)
      events.push({ kind: 'leak', type, x, y, ...(enemy.toll && { toll }), ...(enemy.chief && { chief: enemy.chief }) })
    }
    enemies.length = keep
    if (s.lives === 0) {
      s.phase = 'lost'
      return events
    }

    let burning
    for (const ship of s.enemies) {
      if (ship.nextPulse !== undefined && (ship.nextPulse -= dt) <= 0) repairFleet(s,ship,events)
      if (ship.heat) (burning ??= []).push(ship)
    }
    if (!sorted) enemies.sort(closestToBaseFirst)
    const before = s.pops
    if (burning) for (const ship of burning) smolder(s, ship, dt, events)
    const reload = dt * (s.boost > 0 ? tech.drive.speed : 1)
    s.boost = Math.max(0, s.boost - dt)
    for (let pad = 0; pad < s.towers.length; pad++) {
      const tower = s.towers[pad]
      if (!tower) continue
      if (tower.cooldown > 0) tower.cooldown -= reload
      if (tower.cooldown <= 0 && !(tower.pin > 0)) fire(s, pad, tower, events, divert)
    }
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
      if (s.wave === rules.upgrades.evolveAfter) s.gold += rules.upgrades.evolveCost
      repair(s)
      s.phase = s.wave === rules.waves.length ? 'won' : 'ready'
    }
    return events
  }

  return { withRules, newGame, blitz, kit, sector, locate, fleet, bossPortals, start, continueEndless, wavePlan, build, upgrade, evolve, aim, aimedAt, priorities: Object.keys(priorities), unlocked, sell, stats,
    offer, discover, grant, batteryCharge, strikePower, strikeTarget, strikeCount, strikeTargets, strike, swarmBonus, attack, tick }
})(typeof module === 'undefined' ? RULES : require('./rules.js'))

if (typeof module !== 'undefined') module.exports = Game
