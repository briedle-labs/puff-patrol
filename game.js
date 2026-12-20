const Game = (() => {
  const rules = typeof module === 'undefined' ? RULES : require('./rules.js')
  const route = rules.path.slice(1).map(([endX, endY], i) => {
    const [x, y] = rules.path[i]
    const dx = endX - x, dy = endY - y
    return { x, y, dx, dy, length: Math.hypot(dx, dy) }
  })

  function newGame() {
    return {
      phase: 'ready', gold: rules.gold, lives: rules.lives, wave: 0, pops: 0, charge: 0,
      swarm: false, entryLives: rules.lives, bestShot: 0, waveBest: 0,
      towers: rules.pads.map(() => null), enemies: [], queue: [], delay: 0
    }
  }

  function continueEndless(s) {
    if (s.phase !== 'won') return false
    s.phase = 'ready'
    return true
  }

  function wavePlan(number) {
    const count = rules.waves.length
    if (number <= count) return rules.waves[number - 1]
    const repeat = Math.min(count, rules.endless.repeat)
    return rules.waves[count - repeat + (number - count - 1) % repeat]
  }

  function start(s, swarm = false) {
    if (s.phase !== 'ready') return false
    const groups = wavePlan(s.wave + 1)
    s.queue = groups.flatMap(group => Array(group.count).fill(group))
    s.swarm = swarm
    s.entryLives = s.lives
    s.waveBest = 0
    s.delay = 0
    s.wave++
    s.phase = 'running'
    for (const tower of s.towers) if (tower) tower.cooldown = 0
    return true
  }

  function range({ type, level }) {
    return rules.towers[type].range + 12 * (level - 1)
  }

  function stats(tower) {
    const { type, level } = tower
    const base = rules.towers[type]
    return {
      ...base,
      range: range(tower),
      damage: base.damage[level - 1],
      upgrade: level < 3 ? base.cost : null,
      sell: Math.floor(base.cost * level * 0.75)
    }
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

  function move(enemy, dt) {
    const speed = rules.enemies[enemy.type].speed
    enemy.distanceAlongPath += speed * dt * (enemy.chill > 0 ? 1 - enemy.slow : 1)
    enemy.chill = Math.max(0, enemy.chill - dt)
    let left = enemy.distanceAlongPath
    for (const { x, y, dx, dy, length } of route) {
      if (left < length) {
        enemy.x = x + dx * left / length
        enemy.y = y + dy * left / length
        return true
      }
      left -= length
    }
    [enemy.x, enemy.y] = rules.path.at(-1)
    return false
  }

  function inView(enemy) {
    return enemy.hp > 0 && enemy.distanceAlongPath >= rules.safeEntryPixels
  }

  function within(enemy, x, y, radius) {
    return inView(enemy) && (enemy.x - x) ** 2 + (enemy.y - y) ** 2 <= radius ** 2
  }

  function hit(s, enemy, shot, events) {
    enemy.hp -= shot.damage
    if (shot.slow) {
      enemy.chill = shot.duration
      enemy.slow = shot.slow
    }
    if (enemy.hp > 0) return
    const { type, x, y } = enemy
    if (shot !== rules.strike) s.charge = Math.min(rules.strike.charge, s.charge + 1)
    s.pops++
    s.gold += rules.enemies[type].gold
    events.push({ kind: 'pop', type, x, y })
  }

  function strikeTarget(s) {
    if (s.phase === 'running' && s.charge >= rules.strike.charge) return s.enemies.find(inView)
  }

  function recordShot(s, before, target, events) {
    const count = s.pops - before
    if (count <= s.waveBest) return
    s.waveBest = count
    s.bestShot = Math.max(s.bestShot, count)
    if (count >= 3) events.push({kind:'combo', count, x:target.x, y:target.y})
  }

  function swarmBonus(s) {
    return s.swarm && s.waveBest >= rules.swarm.target && s.lives === s.entryLives
      ? rules.swarm.bonus : 0
  }

  function strikeTargets(s) {
    const target = strikeTarget(s)
    if (!target) return []
    return s.enemies.filter(e => within(e, target.x, target.y, rules.strike.radius))
  }

  function strike(s) {
    const targets = strikeTargets(s)
    if (!targets.length) return []
    const { x, y } = targets[0]
    const events = [{ kind: 'strike', x, y }]
    s.charge = 0
    const before = s.pops
    for (const enemy of targets) hit(s, enemy, rules.strike, events)
    recordShot(s, before, targets[0], events)
    s.enemies = s.enemies.filter(enemy => enemy.hp > 0)
    return events
  }

  function fire(s, pad, tower, events) {
    const [x, y] = rules.pads[pad]
    const radius = range(tower)
    const first = s.enemies.find(e => within(e, x, y, radius))
    if (!first) return
    const shot = stats(tower)
    let targets = [first]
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
      if (enemy === first || shot.chain) {
        events.push({ kind: 'shot', pad, x, y, from })
        from = { x, y }
      }
      hit(s, enemy, shot, events)
    }
    recordShot(s, before, first, events)
  }

  function closestToBaseFirst(a, b) {
    return b.distanceAlongPath - a.distanceAlongPath
  }

  function tick(s, dt) {
    const events = []
    if (s.phase !== 'running' || !Number.isFinite(dt) || dt <= 0) return events

    s.delay -= dt
    if (s.queue.length && s.delay <= 0) {
      const group = s.queue.shift()
      const extra = Math.max(0, s.wave - rules.waves.length) * rules.endless.extraHealth
      const hp = Math.round(rules.enemies[group.type].hp * (1 + extra))
      s.enemies.push({ type: group.type, hp, maxHp: hp, distanceAlongPath: 0, chill: 0 })
      const { minimumGap, gapScale } = rules.swarm
      s.delay += s.swarm ? Math.min(group.gap, Math.max(minimumGap, group.gap * gapScale)) : group.gap
    }

    s.enemies = s.enemies.filter(enemy => {
      if (move(enemy, dt)) return true
      const { type, x, y } = enemy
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
    s.towers.forEach((tower, pad) => {
      if (!tower) return
      if (tower.cooldown > 0) tower.cooldown -= dt
      if (tower.cooldown <= 0) fire(s, pad, tower, events)
    })
    if (s.pops !== before) s.enemies = s.enemies.filter(enemy => enemy.hp > 0)
    if (s.queue.length === 0 && s.enemies.length === 0) {
      s.gold += rules.waveBonus + swarmBonus(s)
      s.phase = s.wave === rules.waves.length ? 'won' : 'ready'
    }
    return events
  }

  return { newGame, start, continueEndless, wavePlan, build, upgrade, sell, stats, strikeTarget, strikeTargets, strike, swarmBonus, tick }
})()

if (typeof module !== 'undefined') module.exports = Game
