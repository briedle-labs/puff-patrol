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
      text: 'Fires a rifle. Train this squad in one of five roles.',
      cost: 40, type: 'dart', level: 1,
      next: ['gunner', 'demolition', 'marksman', 'chemical', 'science'],
      damage: 4, range: 145, interval: 0.5
    },

    gunner: {
      name: 'Gunner',
      text: 'Rapid fire struggles against armor.',
      cost: 55, type: 'dart', level: 2,
      next: ['nest', 'minigun'],
      damage: 8, range: 155, interval: 0.4
    },
    demolition: {
      name: 'Demolition',
      text: 'Clears tight packs. Reloads slowly.',
      cost: 65, type: 'cannon', level: 2,
      next: ['mortar', 'rocket'],
      damage: 20, range: 160, interval: 1.2, splash: 88
    },
    marksman: {
      name: 'Marksman',
      text: 'Picks off armored ships across the bend.',
      cost: 70, type: 'dart', level: 2,
      next: ['sniper', 'railgun'],
      damage: 18, range: 230, interval: 1.15, pierces: true
    },
    chemical: {
      name: 'Chemical',
      text: 'Sets nearby ships on fire for 2.5s. The fire eats through armor.',
      cost: 60, type: 'cannon', level: 2,
      next: ['flame', 'acid'],
      damage: 8, range: 140, interval: 0.85, splash: 62, burn: 5, ticks: 5, pierces: true
    },
    science: {
      name: 'Science',
      text: 'Slows two ships with one shot.',
      cost: 60, type: 'frost', level: 2,
      next: ['cryo', 'tesla'],
      damage: 9, range: 155, interval: 0.7, chain: 2, reach: 100, slow: 0.35, duration: 1.5
    },

    nest: {
      name: 'MG Nest',
      text: 'Fires at three ships at once.',
      cost: 125, type: 'dart', level: 3, next: [],
      damage: 14, range: 180, interval: 0.35, targets: 3
    },
    minigun: {
      name: 'Minigun',
      text: 'Pours fire into a single hull or barrier.',
      cost: 135, type: 'dart', level: 3, next: [],
      damage: 11, range: 150, interval: 0.16
    },
    mortar: {
      name: 'Mortar',
      text: 'Hits a wide area from a distance.',
      cost: 140, type: 'cannon', level: 3, next: [],
      damage: 60, range: 250, interval: 1.55, splash: 130
    },
    rocket: {
      name: 'Rocket',
      text: 'Pierces armor and hits nearby escorts.',
      cost: 145, type: 'cannon', level: 3, next: [],
      damage: 62, range: 195, interval: 1.2, splash: 60, pierces: true
    },
    sniper: {
      name: 'Sniper',
      text: 'Longest reach. Picks off distant targets.',
      cost: 140, type: 'dart', level: 3, next: [],
      damage: 58, range: 315, interval: 1.05, pierces: true
    },
    railgun: {
      name: 'Railgun',
      text: 'Heavy hits for bosses and armored ships.',
      cost: 150, type: 'dart', level: 3, next: [],
      damage: 108, range: 235, interval: 1.5, pierces: true
    },
    flame: {
      name: 'Flamethrower',
      text: 'Burns whole packs at close range, armor and all.',
      cost: 130, type: 'cannon', level: 3, next: [],
      damage: 22, range: 150, interval: 0.6, splash: 86, burn: 9, ticks: 5, pierces: true
    },
    acid: {
      name: 'Acid',
      text: 'Melts armor and makes other shots hit 35% harder.',
      cost: 135, type: 'dart', level: 3, next: [],
      damage: 24, range: 180, interval: 0.85, pierces: true, burn: 11, ticks: 6, slow: 0.18, duration: 3, brittle: 0.35
    },
    cryo: {
      name: 'Cryo',
      text: 'Slows a whole pack by 58%.',
      cost: 125, type: 'frost', level: 3, next: [],
      damage: 22, range: 175, interval: 0.8, slow: 0.58, duration: 2.4, chillRadius: 118
    },
    tesla: {
      name: 'Tesla',
      text: 'Arcs between scattered ships.',
      cost: 145, type: 'storm', level: 3, next: [],
      damage: 28, range: 175, interval: 0.65, chain: 5, reach: 145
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

  // Two identical squads fire as one. The extra eighth pays for the emptied site.
  const platoon = freeze({ reach: 240, damage: 2.25, level: 2 })

  const salvageBonus = freeze({
    splitTargets: 1,
    splitChains: 2,
    winterSlow: 0.3,
    winterDuration: 1.4,
    winterFrostRadius: 90,
    winterExtraRadius: 28,
    winterExtraDuration: 0.6,
    scopeRange: 25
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
      text: 'Adds 25 range to every squad, so each one covers more of the road.'
    },
    shatter: {
      name: 'Resonance',
      text: 'Slowed ships take 80% more damage, and slowed Blinks can’t jump. Pair it with Science, Cryo or Acid squads.'
    },
    pierce: {
      name: 'Phase Rounds',
      text: 'Every squad ignores armor and hits Bulwarks, Reavers, Gunships and bosses 20% harder.'
    },
    drive: {
      name: 'Overcharge',
      text: 'Barrages need 3 fewer kills, and each one makes every squad fire twice as fast for 8s.'
    },
    repair: {
      name: 'Repair Drones',
      text: 'Restores half of the shields you have lost, once.'
    }
  })

  const modes = freeze({
    standard: {
      name: 'Standard',
      text: 'More credits. Walk with the fight and a sensible plan should hold.'
    },
    veteran: {
      name: 'Veteran',
      text: 'Fewer credits. Time your barrages against tougher fleets.'
    }
  })

  // The hero's choices with the campaign's own numbers. Field command keeps the ones in command.js.
  const skills = freeze({
    marksman: { tier: 0, name: 'Marksman', text: 'Rifle hits three times as hard, fires twice as fast and pierces armor.', damage: 3, interval: 0.5 },
    signals: { tier: 0, name: 'Signals', text: 'Widen your ring and make squads inside it fire faster.', ring: 25, rally: 0.3 },
    point: { tier: 1, name: 'Rally point', text: 'Give squads in your ring a bigger firing speed bonus.', rally: 0.8 },
    order: { tier: 1, name: 'Battalion order', text: 'Squads outside your ring fire 60% faster. Every squad’s kills earn merit.', order: 1.6 }
  })

  const medals = freeze({
    flawless: { name: 'Flawless', text: 'Win without losing a shield.' },
    first: { name: 'First try', text: 'Win without retrying a wave.' },
    lean: { name: 'Lean', text: 'Win after spending no more than 700 credits.', spend: 700 },
    book: { name: 'By the book', text: 'Win without the emergency nuke.' },
    volunteer: { name: 'Volunteer', text: 'Win after completing all three contracts.' }
  })

  // The rift opens on the top stretch of the road, this far along it.
  const rift = freeze({ at: 1120, announce: 5 })

  // Each squad lost to the blast pays back this share of its sale price, enough to start rebuilding.
  const nuke = freeze({ after: 5, bossDamage: 0.3, squads: 2, refund: 0.5 })

  // Each campaign draws one early wave and two late ones.
  const contracts = freeze({
    gap: 0.5,
    draws: [{ waves: [3, 4], count: 1 }, { waves: [6, 8, 9], count: 2 }],
    early: [
      { name: 'Smuggler run', text: 'Fourteen Speeders join the wave.', ships: [{ type: 'yellow', count: 14 }] },
      { name: 'Armored escort', text: 'Six Bulwarks join the wave.', ships: [{ type: 'bulwark', count: 6 }] },
      { name: 'Stray brood', text: 'Six Carriers join the wave.', ships: [{ type: 'carrier', count: 6 }] }
    ],
    late: [
      { name: 'Reaver hunt', text: 'Six Reavers join the wave, one of them through the rift.',
        ships: [{ type: 'reaver', count: 5 }, { type: 'reaver', count: 1, at: rift.at }] },
      { name: 'Blink cell', text: 'Nine Blinks join the wave, one of them through the rift.',
        ships: [{ type: 'blink', count: 8 }, { type: 'blink', count: 1, at: rift.at }] },
      { name: 'Siege column', text: 'Two Menders and seven Bulwarks join the wave, one Bulwark through the rift.',
        ships: [{ type: 'bulwark', count: 6 }, { type: 'mender', count: 2 }, { type: 'bulwark', count: 1, at: rift.at }] },
      { name: 'Gunship wing', text: 'Seven Gunships join the wave and pin squads, three of them through the rift.',
        ships: [{ type: 'green', count: 4 }, { type: 'green', count: 3, at: rift.at }] },
      { name: 'Brood convoy', text: 'Six Carriers join the wave, one of them through the rift.',
        ships: [{ type: 'carrier', count: 5 }, { type: 'carrier', count: 1, at: rift.at }] }
    ]
  })

  const waves = freeze([
    { name: 'Scout Probe', text: 'Light scouts and a few fighters test the first bend. Deploy infantry and keep your Hero near active squads.' },
    { name: 'Speeder Raid', text: 'Fast raiders slip past slow reloads. Recruit a second squad and keep your hero where both can shoot.' },
    { name: 'Armored Column', text: 'Bulwarks soak light hits with thick plating. Check how each specialization handles armor.' },
    { name: 'Brood and Medics', text: 'Carriers split into fast drones while Menders patch nearby hulls. Aim one squad at Weakest to finish the drones.' },
    { name: 'Shield Captain', text: 'The Captain raises a barrier at half health. Win a training grant, your final upgrades and one emergency nuke.' },
    { name: 'Warp Skirmish', text: 'The rift opens on the top stretch and Fighters pour out behind your front squads. Blinks jump past them too.' },
    { name: 'Research Flyover', text: 'The research ship is optional. Divert fire for alien tech, but Speeders come through the rift while your squads look up.' },
    { name: 'Iron Phalanx', text: 'Gunships come through the rift and pin your best squads. Stand beside one to free it. Reavers sprint at half health.' },
    { name: 'Twin Blitz', text: 'Blinks and Reavers hit your front line while Carriers open their bays at the rift.' },
    { name: 'Rift Titan', text: 'The Rift Titan raises two barriers, launches escorts and costs 12 shields if it gets through. Blinks arrive by the rift behind it.' }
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
    bulwark: { hp: 108,  speed: 64,  gold: 8,   lives: 3, armor: 4 },
    mender:  { hp: 94,   speed: 80,  gold: 7,   lives: 2, heal: 22, radius: 120, interval: 1.9 },
    blink:   { hp: 104,  speed: 112, gold: 7,   lives: 2, jump: 240 },
    reaver:  { hp: 235,  speed: 74,  gold: 10,  lives: 3, rush: 1.75 },
    boss:    { hp: 780,  speed: 64,  gold: 48,  lives: 6, barrier: 210 },
    titan:   { hp: 2050, speed: 60,  gold: 100, lives: 12, barrier: 400, escort: 'reaver', count: 2, barriers: 2 }
  })

  const veteranEnemyDelta = freeze({
    red:     { gold: 2 },
    blue:    { gold: 4 },
    yellow:  { gold: 3 },
    green:   { gold: 6 },
    carrier: { gold: 5 },
    bulwark: { armor: 6, gold: 7 },
    mender:  { heal: 26, gold: 6 },
    blink:   { gold: 5 },
    reaver:  { gold: 8 },
    boss:    { barrier: 310, gold: 42 },
    titan:   { hp: 1600, barrier: 480, count: 3 }
  })

  const standardWaves = freeze([
    [{ type: 'red', count: 4, gap: 0.8 }, { type: 'blue', count: 1, gap: 2.2 }, { type: 'red', count: 4, gap: 0.8 }, { type: 'blue', count: 1, gap: 2.2 },
      { type: 'red', count: 4, gap: 0.8 }],
    [{ type: 'yellow', count: 4, gap: 0.6 }, { type: 'blue', count: 2, gap: 1.4 }, { type: 'red', count: 4, gap: 0.5 }, { type: 'yellow', count: 4, gap: 0.6 },
      { type: 'blue', count: 2, gap: 1.4 }, { type: 'red', count: 4, gap: 0.5 }],
    [{ type: 'red', count: 6, gap: 0.8 }, { type: 'bulwark', count: 3, gap: 1.8 }, { type: 'green', count: 3, gap: 1.5 }, { type: 'blue', count: 3, gap: 1.2 }],
    [{ type: 'carrier', count: 3, gap: 1.95 }, { type: 'mender', count: 2, gap: 1.55 }, { type: 'blue', count: 6, gap: 1.0 }, { type: 'carrier', count: 2, gap: 1.75 },
      { type: 'red', count: 5, gap: 0.7 }],
    [{ type: 'green', count: 2, gap: 1.3 }, { type: 'blue', count: 4, gap: 1.0 }, { type: 'red', count: 6, gap: 0.6 }, { type: 'boss', count: 1, gap: 1.3 },
      { type: 'green', count: 2, gap: 1.3 }, { type: 'yellow', count: 9, gap: 0.8 }],
    [{ type: 'bulwark', count: 4, gap: 1.4 }, { type: 'blue', count: 4, gap: 1.1, at: rift.at }, { type: 'blink', count: 6, gap: 1.15 }, { type: 'reaver', count: 1, gap: 1.0, at: rift.at },
      { type: 'mender', count: 2, gap: 1.35 }, { type: 'blue', count: 3, gap: 1.1, at: rift.at }, { type: 'blink', count: 4, gap: 1.1 }],
    [{ type: 'green', count: 4, gap: 1.3 }, { type: 'yellow', count: 5, gap: 0.65 }, { type: 'yellow', count: 5, gap: 0.65, at: rift.at }, { type: 'carrier', count: 2, gap: 1.65 },
      { type: 'reaver', count: 1, gap: 0.5 }, { type: 'blink', count: 2, gap: 0.5 }, { type: 'carrier', count: 2, gap: 1.65 }, { type: 'yellow', count: 4, gap: 0.65, at: rift.at },
      { type: 'bulwark', count: 3, gap: 1.4 }, { type: 'blue', count: 2, gap: 1.1 }],
    [{ type: 'bulwark', count: 5, gap: 1.3 }, { type: 'mender', count: 2, gap: 1.25 }, { type: 'reaver', count: 2, gap: 1.5 }, { type: 'green', count: 2, gap: 1.2, at: rift.at },
      { type: 'reaver', count: 2, gap: 1.5, at: rift.at }, { type: 'bulwark', count: 4, gap: 1.3 }, { type: 'mender', count: 1, gap: 1.25 }, { type: 'green', count: 2, gap: 1.2, at: rift.at }],
    [{ type: 'blink', count: 7, gap: 1.0 }, { type: 'reaver', count: 3, gap: 1.3 }, { type: 'reaver', count: 2, gap: 1.3, at: rift.at }, { type: 'carrier', count: 1, gap: 1.45 },
      { type: 'carrier', count: 2, gap: 1.45, at: rift.at }, { type: 'mender', count: 3, gap: 1.2 }, { type: 'blink', count: 4, gap: 1.0 }, { type: 'carrier', count: 1, gap: 1.45, at: rift.at },
      { type: 'reaver', count: 1, gap: 1.3 }],
    [{ type: 'bulwark', count: 4, gap: 1.05 }, { type: 'titan', count: 1, gap: 1.35 }, { type: 'mender', count: 3, gap: 1.2 }, { type: 'blink', count: 4, gap: 0.95 },
      { type: 'blink', count: 3, gap: 0.95, at: rift.at }, { type: 'yellow', count: 2, gap: 0.75 }, { type: 'yellow', count: 4, gap: 0.75, at: rift.at }, { type: 'green', count: 3, gap: 1.3 },
      { type: 'bulwark', count: 4, gap: 1.2 }]
  ])

  const veteranWaves = freeze([
    [{ type: 'red', count: 4, gap: 0.7 }, { type: 'blue', count: 1, gap: 2.0 }, { type: 'red', count: 4, gap: 0.7 }, { type: 'blue', count: 1, gap: 2.0 },
      { type: 'red', count: 4, gap: 0.7 }, { type: 'blue', count: 1, gap: 1.0 }],
    [{ type: 'yellow', count: 5, gap: 0.5 }, { type: 'blue', count: 1, gap: 1.8 }, { type: 'red', count: 6, gap: 0.45 }, { type: 'yellow', count: 5, gap: 0.5 },
      { type: 'blue', count: 1, gap: 1.8 }, { type: 'red', count: 6, gap: 0.45 }, { type: 'blue', count: 1, gap: 1.0 }],
    [{ type: 'red', count: 6, gap: 0.75 }, { type: 'bulwark', count: 3, gap: 1.65 }, { type: 'mender', count: 1, gap: 1.4 }, { type: 'green', count: 3, gap: 1.4 },
      { type: 'blue', count: 3, gap: 1.1 }],
    [{ type: 'carrier', count: 4, gap: 1.7 }, { type: 'mender', count: 2, gap: 1.4 }, { type: 'yellow', count: 6, gap: 0.8 }, { type: 'carrier', count: 2, gap: 1.6 },
      { type: 'blue', count: 4, gap: 1.0 }],
    [{ type: 'green', count: 2, gap: 1.2 }, { type: 'blue', count: 4, gap: 0.9 }, { type: 'red', count: 6, gap: 0.55 }, { type: 'boss', count: 1, gap: 1.2 },
      { type: 'mender', count: 2, gap: 1.1 }, { type: 'green', count: 2, gap: 1.2 }, { type: 'yellow', count: 9, gap: 0.75 }],
    [{ type: 'bulwark', count: 5, gap: 1.25 }, { type: 'blue', count: 5, gap: 0.7, at: rift.at }, { type: 'blink', count: 7, gap: 1.05 }, { type: 'mender', count: 2, gap: 1.2 },
      { type: 'blue', count: 4, gap: 0.7, at: rift.at }, { type: 'reaver', count: 1, gap: 1.0, at: rift.at }, { type: 'blink', count: 4, gap: 1.0 }, { type: 'mender', count: 1, gap: 1.0 }],
    [{ type: 'green', count: 4, gap: 1.2 }, { type: 'yellow', count: 7, gap: 0.55 }, { type: 'yellow', count: 5, gap: 0.55, at: rift.at }, { type: 'carrier', count: 2, gap: 1.5 },
      { type: 'reaver', count: 1, gap: 0.5 }, { type: 'blink', count: 2, gap: 0.5 }, { type: 'carrier', count: 3, gap: 1.5 }, { type: 'yellow', count: 5, gap: 0.55, at: rift.at },
      { type: 'bulwark', count: 3, gap: 1.3 }, { type: 'blue', count: 3, gap: 1.0 }],
    [{ type: 'bulwark', count: 6, gap: 1.2 }, { type: 'mender', count: 3, gap: 1.15 }, { type: 'reaver', count: 3, gap: 1.35 }, { type: 'green', count: 3, gap: 1.1, at: rift.at },
      { type: 'reaver', count: 3, gap: 1.35, at: rift.at }, { type: 'bulwark', count: 3, gap: 1.2 }, { type: 'mender', count: 1, gap: 1.1, at: rift.at }, { type: 'green', count: 2, gap: 1.1, at: rift.at },
      { type: 'yellow', count: 6, gap: 0.35, at: rift.at }],
    [{ type: 'blink', count: 8, gap: 0.9 }, { type: 'reaver', count: 4, gap: 1.2 }, { type: 'reaver', count: 3, gap: 1.2, at: rift.at }, { type: 'carrier', count: 2, gap: 1.3 },
      { type: 'carrier', count: 3, gap: 1.3, at: rift.at }, { type: 'mender', count: 2, gap: 1.1 }, { type: 'blink', count: 4, gap: 0.9 }, { type: 'reaver', count: 2, gap: 1.2, at: rift.at }],
    [{ type: 'bulwark', count: 5, gap: 0.95 }, { type: 'titan', count: 1, gap: 1.25 }, { type: 'mender', count: 3, gap: 1.1 }, { type: 'blink', count: 4, gap: 0.85 },
      { type: 'blink', count: 4, gap: 0.85, at: rift.at }, { type: 'reaver', count: 2, gap: 1.1, at: rift.at }, { type: 'green', count: 3, gap: 1.2 }, { type: 'bulwark', count: 3, gap: 1.1 },
      { type: 'reaver', count: 1, gap: 1.1, at: rift.at }, { type: 'yellow', count: 6, gap: 0.35, at: rift.at }]
  ])

  const modeConfig = freeze({
    standard: {
      gold: 120,
      waveBonus: 16,
      evolveCost: 135,
      hull: 1,
      reinforcements: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1.12, 7: 1.2, 8: 1.3, 9: 1.38, 10: 1.45 },
      hold: 3,
      waves: standardWaves,
      enemyDelta: {}
    },
    veteran: {
      gold: 105,
      waveBonus: 10,
      evolveCost: 110,
      hull: 1.18,
      reinforcements: { 1: 1, 2: 1, 3: 1, 4: 1.04, 5: 1.14, 6: 1.26, 7: 1.36, 8: 1.5, 9: 1.6, 10: 1.66 },
      hold: 4,
      barrierPins: true,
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
    const merged = tower.platoon ? platoon.damage : 1
    const shot = {
      unit: tower.unit,
      name: spec.name,
      text: spec.text,
      cost: spec.cost,
      type: spec.type,
      level: spec.level,
      next: merged > 1 ? [] : spec.next.slice(),
      damage: Math.round(spec.damage * merged),
      range: spec.range,
      interval: spec.interval,
      upgrade: null,
      sell: Math.floor(totalCostOf[tower.unit] * (tower.platoon ? 2 : 1) * 0.75)
    }
    for (const key of shotFields) {
      if (spec[key] !== undefined) shot[key] = spec[key]
    }
    if (shot.burn) shot.burn = Math.round(shot.burn * merged)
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
      tech: cloneValue({
        ...baseRules.tech,
        shatter: { ...baseRules.tech.shatter, extraDamage: 0.8 },
        pierce: { ...baseRules.tech.pierce, extraDamage: 0.2 },
        drive: { ...baseRules.tech.drive, duration: 8, kills: 3 },
        repair: { ...baseRules.tech.repair, shields: 0, restore: 0.5 }
      }),
      pin: { type: 'green', from: 5, range: 170, aim: 1.5, rest: 3.5, guard: 70, hold: cfg.hold, barriers: !!cfg.barrierPins },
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

  return freeze({ units, stats, modes, waves, salvage, skills, medals, contracts, platoon, nuke, rift, flyover, rules })
})()

if (typeof module !== 'undefined') module.exports = Forces
