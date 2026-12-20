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

  // Each upgrade costs the same as the tower. Damage lists levels 1, 2 and 3.
  // Range is in pixels. Interval is the wait in seconds between shots.
  towers: {
    dart:   { name: 'Pulse',   cost: 60,  range: 150, damage: [2, 4, 6],  interval: 0.3 },
    cannon: { name: 'Cannon', cost: 90,  range: 165, damage: [6, 12, 20], interval: 1.2, splash: 95 },
    frost:  { name: 'Cryo',  cost: 75,  range: 145, damage: [3, 6, 9],  interval: 0.6, slow: 0.45, duration: 1.5 },
    storm:  { name: 'Tesla',  cost: 115, range: 160, damage: [3, 6, 10], interval: 0.6, chain: 4, reach: 120 }
  },

  // Downed ships earn credits (gold). Leaks cost shields (lives). Speed is pixels per second.
  enemies: {
    red:    { hp: 6,   speed: 90,  gold: 3, lives: 1 },
    blue:   { hp: 18,  speed: 80,  gold: 5, lives: 2 },
    yellow: { hp: 9,   speed: 175, gold: 4, lives: 1 },
    green:  { hp: 84,  speed: 66,  gold: 8, lives: 3 },
    carrier:{ hp: 36,  speed: 74,  gold: 4, lives: 4, hatch: 3 },
    drone:  { hp: 9,   speed: 180, gold: 1, lives: 1 },
    // At half health the Mothership raises a barrier. A direct strike breaks it.
    boss:   { hp: 920, speed: 64,  gold: 100, lives: 20, barrier: 145 }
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
    [{ type: 'green', count: 10, gap: 0.8 }, { type: 'boss', count: 1, gap: 1 }, { type: 'yellow', count: 24, gap: 0.35 }]
  ],

  // Each sector can replace selected waves. Ships alternate between paths.
  // Hull multiplies enemy health after the opening wave.
  sectors: {
    vega: {
      name: 'Vega Rift', rank: 'Cadet', hull: 1,
      brief: 'Defend the crystal pass from the Mothership.',
      goal: { type: 'swarms', count: 3 },
      paths: [
        [[-24,135],[180,135],[180,423],[402,423],[402,123],[672,123],[672,378],[849,378]]
      ],
      pads: [[90,246],[280,114],[278,294],[105,453],[400,516],[495,228],[582,390],[768,150],[771,282],[690,480]]
    },
    bloom: {
      name: 'Spore Hollow', rank: 'Veteran', hull: 1.32,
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
        12: [{ type: 'carrier', count: 14, gap: 0.6 }, { type: 'boss', count: 1, gap: 1 }, { type: 'green', count: 18, gap: 0.71 }]
      }
    },
    ember: {
      name: 'Ember Divide', rank: 'Ace', hull: 1.05,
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
        12: [{ type: 'green', count: 12, gap: 0.84 }, { type: 'boss', count: 1, gap: 1 }, { type: 'yellow', count: 28, gap: 0.36 }]
      }
    }
  }
}

if (typeof module !== 'undefined') module.exports = RULES
