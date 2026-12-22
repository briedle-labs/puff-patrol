const Forces = (() => {
  const baseRules = typeof module === 'undefined' ? RULES : require('./rules.js')

  const freeze = value => {
    if (!value || typeof value !== 'object') return value
    for (const item of Object.values(value)) freeze(item)
    return Object.freeze(value)
  }

  const units = freeze({
    infantry: {
      name: 'Infantry',
      text: 'Low-cost rifle squad that holds early bends and fires faster inside the Hero ring.',
      cost: 40, type: 'dart', level: 1,
      next: ['gunner', 'demolition', 'marksman', 'chemical', 'science'],
      damage: 4, range: 145, interval: 0.5
    },

    gunner: {
      name: 'Gunner',
      text: 'Rapid ballistic fire against unarmored ships. Strong inside the Hero ring, weak into heavy armor.',
      cost: 55, type: 'dart', level: 2,
      next: ['nest', 'minigun'],
      damage: 5, range: 155, interval: 0.25
    },
    demolition: {
      name: 'Demolition',
      text: 'Explosive blast shells that clear packed groups around bends. Slow reload against lone runners.',
      cost: 65, type: 'cannon', level: 2,
      next: ['mortar', 'rocket'],
      damage: 20, range: 160, interval: 1.2, splash: 88
    },
    marksman: {
      name: 'Marksman',
      text: 'Long-range piercing rifle that ignores armor and reaches across bends. Slow against crowds.',
      cost: 70, type: 'dart', level: 2,
      next: ['sniper', 'railgun'],
      damage: 22, range: 230, interval: 1.15, pierces: true
    },
    chemical: {
      name: 'Chemical',
      text: 'Short-range incendiary blast that leaves ships burning for 2.5s.',
      cost: 60, type: 'cannon', level: 2,
      next: ['flame', 'acid'],
      damage: 8, range: 140, interval: 0.85, splash: 62, burn: 5, ticks: 5
    },
    science: {
      name: 'Science',
      text: 'Dual-beam disruptor that arcs between two ships and slows both.',
      cost: 60, type: 'frost', level: 2,
      next: ['cryo', 'tesla'],
      damage: 7, range: 155, interval: 0.7, chain: 2, reach: 100, slow: 0.35, duration: 1.5
    },

    nest: {
      name: 'MG Nest',
      text: 'Suppresses 3 ships at once across medium range. Sweeps drones and fast packs.',
      cost: 125, type: 'dart', level: 3, next: [],
      damage: 8, range: 175, interval: 0.3, targets: 3
    },
    minigun: {
      name: 'Minigun',
      text: 'Rotary cannon with rapid single-target fire. Melts unarmored hulls and barriers.',
      cost: 135, type: 'dart', level: 3, next: [],
      damage: 10, range: 150, interval: 0.16
    },
    mortar: {
      name: 'Mortar',
      text: 'Long-range heavy shell with a wide blast radius across bends.',
      cost: 140, type: 'cannon', level: 3, next: [],
      damage: 48, range: 245, interval: 1.6, splash: 125
    },
    rocket: {
      name: 'Rocket',
      text: 'Armor-piercing warhead with tight splash against heavy ships and escorts.',
      cost: 145, type: 'cannon', level: 3, next: [],
      damage: 66, range: 195, interval: 1.2, splash: 68, pierces: true
    },
    sniper: {
      name: 'Sniper',
      text: 'Extreme-range piercing rifle that reaches across the rift to pick off priority ships.',
      cost: 140, type: 'dart', level: 3, next: [],
      damage: 58, range: 315, interval: 1.05, pierces: true
    },
    railgun: {
      name: 'Railgun',
      text: 'High-impact piercing slug with peak single-target damage against armor and bosses.',
      cost: 150, type: 'dart', level: 3, next: [],
      damage: 108, range: 235, interval: 1.5, pierces: true
    },
    flame: {
      name: 'Flamethrower',
      text: 'Close-range napalm blast that coats packs in heavy lingering burn.',
      cost: 130, type: 'cannon', level: 3, next: [],
      damage: 16, range: 142, interval: 0.6, splash: 86, burn: 9, ticks: 5
    },
    acid: {
      name: 'Acid',
      text: 'Piercing corrosive burn that leaves targets brittle, taking 35% more damage from all fire.',
      cost: 135, type: 'dart', level: 3, next: [],
      // Mild slow keeps game.js chill active for brittle without overriding Cryo's stronger slow.
      damage: 24, range: 180, interval: 0.85, pierces: true, burn: 11, ticks: 6, slow: 0.18, duration: 3, brittle: 0.35
    },
    cryo: {
      name: 'Cryo',
      text: 'Wide freezing zone that cuts ship speed by 58% across nearby lanes.',
      cost: 125, type: 'frost', level: 3, next: [],
      damage: 22, range: 175, interval: 0.8, slow: 0.58, duration: 2.4, chillRadius: 118
    },
    tesla: {
      name: 'Tesla',
      text: 'High-voltage arc that jumps across up to 5 spread-out ships.',
      cost: 145, type: 'storm', level: 3, next: [],
      damage: 24, range: 175, interval: 0.65, chain: 5, reach: 145
    }
  })

  const parentOf = {}
  for (const [id, spec] of Object.entries(units)) {
    for (const child of spec.next) parentOf[child] = id
  }

  const totalCostOf = {}
  for (const id of Object.keys(units)) {
    let sum = 0
    let cursor = id
    while (cursor) {
      sum += units[cursor].cost
      cursor = parentOf[cursor]
    }
    totalCostOf[id] = sum
  }

  const salvageBonus = freeze({
    splitTargets: 1,
    splitChains: 2,
    winterSlow: 0.3,
    winterDuration: 1.4,
    winterFrostRadius: 90,
    winterExtraRadius: 28,
    winterExtraDuration: 0.6,
    scopeRange: 30
  })

  const salvage = freeze({
    split: {
      name: 'Split Optics',
      text: 'Rifle, Gunner, Marksman, and Acid squads fire at 1 extra ship. Science and Tesla jump to 2 more.'
    },
    winter: {
      name: 'Cryo Shells',
      text: 'Explosive and Chemical blasts slow packs by 30% for 1.4s. Science and Cryo chill wider and longer.'
    },
    scope: {
      name: 'Long Sight',
      text: 'Adds 30 range to every squad so bends and back pads engage earlier.'
    }
  })

  const modes = freeze({
    standard: {
      name: 'Standard',
      text: 'Steady funding and clear wave pacing. Rewards planned formations and upgrades without frantic play.'
    },
    veteran: {
      name: 'Veteran',
      text: 'Tighter budget, tougher hulls, and heavier escorts. Rewards active rallies, targeting, and timed barrages.'
    }
  })

  const waves = freeze([
    { name: 'Scout Probe', text: 'Light scouts and a few fighters test the first bend. Deploy infantry and keep your Hero near active squads.' },
    { name: 'Speeder Raid', text: 'Fast raiders slip past slow reloads. Watch which corners give the longest firing window.' },
    { name: 'Armored Column', text: 'Bulwarks soak light hits with thick plating. Check how each specialization handles armor.' },
    { name: 'Brood and Medics', text: 'Carriers split into fast drones while Menders patch nearby hulls. Target priorities matter here.' },
    { name: 'Shield Captain', text: 'A single-barrier flagship leads the assault. Clearing wave 5 awards an advanced training grant and unlocks tier-3 capstones.' },
    { name: 'Warp Skirmish', text: 'Blinks jump forward along the rift behind armored escorts. Guard the rear bends and promote a capstone.' },
    { name: 'Research Flyover', text: 'The research ship is optional. Divert fire for alien tech, but watch for Blinks between the Carriers.' },
    { name: 'Iron Phalanx', text: 'Reavers sprint at half health beside armored ships and Menders. Keep watch on wounded chargers.' },
    { name: 'Twin Blitz', text: 'Warping flankers, charging Reavers, and drone carriers test your full line before the flagship.' },
    { name: 'Rift Titan', text: 'The Rift Titan raises two barriers, launches escorts, and ends the run if it breaches.' }
  ])

  const flyover = freeze({
    wave: 7,
    hp: 1700,
    enterAt: 4,
    duration: 20
  })

  const baseEnemies = freeze({
    red:     { hp: 13,   speed: 88,  gold: 3,   lives: 1 },
    blue:    { hp: 32,   speed: 78,  gold: 5,   lives: 2 },
    yellow:  { hp: 20,   speed: 155, gold: 4,   lives: 1 },
    green:   { hp: 92,   speed: 66,  gold: 7,   lives: 3 },
    carrier: { hp: 78,   speed: 72,  gold: 6,   lives: 3, hatch: 2 },
    drone:   { hp: 18,   speed: 156, gold: 2,   lives: 1 },
    bulwark: { hp: 108,  speed: 64,  gold: 8,   lives: 3, armor: 6 },
    mender:  { hp: 94,   speed: 80,  gold: 7,   lives: 2, heal: 22, radius: 120, interval: 1.9 },
    blink:   { hp: 104,  speed: 112, gold: 7,   lives: 2, jump: 240 },
    reaver:  { hp: 235,  speed: 74,  gold: 10,  lives: 4, rush: 1.75 },
    boss:    { hp: 780,  speed: 64,  gold: 48,  lives: 8, barrier: 210 },
    titan:   { hp: 2050, speed: 60,  gold: 100, lives: 20, barrier: 400, escort: 'reaver', count: 2, barriers: 2 }
  })

  const veteranEnemyDelta = freeze({
    red:     { gold: 2 },
    blue:    { gold: 4 },
    yellow:  { gold: 3 },
    green:   { gold: 6 },
    carrier: { gold: 5 },
    bulwark: { armor: 7, gold: 7 },
    mender:  { heal: 26, gold: 6 },
    blink:   { gold: 5 },
    reaver:  { gold: 8 },
    boss:    { barrier: 310, gold: 42 },
    titan:   { barrier: 580, count: 3 }
  })

  const standardWaves = freeze([
    [{ type: 'red', count: 10, gap: 1.25 }, { type: 'blue', count: 3, gap: 1.7 }],
    [{ type: 'blue', count: 4, gap: 1.4 }, { type: 'yellow', count: 8, gap: 0.9 }, { type: 'blue', count: 3, gap: 1.4 }],
    [{ type: 'red', count: 6, gap: 0.7 }, { type: 'bulwark', count: 3, gap: 1.7 }, { type: 'green', count: 3, gap: 1.4 }],
    [{ type: 'carrier', count: 3, gap: 1.95 }, { type: 'mender', count: 2, gap: 1.55 }, { type: 'blue', count: 6, gap: 0.9 }, { type: 'carrier', count: 2, gap: 1.75 }],
    [{ type: 'green', count: 2, gap: 1.2 }, { type: 'blue', count: 3, gap: 0.85 }, { type: 'boss', count: 1, gap: 1.2 }, { type: 'green', count: 1, gap: 1.2 }, { type: 'yellow', count: 8, gap: 0.75 }],
    [{ type: 'bulwark', count: 4, gap: 1.35 }, { type: 'blink', count: 6, gap: 1.05 }, { type: 'mender', count: 2, gap: 1.25 }, { type: 'blink', count: 3, gap: 0.95 }],
    [{ type: 'green', count: 4, gap: 1.2 }, { type: 'yellow', count: 10, gap: 0.52 }, { type: 'carrier', count: 2, gap: 1.55 },
      { type: 'reaver', count: 1, gap: 0.5 }, { type: 'blink', count: 2, gap: 0.5 }, { type: 'carrier', count: 2, gap: 1.55 }, { type: 'bulwark', count: 3, gap: 1.3 }],
    [{ type: 'bulwark', count: 5, gap: 1.2 }, { type: 'mender', count: 3, gap: 1.15 }, { type: 'reaver', count: 4, gap: 1.4 }, { type: 'green', count: 4, gap: 1.05 }],
    [{ type: 'blink', count: 7, gap: 0.92 }, { type: 'reaver', count: 5, gap: 1.2 }, { type: 'carrier', count: 3, gap: 1.35 }, { type: 'mender', count: 3, gap: 1.1 }],
    [{ type: 'bulwark', count: 4, gap: 0.95 }, { type: 'titan', count: 1, gap: 1.25 }, { type: 'mender', count: 3, gap: 1.1 }, { type: 'blink', count: 7, gap: 0.82 }, { type: 'yellow', count: 6, gap: 0.65 }]
  ])

  const veteranWaves = freeze([
    [{ type: 'red', count: 10, gap: 1.15 }, { type: 'blue', count: 4, gap: 1.55 }],
    [{ type: 'blue', count: 4, gap: 1.3 }, { type: 'yellow', count: 10, gap: 0.78 }, { type: 'blue', count: 3, gap: 1.3 }],
    [{ type: 'red', count: 6, gap: 0.65 }, { type: 'bulwark', count: 3, gap: 1.55 }, { type: 'mender', count: 1, gap: 1.35 }, { type: 'green', count: 3, gap: 1.35 }],
    [{ type: 'carrier', count: 4, gap: 1.7 }, { type: 'mender', count: 2, gap: 1.35 }, { type: 'yellow', count: 6, gap: 0.75 }, { type: 'carrier', count: 2, gap: 1.55 }],
    [{ type: 'green', count: 2, gap: 1.1 }, { type: 'blue', count: 3, gap: 0.8 }, { type: 'boss', count: 1, gap: 1.1 }, { type: 'mender', count: 2, gap: 1.0 }, { type: 'green', count: 2, gap: 1.1 }, { type: 'yellow', count: 8, gap: 0.65 }],
    [{ type: 'bulwark', count: 5, gap: 1.2 }, { type: 'blink', count: 7, gap: 0.95 }, { type: 'mender', count: 3, gap: 1.1 }, { type: 'blink', count: 3, gap: 0.85 }],
    [{ type: 'green', count: 4, gap: 1.1 }, { type: 'yellow', count: 12, gap: 0.45 }, { type: 'carrier', count: 2, gap: 1.4 },
      { type: 'reaver', count: 1, gap: 0.5 }, { type: 'blink', count: 2, gap: 0.5 }, { type: 'carrier', count: 3, gap: 1.4 }, { type: 'bulwark', count: 3, gap: 1.2 }],
    [{ type: 'bulwark', count: 6, gap: 1.1 }, { type: 'mender', count: 3, gap: 1.05 }, { type: 'reaver', count: 5, gap: 1.25 }, { type: 'green', count: 5, gap: 0.95 }],
    [{ type: 'blink', count: 8, gap: 0.82 }, { type: 'reaver', count: 6, gap: 1.1 }, { type: 'carrier', count: 4, gap: 1.2 }, { type: 'mender', count: 3, gap: 1.0 }],
    [{ type: 'bulwark', count: 5, gap: 0.85 }, { type: 'titan', count: 1, gap: 1.15 }, { type: 'mender', count: 3, gap: 1.0 }, { type: 'blink', count: 8, gap: 0.72 }, { type: 'reaver', count: 2, gap: 1.0 }]
  ])

  const modeConfig = freeze({
    standard: {
      gold: 120,
      waveBonus: 16,
      evolveCost: 135,
      hull: 1,
      reinforcements: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1.08, 7: 1.15, 8: 1.22, 9: 1.28, 10: 1.34 },
      waves: standardWaves,
      enemyDelta: {}
    },
    veteran: {
      gold: 105,
      waveBonus: 10,
      evolveCost: 110,
      hull: 1.18,
      reinforcements: { 1: 1, 2: 1, 3: 1, 4: 1.04, 5: 1.14, 6: 1.2, 7: 1.28, 8: 1.36, 9: 1.44, 10: 1.52 },
      waves: veteranWaves,
      enemyDelta: veteranEnemyDelta
    }
  })

  const shotFields = ['splash', 'targets', 'chain', 'reach', 'slow', 'duration', 'pierces', 'chillRadius', 'brittle', 'burn', 'ticks']

  function stats(tower, game) {
    if (!tower || typeof tower !== 'object' || typeof tower.unit !== 'string' || !Object.hasOwn(units, tower.unit)) {
      throw new Error('Unknown unit: ' + (tower && tower.unit))
    }
    const spec = units[tower.unit]
    const shot = {
      unit: tower.unit,
      name: spec.name,
      text: spec.text,
      cost: spec.cost,
      type: spec.type,
      level: spec.level,
      next: spec.next.slice(),
      damage: spec.damage,
      range: spec.range,
      interval: spec.interval,
      // Keep upgrade null so stock Game.upgrade never deducts undefined gold on .unit towers.
      upgrade: null,
      sell: Math.floor(totalCostOf[tower.unit] * 0.75)
    }
    for (const key of shotFields) {
      if (spec[key] !== undefined) shot[key] = spec[key]
    }
    const tech = Array.isArray(game?.tech) ? game.tech : []
    if (tech.includes('scope')) shot.range += salvageBonus.scopeRange
    if (tech.includes('split')) {
      if (shot.chain) shot.chain += salvageBonus.splitChains
      else if (shot.type === 'dart' && !shot.splash) shot.targets = (shot.targets || 1) + salvageBonus.splitTargets
    }
    if (tech.includes('winter')) {
      if (shot.splash) {
        shot.slow = Math.max(shot.slow || 0, salvageBonus.winterSlow)
        shot.duration = Math.max(shot.duration || 0, salvageBonus.winterDuration)
      }
      if (shot.type === 'frost') {
        shot.chillRadius = shot.chillRadius
          ? shot.chillRadius + salvageBonus.winterExtraRadius
          : salvageBonus.winterFrostRadius
        shot.duration = Math.round(((shot.duration || 0) + salvageBonus.winterExtraDuration) * 100) / 100
      }
    }
    return shot
  }

  function cloneValue(value) {
    if (Array.isArray(value)) return value.map(cloneValue)
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, cloneValue(v)]))
    }
    return value
  }

  function rules(mode = 'standard') {
    if (typeof mode !== 'string' || !Object.hasOwn(modeConfig, mode)) {
      throw new Error('Unknown campaign mode: ' + mode)
    }
    const cfg = modeConfig[mode]
    const vegaBase = baseRules.sectors.vega
    const enemies = {}
    for (const [id, spec] of Object.entries(baseEnemies)) {
      enemies[id] = freeze({ ...spec, ...(cfg.enemyDelta[id] || {}) })
    }
    return freeze({
      gold: cfg.gold,
      lives: 20,
      firstSector: 'vega',
      waveBonus: cfg.waveBonus,
      swarm: { ...baseRules.swarm, bonus: 0 },
      endless: { repeat: 1, extraHealth: 0 },
      safeEntryPixels: baseRules.safeEntryPixels,
      strike: { ...baseRules.strike },
      drafts: [],
      tech: cloneValue(baseRules.tech),
      towers: cloneValue(baseRules.towers),
      evolutions: cloneValue(baseRules.evolutions),
      upgrades: {
        evolveAfter: 5,
        evolveCost: cfg.evolveCost,
        evolvedStrike: 1,
        masterAfter: 11,
        masterCost: 0,
        masterStrike: 1
      },
      enemies,
      waves: cloneValue(cfg.waves),
      sectors: {
        vega: {
          name: vegaBase.name,
          rank: modes[mode].name,
          hull: cfg.hull,
          reinforcements: { ...cfg.reinforcements },
          brief: vegaBase.brief,
          paths: cloneValue(vegaBase.paths),
          pads: cloneValue(vegaBase.pads)
        }
      },
      unitStats: stats
    })
  }

  return freeze({ units, stats, modes, waves, salvage, flyover, rules })
})()

if (typeof module !== 'undefined') module.exports = Forces
