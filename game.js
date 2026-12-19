const Game = (() => {
  const rules = typeof module === 'undefined' ? RULES : require('./rules.js')

  function newGame() {
    return {
      phase: 'ready', gold: rules.gold, lives: rules.lives, wave: 0, pops: 0, charge: 0,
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

  function start(s) {
    if (s.phase !== 'ready') return false
    const groups = wavePlan(s.wave + 1)
    s.queue = groups.flatMap(group => Array(group.count).fill(group))
    s.delay = 0
    s.wave++
    s.phase = 'running'
    for (const tower of s.towers) if (tower) tower.cooldown = 0
    return true
  }

  function stats({ type, level }) {
    const base = rules.towers[type]
    return {
      ...base,
      range: base.range + 12 * (level - 1),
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
    for (let i = 1; i < rules.path.length; i++) {
      const [x, y] = rules.path[i - 1]
      const [endX, endY] = rules.path[i]
      const length = Math.hypot(endX - x, endY - y)
      if (left < length) {
        enemy.x = x + (endX - x) * left / length
        enemy.y = y + (endY - y) * left / length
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

  function strike(s) {
    const target = strikeTarget(s)
    if (!target) return []
    const { x, y } = target
    const events = [{ kind: 'strike', x, y }]
    s.charge = 0
    for (const enemy of s.enemies) {
      if (inView(enemy) && Math.hypot(enemy.x - x, enemy.y - y) <= rules.strike.radius) {
        hit(s, enemy, rules.strike, events)
      }
    }
    s.enemies = s.enemies.filter(enemy => enemy.hp > 0)
    return events
  }

  function fire(s, pad, tower, events) {
    const shot = stats(tower)
    const [x, y] = rules.pads[pad]
    const visible = s.enemies.filter(inView)
    const first = visible.find(e => Math.hypot(e.x - x, e.y - y) <= shot.range)
    if (!first) return

    let targets = [first]
    if (shot.splash) {
      targets = visible.filter(e => Math.hypot(e.x - first.x, e.y - first.y) <= shot.splash)
    }
    if (shot.chain) {
      while (targets.length < shot.chain) {
        const last = targets.at(-1)
        const next = visible.find(e => !targets.includes(e) &&
          Math.hypot(e.x - last.x, e.y - last.y) <= shot.reach)
        if (!next) break
        targets.push(next)
      }
    }

    tower.cooldown += shot.interval
    let from = null
    for (const enemy of targets) {
      const { x, y } = enemy
      if (enemy === first || shot.chain) {
        events.push({ kind: 'shot', pad, x, y, from })
        from = { x, y }
      }
      hit(s, enemy, shot, events)
    }
  }

  function closestToBaseFirst(a, b) {
    return b.distanceAlongPath - a.distanceAlongPath
  }

  function tick(s, dt) {
    const events = []
    if (s.phase !== 'running') return events

    s.delay -= dt
    if (s.queue.length && s.delay <= 0) {
      const group = s.queue.shift()
      const extra = Math.max(0, s.wave - rules.waves.length) * rules.endless.extraHealth
      const hp = Math.round(rules.enemies[group.type].hp * (1 + extra))
      s.enemies.push({ type: group.type, hp, maxHp: hp, distanceAlongPath: 0, chill: 0 })
      s.delay += group.gap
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
    s.towers.forEach((tower, pad) => {
      if (!tower) return
      if (tower.cooldown > 0) tower.cooldown -= dt
      if (tower.cooldown <= 0) fire(s, pad, tower, events)
    })
    s.enemies = s.enemies.filter(enemy => enemy.hp > 0)
    if (s.queue.length === 0 && s.enemies.length === 0) {
      s.gold += rules.waveBonus
      s.phase = s.wave === rules.waves.length ? 'won' : 'ready'
    }
    return events
  }

  return { newGame, start, continueEndless, wavePlan, build, upgrade, sell, stats, strikeTarget, strike, tick }
})()

if (typeof module !== 'undefined') module.exports = Game
