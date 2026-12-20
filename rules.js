const RULES = {
  gold: 150,
  lives: 20,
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

  path: [[-24,135],[180,135],[180,423],[402,423],[402,123],[672,123],[672,378],[849,378]],
  pads: [[90,246],[280,114],[278,294],[105,453],[400,516],[495,228],[582,390],[768,150],[771,282],[690,480]]
}

if (typeof module !== 'undefined') module.exports = RULES
