const RULES = {
  gold: 150,
  lives: 20,
  firstSector: 'vega',
  waveBonus: 12,
  // Swarm packs ships closer. Hit the target in one attack and lose no shields for the bonus.
  swarm: { gapScale: 0.5, minimumGap: 0.24, target: 5, bonus: 20 },
  // After victory, replay the last four waves with tougher ships each round.
  endless: { repeat: 4, extraHealth: 0.3 },
  safeEntryPixels: 66,
  // Tower kills charge one orbital strike. The blast never charges itself.
  strike: { charge: 12, damage: 48, radius: 125 },

  // Pick one free technology from each row. Mix any three IDs for a new draft.
  drafts: [
    { wave: 3, choices: ['split', 'winter', 'battery'] },
    { wave: 6, choices: ['shatter', 'repair', 'nova'] },
    { wave: 9, choices: ['drive', 'scope', 'pierce'] }
  ],
  tech: {
    split:   { name: 'Forked lightning', pulseTargets: 2, extraJumps: 2 },
    winter:  { name: 'Frost shells', chill: 0.25, duration: 1, radius: 85 },
    battery: { name: 'Power cells', charge: 8 },
    shatter: { name: 'Shatter', extraDamage: 0.25 },
    repair:  { name: 'Repair bots', shields: 2 },
    nova:    { name: 'Supernova', extraRadius: 40, extraDamage: 40 },
    drive:   { name: 'Overdrive', duration: 4, speed: 2 },
    scope:   { name: 'Long sight', extraRange: 24 },
    pierce:  { name: 'Armor breaker', extraDamage: 0.35 }
  },

  // The first two upgrades cost the same as the tower. Damage lists levels 1, 2 and 3.
  // Range is in pixels. Interval is the wait in seconds between shots.
  towers: {
    dart:   { name: 'Pulse',   cost: 60,  range: 150, damage: [2, 4, 6],  interval: 0.3 },
    cannon: { name: 'Cannon', cost: 90,  range: 165, damage: [6, 12, 20], interval: 1.2, splash: 95 },
    frost:  { name: 'Cryo',  cost: 75,  range: 145, damage: [3, 6, 9],  interval: 0.6, slow: 0.45, duration: 1.5 },
    storm:  { name: 'Tesla',  cost: 115, range: 160, damage: [3, 6, 10], interval: 0.6, chain: 4, reach: 120 }
  },

  // Evolve a level 3 tower after the first boss. Its two damage values are levels 4 and 5.
  upgrades: {
    evolveAfter: 12, evolveCost: 240, evolvedStrike: 2.5,
    masterAfter: 20, masterCost: 420, masterStrike: 6
  },
  evolutions: {
    dart: {
      volley: { name: 'Volley', damage: [9, 15], interval: 0.22, targets: 3 },
      rail:   { name: 'Railgun', damage: [44, 84], interval: 0.65, extraRange: 42, pierces: true }
    },
    cannon: {
      quake:  { name: 'Quake', damage: [38, 70], splash: 148 },
      siege:  { name: 'Siege', damage: [78, 146], splash: 72, pierces: true }
    },
    frost: {
      glacier:{ name: 'Glacier', damage: [21, 38], slow: 0.6, duration: 2, chillRadius: 112 },
      prism:  { name: 'Prism', damage: [30, 57], splash: 82, brittle: 0.3 }
    },
    storm: {
      arc:    { name: 'Arc storm', damage: [21, 38], chain: 8, reach: 152 },
      surge:  { name: 'Surge', damage: [36, 66], chain: 3, interval: 0.45 }
    }
  },

  // Downed ships earn credits (gold). Leaks cost shields (lives). Speed is pixels per second.
  enemies: {
    red:    { hp: 6,   speed: 90,  gold: 3, lives: 1 },
    blue:   { hp: 18,  speed: 80,  gold: 5, lives: 2 },
    yellow: { hp: 9,   speed: 175, gold: 4, lives: 1 },
    green:  { hp: 84,  speed: 66,  gold: 8, lives: 3 },
    carrier:{ hp: 36,  speed: 74,  gold: 4, lives: 4, hatch: 3 },
    drone:  { hp: 9,   speed: 180, gold: 1, lives: 1 },
    bulwark:{ hp: 164, speed: 63,  gold: 10, lives: 4, armor: 7 },
    mender: { hp: 110, speed: 82,  gold: 8, lives: 3, heal: 32, radius: 125, interval: 1.8 },
    blink:  { hp: 86,  speed: 121, gold: 6, lives: 2, jump: 240 },
    reaver: { hp: 285, speed: 77,  gold: 12, lives: 5, rush: 1.85 },
    // At half health the Mothership raises a barrier. A direct strike breaks it.
    boss:   { hp: 920, speed: 64,  gold: 100, lives: 20, barrier: 145 },
    regent: { hp: 2050, speed: 62, gold: 180, lives: 20, barrier: 440, escort: 'blink', count: 5 },
    titan:  { hp: 4150, speed: 60, gold: 260, lives: 20, barrier: 720, escort: 'reaver', count: 3, barriers: 2 }
  },

  // Each row is a wave. Gap is the wait in seconds after each ship.
  waves: [
    [{ type: 'red', count: 12, gap: 0.62 }],
    [{ type: 'red', count: 10, gap: 0.8 }, { type: 'blue', count: 5, gap: 1.4 }],
    [{ type: 'blue', count: 7, gap: 1.1 }, { type: 'yellow', count: 12, gap: 0.65 }],
    [{ type: 'red', count: 18, gap: 0.4 }, { type: 'green', count: 4, gap: 2.5 }],
    [{ type: 'blue', count: 12, gap: 0.85 }, { type: 'yellow', count: 18, gap: 0.4 }],
    [{ type: 'green', count: 6, gap: 1.5 }, { type: 'red', count: 24, gap: 0.32 }],
    [{ type: 'blue', count: 16, gap: 0.6 }, { type: 'green', count: 6, gap: 1.4 }, { type: 'yellow', count: 8, gap: 0.3 }],
    [{ type: 'yellow', count: 16, gap: 0.36 }, { type: 'blue', count: 20, gap: 0.45 }, { type: 'yellow', count: 16, gap: 0.32 }],
    [{ type: 'green', count: 14, gap: 0.8 }, { type: 'yellow', count: 20, gap: 0.35 }],
    [{ type: 'blue', count: 24, gap: 0.4 }, { type: 'green', count: 16, gap: 0.65 }, { type: 'yellow', count: 10, gap: 0.28 }],
    [{ type: 'green', count: 24, gap: 0.42 }, { type: 'blue', count: 20, gap: 0.35 }, { type: 'yellow', count: 20, gap: 0.24 }],
    [{ type: 'green', count: 10, gap: 0.8 }, { type: 'boss', count: 1, gap: 1 }, { type: 'yellow', count: 24, gap: 0.35 }],

    // The Mothership unlocks two paths for each tower.
    [{ type: 'green', count: 14, gap: 0.55 }, { type: 'bulwark', count: 10, gap: 1.1 }, { type: 'yellow', count: 16, gap: 0.28 }],
    [{ type: 'bulwark', count: 4, gap: 1 }, { type: 'mender', count: 2, gap: 1.25 }, { type: 'green', count: 12, gap: 0.65 }, { type: 'mender', count: 2, gap: 1.3 }, { type: 'bulwark', count: 6, gap: 0.85 }],
    [{ type: 'yellow', count: 20, gap: 0.28 }, { type: 'green', count: 24, gap: 0.45 }, { type: 'bulwark', count: 14, gap: 0.62 }],
    [{ type: 'bulwark', count: 14, gap: 0.58 }, { type: 'mender', count: 8, gap: 0.64 }, { type: 'bulwark', count: 12, gap: 0.64 }],
    [{ type: 'blink', count: 16, gap: 0.71 }, { type: 'green', count: 16, gap: 0.43 }, { type: 'blink', count: 12, gap: 0.48 }],
    [{ type: 'green', count: 15, gap: 0.38 }, { type: 'bulwark', count: 18, gap: 0.56 }, { type: 'mender', count: 12, gap: 0.61 }, { type: 'blink', count: 8, gap: 0.38 }],
    [{ type: 'bulwark', count: 24, gap: 0.64 }, { type: 'blink', count: 22, gap: 0.41 }, { type: 'mender', count: 8, gap: 0.61 }],
    [{ type: 'bulwark', count: 12, gap: 0.72 }, { type: 'regent', count: 1, gap: 1 }, { type: 'mender', count: 7, gap: 0.85 }, { type: 'blink', count: 18, gap: 0.5 }],

    // The Regent unlocks the fifth level.
    [{ type: 'green', count: 20, gap: 0.39 }, { type: 'reaver', count: 12, gap: 1.1 }, { type: 'blink', count: 16, gap: 0.45 }],
    [{ type: 'reaver', count: 16, gap: 0.73 }, { type: 'bulwark', count: 14, gap: 0.5 }, { type: 'mender', count: 10, gap: 0.55 }],
    [{ type: 'blink', count: 24, gap: 0.36 }, { type: 'reaver', count: 16, gap: 0.63 }, { type: 'blink', count: 24, gap: 0.35 }],
    [{ type: 'bulwark', count: 18, gap: 0.43 }, { type: 'mender', count: 12, gap: 0.56 }, { type: 'reaver', count: 19, gap: 0.61 }],
    [{ type: 'reaver', count: 14, gap: 0.68 }, { type: 'blink', count: 22, gap: 0.35 }, { type: 'bulwark', count: 22, gap: 0.45 }, { type: 'mender', count: 8, gap: 0.47 }],
    [{ type: 'reaver', count: 18, gap: 0.56 }, { type: 'mender', count: 12, gap: 0.46 }, { type: 'reaver', count: 14, gap: 0.68 }],
    [{ type: 'bulwark', count: 23, gap: 0.45 }, { type: 'blink', count: 16, gap: 0.39 }, { type: 'reaver', count: 20, gap: 0.61 }],
    [{ type: 'blink', count: 20, gap: 0.35 }, { type: 'reaver', count: 19, gap: 0.57 }, { type: 'mender', count: 14, gap: 0.43 }, { type: 'bulwark', count: 16, gap: 0.43 }],
    [{ type: 'reaver', count: 20, gap: 0.51 }, { type: 'bulwark', count: 18, gap: 0.41 }, { type: 'mender', count: 14, gap: 0.42 }, { type: 'reaver', count: 14, gap: 0.51 }],
    [{ type: 'reaver', count: 12, gap: 0.71 }, { type: 'titan', count: 1, gap: 1.2 }, { type: 'bulwark', count: 12, gap: 0.58 }, { type: 'blink', count: 20, gap: 0.36 }]
  ],

  // Each sector can replace selected waves. Ships alternate between paths.
  // Hull multiplies health after wave 1. Reinforcements give each wave after 12 an extra multiplier.
  sectors: {
    vega: {
      name: 'Vega Rift', rank: 'Cadet', hull: 1,
      reinforcements: {
        13:1, 14:1.04, 15:1.42, 16:1.85, 17:2.3, 18:2.5, 19:2.65, 20:2.4,
        21:3, 22:3.5, 23:4.85, 24:4.8, 25:5.35, 26:5.9, 27:6.55, 28:6.9, 29:7.6, 30:3.45
      },
      brief: 'Defend the crystal pass from the Mothership.',
      goal: { type: 'swarms', count: 3 },
      paths: [
        [[-24,135],[180,135],[180,423],[402,423],[402,123],[672,123],[672,378],[849,378]]
      ],
      pads: [[90,246],[280,114],[278,294],[105,453],[400,516],[495,228],[582,390],[768,150],[771,282],[690,480]]
    },
    bloom: {
      name: 'Spore Hollow', rank: 'Veteran', hull: 1.32,
      reinforcements: {
        13:1.28, 14:1.5, 15:2.3, 16:2.55, 17:3.15, 18:3.25, 19:3.75, 20:3.55,
        21:3.9, 22:4.1, 23:5.35, 24:5.3, 25:6.5, 26:6.8, 27:7.45, 28:7.6, 29:7.9, 30:5.5
      },
      brief: 'Carriers hatch into fast drones when destroyed.',
      goal: { type: 'shot', count: 8 },
      paths: [
        [[-24,132],[284,132],[348,192],[609,192],[659,242],[659,289],[610,338],[336,338],[262,264],[159,264],[103,320],[103,405],[174,476],[613,476],[712,377],[849,377]]
      ],
      pads: [[89,208],[242,198],[392,106],[558,265],[755,245],[194,361],[329,405],[420,265],[544,407],[729,484]],
      waves: {
        2: [{ type: 'red', count: 8, gap: 0.7 }, { type: 'carrier', count: 2, gap: 2.5 }, { type: 'blue', count: 4, gap: 0.8 }],
        3: [{ type: 'blue', count: 8, gap: 0.68 }, { type: 'yellow', count: 14, gap: 0.53 }],
        4: [{ type: 'carrier', count: 7, gap: 1.35 }, { type: 'green', count: 4, gap: 1.9 }],
        5: [{ type: 'yellow', count: 15, gap: 0.34 }, { type: 'blue', count: 16, gap: 0.66 }, { type: 'carrier', count: 4, gap: 1 }],
        6: [{ type: 'green', count: 9, gap: 1.5 }, { type: 'carrier', count: 8, gap: 0.85 }],
        7: [{ type: 'carrier', count: 10, gap: 0.69 }, { type: 'yellow', count: 28, gap: 0.27 }],
        8: [{ type: 'blue', count: 28, gap: 0.35 }, { type: 'carrier', count: 12, gap: 0.71 }, { type: 'green', count: 9, gap: 1.3 }],
        9: [{ type: 'green', count: 17, gap: 0.58 }, { type: 'carrier', count: 16, gap: 0.56 }],
        10: [{ type: 'blue', count: 32, gap: 0.38 }, { type: 'carrier', count: 15, gap: 0.49 }, { type: 'yellow', count: 22, gap: 0.28 }],
        11: [{ type: 'carrier', count: 23, gap: 0.38 }, { type: 'green', count: 22, gap: 0.42 }, { type: 'yellow', count: 18, gap: 0.27 }],
        12: [{ type: 'carrier', count: 14, gap: 0.6 }, { type: 'boss', count: 1, gap: 1 }, { type: 'green', count: 18, gap: 0.71 }],
        13: [{ type: 'carrier', count: 18, gap: 0.4 }, { type: 'bulwark', count: 12, gap: 1 }, { type: 'green', count: 12, gap: 0.6 }],
        15: [{ type: 'bulwark', count: 14, gap: 0.68 }, { type: 'carrier', count: 24, gap: 0.35 }, { type: 'green', count: 20, gap: 0.57 }],
        17: [{ type: 'blink', count: 22, gap: 0.53 }, { type: 'carrier', count: 22, gap: 0.41 }, { type: 'blink', count: 12, gap: 0.5 }],
        19: [{ type: 'carrier', count: 20, gap: 0.36 }, { type: 'bulwark', count: 22, gap: 0.59 }, { type: 'mender', count: 12, gap: 0.54 }],
        20: [{ type: 'carrier', count: 20, gap: 0.41 }, { type: 'regent', count: 1, gap: 1 }, { type: 'mender', count: 10, gap: 0.65 }, { type: 'bulwark', count: 15, gap: 0.65 }],
        22: [{ type: 'reaver', count: 15, gap: 0.76 }, { type: 'carrier', count: 24, gap: 0.38 }, { type: 'mender', count: 12, gap: 0.48 }],
        24: [{ type: 'carrier', count: 20, gap: 0.36 }, { type: 'bulwark', count: 16, gap: 0.49 }, { type: 'mender', count: 12, gap: 0.48 }, { type: 'reaver', count: 18, gap: 0.58 }],
        26: [{ type: 'reaver', count: 17, gap: 0.62 }, { type: 'carrier', count: 21, gap: 0.38 }, { type: 'reaver', count: 14, gap: 0.69 }],
        28: [{ type: 'blink', count: 22, gap: 0.37 }, { type: 'reaver', count: 20, gap: 0.55 }, { type: 'carrier', count: 20, gap: 0.36 }, { type: 'bulwark', count: 15, gap: 0.48 }],
        30: [{ type: 'carrier', count: 20, gap: 0.41 }, { type: 'titan', count: 1, gap: 1 }, { type: 'bulwark', count: 14, gap: 0.47 }, { type: 'reaver', count: 14, gap: 0.68 }]
      }
    },
    ember: {
      name: 'Ember Divide', rank: 'Ace', hull: 1.05,
      reinforcements: {
        13:1, 14:1.04, 15:1.28, 16:1.53, 17:1.9, 18:1.8, 19:2.15, 20:2,
        21:2.28, 22:2.5, 23:3.3, 24:3.35, 25:3.8, 26:4, 27:4.1, 28:4.5, 29:4.8, 30:2.7
      },
      brief: 'Two portals. One base. Guard both lanes.',
      goal: { type: 'strikes', count: 6 },
      paths: [
        [[-24,209],[139,209],[139,94],[357,94],[357,206],[575,206],[575,98],[722,98],[722,288],[849,288]],
        [[-24,367],[139,367],[139,482],[357,482],[357,370],[575,370],[575,478],[722,478],[722,288],[849,288]]
      ],
      pads: [[85,288],[235,185],[235,391],[451,107],[451,469],[468,288],[649,206],[649,370],[814,183],[814,393]],
      waves: {
        1: [{ type: 'red', count: 14, gap: 0.64 }],
        2: [{ type: 'red', count: 12, gap: 0.65 }, { type: 'blue', count: 6, gap: 1.15 }],
        3: [{ type: 'yellow', count: 10, gap: 0.72 }, { type: 'blue', count: 8, gap: 1.1 }, { type: 'red', count: 10, gap: 0.5 }],
        4: [{ type: 'red', count: 20, gap: 0.37 }, { type: 'green', count: 4, gap: 2.1 }],
        6: [{ type: 'green', count: 6, gap: 1.6 }, { type: 'blue', count: 20, gap: 0.5 }],
        8: [{ type: 'yellow', count: 20, gap: 0.38 }, { type: 'blue', count: 24, gap: 0.46 }, { type: 'yellow', count: 18, gap: 0.36 }],
        10: [{ type: 'green', count: 16, gap: 0.8 }, { type: 'red', count: 30, gap: 0.28 }, { type: 'blue', count: 18, gap: 0.36 }],
        11: [{ type: 'blue', count: 24, gap: 0.4 }, { type: 'green', count: 20, gap: 0.49 }, { type: 'yellow', count: 24, gap: 0.26 }],
        12: [{ type: 'green', count: 12, gap: 0.84 }, { type: 'boss', count: 1, gap: 1 }, { type: 'yellow', count: 28, gap: 0.36 }],
        13: [{ type: 'bulwark', count: 8, gap: 1.28 }, { type: 'yellow', count: 22, gap: 0.36 }, { type: 'green', count: 12, gap: 0.56 }],
        14: [{ type: 'green', count: 12, gap: 0.58 }, { type: 'mender', count: 6, gap: 0.96 }, { type: 'bulwark', count: 12, gap: 0.87 }],
        16: [{ type: 'bulwark', count: 12, gap: 0.72 }, { type: 'mender', count: 8, gap: 0.75 }, { type: 'green', count: 24, gap: 0.46 }],
        17: [{ type: 'blink', count: 14, gap: 0.72 }, { type: 'bulwark', count: 10, gap: 0.8 }, { type: 'blink', count: 12, gap: 0.56 }],
        19: [{ type: 'blink', count: 14, gap: 0.48 }, { type: 'mender', count: 10, gap: 0.58 }, { type: 'bulwark', count: 18, gap: 0.68 }],
        20: [{ type: 'green', count: 13, gap: 0.61 }, { type: 'regent', count: 1, gap: 1 }, { type: 'mender', count: 6, gap: 0.76 }, { type: 'blink', count: 16, gap: 0.54 }],
        21: [{ type: 'reaver', count: 10, gap: 1.03 }, { type: 'green', count: 14, gap: 0.55 }, { type: 'blink', count: 16, gap: 0.52 }],
        23: [{ type: 'blink', count: 20, gap: 0.42 }, { type: 'reaver', count: 14, gap: 0.68 }, { type: 'blink', count: 18, gap: 0.41 }],
        25: [{ type: 'bulwark', count: 20, gap: 0.55 }, { type: 'blink', count: 20, gap: 0.44 }, { type: 'reaver', count: 16, gap: 0.69 }],
        27: [{ type: 'reaver', count: 16, gap: 0.72 }, { type: 'blink', count: 18, gap: 0.42 }, { type: 'bulwark', count: 18, gap: 0.53 }],
        29: [{ type: 'bulwark', count: 20, gap: 0.52 }, { type: 'reaver', count: 18, gap: 0.73 }, { type: 'mender', count: 10, gap: 0.5 }, { type: 'blink', count: 12, gap: 0.44 }],
        30: [{ type: 'bulwark', count: 12, gap: 0.75 }, { type: 'titan', count: 1, gap: 1.2 }, { type: 'blink', count: 14, gap: 0.5 }, { type: 'reaver', count: 10, gap: 0.78 }]
      }
    }
  }
}

if (typeof module !== 'undefined') module.exports = RULES
