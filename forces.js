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
      cost: 50, type: 'dart', level: 1,
      next: ['gunner', 'demolition', 'marksman', 'chemical', 'science'],
      damage: 3, range: 145, interval: 0.5
    },

    gunner: {
      name: 'Gunner',
      text: 'Rapid fire struggles against armor.',
      cost: 70, type: 'dart', level: 2,
      next: ['nest', 'minigun'],
      damage: 7, range: 155, interval: 0.4
    },
    demolition: {
      name: 'Demolition',
      text: 'Clears tight packs. Reloads slowly.',
      cost: 85, type: 'cannon', level: 2,
      next: ['mortar', 'rocket'],
      damage: 11, range: 160, interval: 1.2, splash: 88
    },
    marksman: {
      name: 'Marksman',
      text: 'Picks off armored ships across the bend.',
      cost: 85, type: 'dart', level: 2,
      next: ['sniper', 'railgun'],
      damage: 14, range: 230, interval: 1.15, pierces: true
    },
    chemical: {
      name: 'Chemical',
      text: 'Sets nearby ships on fire for 2.5s. The fire eats through armor.',
      cost: 75, type: 'cannon', level: 2,
      next: ['flame', 'acid'],
      damage: 5, range: 140, interval: 0.85, splash: 62, burn: 3, ticks: 5, pierces: true
    },
    science: {
      name: 'Science',
      text: 'Slows two ships with one shot.',
      cost: 80, type: 'frost', level: 2,
      next: ['cryo', 'tesla'],
      damage: 6, range: 155, interval: 0.7, chain: 2, reach: 100, slow: 0.35, duration: 1.5
    },

    nest: {
      name: 'MG Nest',
      text: 'Fires at three ships at once.',
      cost: 165, type: 'dart', level: 3, next: [],
      damage: 11, range: 180, interval: 0.35, targets: 3
    },
    minigun: {
      name: 'Minigun',
      text: 'Pours fire into a single hull or barrier.',
      cost: 170, type: 'dart', level: 3, next: [],
      damage: 8, range: 150, interval: 0.16
    },
    mortar: {
      name: 'Mortar',
      text: 'Hits a wide area from a distance.',
      cost: 175, type: 'cannon', level: 3, next: [],
      damage: 29, range: 250, interval: 1.55, splash: 130
    },
    rocket: {
      name: 'Rocket',
      text: 'Pierces armor and hits nearby escorts.',
      cost: 180, type: 'cannon', level: 3, next: [],
      damage: 33, range: 195, interval: 1.2, splash: 60, pierces: true
    },
    sniper: {
      name: 'Sniper',
      text: 'Longest reach. Picks off distant targets.',
      cost: 170, type: 'dart', level: 3, next: [],
      damage: 35, range: 315, interval: 1.05, pierces: true
    },
    railgun: {
      name: 'Rail Team',
      text: 'Heavy hits for bosses and armored ships.',
      cost: 185, type: 'dart', level: 3, next: [],
      damage: 70, range: 235, interval: 1.5, pierces: true
    },
    flame: {
      name: 'Flamethrower',
      text: 'Burns whole packs at close range, armor and all.',
      cost: 165, type: 'cannon', level: 3, next: [],
      damage: 12, range: 150, interval: 0.6, splash: 86, burn: 5, ticks: 5, pierces: true
    },
    acid: {
      name: 'Acid',
      text: 'Melts armor and makes other shots hit 35% harder.',
      cost: 170, type: 'dart', level: 3, next: [],
      damage: 14, range: 180, interval: 0.85, pierces: true, burn: 6, ticks: 6, slow: 0.18, duration: 3, brittle: 0.35
    },
    cryo: {
      name: 'Frost Team',
      text: 'Slows a whole pack by 58%.',
      cost: 160, type: 'frost', level: 3, next: [],
      damage: 13, range: 175, interval: 0.8, slow: 0.58, duration: 2.4, chillRadius: 118
    },
    tesla: {
      name: 'Shock Team',
      text: 'Arcs between scattered ships.',
      cost: 180, type: 'storm', level: 3, next: [],
      damage: 17, range: 175, interval: 0.65, chain: 5, reach: 145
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

  // Advanced weapons open once this wave is cleared.
  const advanced = 5

  // Advanced weapons past level 3. Cost is a share of the weapon's own price, damage multiplies its level 3 hits.
  const elite = freeze({
    4: { cost: 1.4, damage: 1.8 },
    5: { cost: 2.4, damage: 3.5 }
  })

  // What each level past 3 adds besides damage.
  const growth = freeze({
    nest: { range: 10 },
    minigun: { range: 10 },
    mortar: { splash: 12 },
    rocket: { splash: 12 },
    sniper: { range: 20 },
    railgun: { range: 12 },
    flame: { range: 10, splash: 8 },
    acid: { range: 10, brittle: 0.05 },
    cryo: { chillRadius: 14, duration: 0.3 },
    tesla: { chain: 1 }
  })

  function price(id, level) {
    return level > 3 ? Math.round(units[id].cost * elite[level].cost / 5) * 5 : units[id].cost
  }

  const salvageBonus = freeze({
    splitTargets: 1,
    splitChains: 2,
    winterSlow: 0.3,
    winterDuration: 1.4,
    winterFrostRadius: 90,
    winterExtraRadius: 28,
    winterExtraDuration: 0.6,
    scopeRange: 24,
    plasmaBurn: 0.12,
    plasmaTicks: 4,
    plasmaHeat: 1.6
  })

  // How much more the ring speeds up fire while it holds a tower and a squad together.
  const combined = 0.75

  // One pool for the drafts, the flyovers and the contracts. Each works on towers and squads alike.
  const salvage = freeze({
    split: {
      name: 'Forked Fire',
      text: 'Pulse towers and Rifle, Gunner, Marksman and Acid squads fire at 1 extra ship. Tesla towers, Shock Teams and Science jump to 2 more.'
    },
    winter: {
      name: 'Frost Shells',
      text: 'Cannon, Explosive and Chemical blasts slow packs. Cryo towers, Frost Teams and Science chill wider and longer.'
    },
    battery: {
      name: 'Power Cells',
      text: 'Your strike and your barrage need a third fewer kills.'
    },
    shatter: {
      name: 'Shatter',
      text: 'Slowed ships take 40% more damage, and slowed Blinks can’t jump.'
    },
    repair: {
      name: 'Repair Bots',
      text: 'Restores 30% of the shields you have lost now, and 1 more after each wave.'
    },
    nova: {
      name: 'Supernova',
      text: 'Your strike and your barrage hit harder and reach 40 farther.'
    },
    drive: {
      name: 'Overdrive',
      text: 'Each strike or barrage makes every tower and squad fire twice as fast for 5s.'
    },
    scope: {
      name: 'Long Sight',
      text: 'Adds 24 range to every tower and squad, so each one covers more of the road.'
    },
    pierce: {
      name: 'Armor Breaker',
      text: 'Everything ignores armor and hits Bulwarks, Reavers, Gunships and bosses 30% harder.'
    },
    plasma: {
      name: 'Plasma Cores',
      text: 'Cannon and Explosive blasts set ships on fire. Chemical, Flamethrower and Acid fires burn 60% hotter.'
    },
    anchor: {
      name: 'Rift Anchor',
      text: 'Ships that arrive through the rift crawl at half speed for 5s.'
    },
    ward: {
      name: 'Static Ward',
      text: 'A pinned tower or squad recovers in 1s, and bosses can’t pin at all.'
    },
    alloy: {
      name: 'Alien Alloys',
      text: 'Evolutions and levels 4 and 5 cost a fifth less.'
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
    marksman: { tier: 0, name: 'Marksman', text: 'Rifle hits four times as hard, fires twice as fast and pierces armor.', damage: 4, interval: 0.5 },
    signals: { tier: 0, name: 'Signals', text: 'Widen your ring and make everything inside it fire faster.', ring: 25, rally: 0.2 },
    point: { tier: 1, name: 'Rally point', text: 'Give towers and squads in your ring a bigger firing speed bonus.', rally: 0.5 },
    order: { tier: 1, name: 'Battalion order', text: 'Everything outside your ring fires 35% faster, and all kills earn merit.', order: 1.35 },
    thunder: { tier: 2, name: 'Heavy guns', text: 'Barrages hit 50% harder and reach 30 farther.', damage: 1.5, radius: 30 },
    tempo: { tier: 2, name: 'Quick reload', text: 'Barrages need a third fewer kills.', charge: 0.65 },
    medic: { tier: 3, name: 'Field medic', text: 'Every cleared wave restores 1 shield.', shields: 1 },
    quartermaster: { tier: 3, name: 'Quartermaster', text: 'Every cleared wave pays 50 more credits.', gold: 50 }
  })

  const medals = freeze({
    flawless: { name: 'Flawless', text: 'Win without losing a shield.' },
    first: { name: 'First try', text: 'Win without retrying a wave.' },
    lean: { name: 'Lean', text: 'Win after spending no more than 7,000 credits.', spend: 7000 },
    book: { name: 'By the book', text: 'Win without an emergency nuke.' },
    volunteer: { name: 'Volunteer', text: 'Win after completing four contracts.', contracts: 4 }
  })

  // Clearing wave `after` of each ten hands over one nuke, and at most `hold` wait in hand. Each squad lost to the blast pays back this share
  // of its sale price, enough to start rebuilding.
  const nuke = freeze({ after: 5, hold: 2, bossDamage: 0.3, squads: 2, refund: 0.5 })

  // Free picks from the upgrade pool after these waves.
  const drafts = freeze([3, 6, 9])

  // The wave from which a hero usually holds each rank, for games that began without one.
  const career = freeze([0, 2, 4, 8, 12, 15, 18, 21, 23, 26])

  // What a typical army on Vega Rift is worth, credits in hand included, after this many waves. Older saves are topped up to it.
  const typical = freeze({
    standard: [150, 195, 265, 360, 455, 800, 930, 1105, 1345, 1545, 1845],
    veteran: [135, 170, 220, 300, 375, 655, 755, 890, 1085, 1280, 1540]
  })

  // Credits and repairs a boss wave leaves behind. The Mothership's grant for the first evolution is in the upgrade rules.
  const spoils = freeze({
    standard: { 5: { gold: 100, repair: 0 }, 12: { gold: 0, repair: 0.5 }, 20: { gold: 150, repair: 0.5 } },
    veteran: { 5: { gold: 80, repair: 0 }, 12: { gold: 0, repair: 0.35 }, 20: { gold: 100, repair: 0.35 } }
  })

  // The rift opens this far along one lane, the wave after it is announced.
  const maps = freeze({
    vega: { post: [184, 270], rift: { at: 1120, lane: 0, announce: 5 } },
    bloom: { post: [325, 245], rift: { at: 1325, lane: 0, announce: 4 } },
    ember: { post: [165, 245], rift: { at: 717, lane: 1, announce: 6 } }
  })

  // 'count type gap', then optionally the lane (high or low), the rift, a boss's strength against the usual one
  // as x2, the shields it costs as t6, and a mini-boss as !name.
  function fleet(text, map) {
    return text.split(', ').map(entry => {
      const [count, type, gap, ...rest] = entry.split(' ')
      return rest.reduce((group, word) => place(group, word, map), { type, count: Number(count), gap: Number(gap) })
    })
  }

  function place(group, word, map) {
    const { at, lane } = maps[map].rift
    if (word === 'rift') return { ...group, at, lane }
    if (word === 'high' || word === 'low') return { ...group, lane: word === 'low' ? 1 : 0 }
    if (word[0] === '!') return { ...group, chief: word.slice(1) }
    return { ...group, [word[0] === 't' ? 'toll' : 'might']: Number(word.slice(1)) }
  }

  // Lays the campaign over one of the original fleets. 'rift 2' sends its second group through the rift, 'half 2'
  // sends every other quarter of it, 'high 2' or 'low 2' keep it to one road, and 'add 1 ...' puts ships after the first group.
  function overlay(groups, text, map) {
    const laid = groups.map(group => [group])
    if (text) for (const entry of text.split(', ')) {
      const [word, at, ...ships] = entry.split(' ')
      const i = at - 1
      const [group] = laid[i]
      if (word === 'add') laid[i].push(...fleet(ships.join(' '), map))
      else if (word === 'half') {
        const part = Math.floor(group.count / 4)
        const parts = [group.count - part * 3, part, part, part].map(count => ({ ...group, count }))
        laid[i] = parts.map((quarter, k) => k % 2 ? place(quarter, 'rift', map) : quarter)
      } else laid[i][0] = place(group, word, map)
    }
    return laid.flat()
  }

  // Two contracts in each ten waves, away from the bosses and the flyovers.
  const draws = freeze([
    { waves: [4, 8, 10], count: 2, pool: 'early' },
    { waves: [13, 14, 16], count: 1, pool: 'late' }, { waves: [18, 19], count: 1, pool: 'late' },
    { waves: [22, 23], count: 1, pool: 'deep' }, { waves: [26, 28, 29], count: 1, pool: 'deep' }
  ])

  // Contract ships carry this many times the hull of the wave they join, more for the better pay.
  const heavy = freeze({ upgrade: 2.7, gold: 1.3, shields: 1.1 })

  // What clearing one pays: a choice of upgrade, or an amount of credits or shields.
  const paid = text => {
    const [kind, amount = 1] = text.split(' ')
    return { kind, amount: Number(amount) }
  }

  const offers = {
    vega: {
      early: [
        ['Smuggler run', 'Sixteen Speeders join the wave.', '16 yellow 0.4', 'gold 180'],
        ['Armored escort', 'Four heavy Bulwarks join the wave.', '4 bulwark 0.8', 'upgrade'],
        ['Stray brood', 'Seven Carriers join the wave.', '7 carrier 0.5', 'shields 5']
      ],
      late: [
        ['Reaver hunt', 'Eight Reavers join the wave, two of them through the rift.', '6 reaver 0.6, 2 reaver 0.6 rift', 'gold 450'],
        ['Blink cell', 'Eighteen heavy Blinks join the wave, four of them through the rift.', '14 blink 0.4, 4 blink 0.4 rift', 'upgrade'],
        ['Siege column', 'Four Menders and ten Bulwarks join the wave, three Bulwarks through the rift.', '7 bulwark 0.6, 4 mender 0.6, 3 bulwark 0.6 rift', 'gold 600'],
        ['Gunship wing', 'Sixteen Gunships join the wave, four of them through the rift.', '12 green 0.5, 4 green 0.5 rift', 'shields 8']
      ],
      deep: [
        ['Reaver warband', 'Thirteen Reavers join the wave, four of them through the rift.', '9 reaver 0.5, 4 reaver 0.5 rift', 'gold 900'],
        ['Rogue Captain', 'A Shield Captain and nine heavy Menders join the wave.', '1 boss 0.5 x0.35 t6, 9 mender 0.5', 'upgrade'],
        ['Ghost squadron', 'Twenty-four Blinks join the wave, six of them through the rift.', '18 blink 0.4, 6 blink 0.4 rift', 'shields 10'],
        ['Rear guard', 'Twelve Bulwarks join the wave, all twelve through the rift.', '12 bulwark 0.5 rift', 'gold 1100']
      ]
    },
    bloom: {
      early: [
        ['Seed thieves', 'Sixteen Speeders join the wave.', '16 yellow 0.4', 'gold 180'],
        ['Lost brood', 'Eight Carriers join the wave.', '8 carrier 0.5', 'shields 5'],
        ['Bark hide', 'Four heavy Bulwarks join the wave.', '4 bulwark 0.8', 'upgrade']
      ],
      late: [
        ['Brood convoy', 'Eighteen Carriers join the wave, four of them through the rift.', '14 carrier 0.4, 4 carrier 0.4 rift', 'gold 600'],
        ['Marsh runners', 'Eight Reavers join the wave, two of them through the rift.', '6 reaver 0.6, 2 reaver 0.6 rift', 'gold 450'],
        ['Spore surgeons', 'Six heavy Menders and eleven heavy Carriers join the wave, two Carriers through the rift.', '6 mender 0.5, 9 carrier 0.5, 2 carrier 0.5 rift', 'upgrade'],
        ['Gunship wing', 'Sixteen Gunships join the wave, four of them through the rift.', '12 green 0.5, 4 green 0.5 rift', 'shields 8']
      ],
      deep: [
        ['Queen’s escort', 'Twenty-six Carriers join the wave, six of them through the rift.', '20 carrier 0.4, 6 carrier 0.4 rift', 'shields 10'],
        ['Rogue Captain', 'A Shield Captain and nine heavy Menders join the wave.', '1 boss 0.5 x0.35 t6, 9 mender 0.5', 'upgrade'],
        ['Reaver warband', 'Thirteen Reavers join the wave, four of them through the rift.', '9 reaver 0.5, 4 reaver 0.5 rift', 'gold 900'],
        ['Hopping mad', 'Twenty-four Blinks join the wave, six of them through the rift.', '18 blink 0.4, 6 blink 0.4 rift', 'gold 1100']
      ]
    },
    ember: {
      early: [
        ['Upper smugglers', 'Sixteen Speeders join the wave on the upper road.', '16 yellow 0.4 high', 'gold 180'],
        ['Lower escort', 'Four heavy Bulwarks join the wave on the lower road.', '4 bulwark 0.8 low', 'upgrade'],
        ['Stray brood', 'Seven Carriers join the wave.', '7 carrier 0.5', 'shields 5']
      ],
      late: [
        ['Reaver hunt', 'Eight Reavers join the wave on the upper road.', '8 reaver 0.6 high', 'gold 450'],
        ['Blink cell', 'Eighteen heavy Blinks join the wave, four of them through the rift.', '14 blink 0.4, 4 blink 0.4 rift', 'upgrade'],
        ['Slag column', 'Four Menders and ten Bulwarks join the wave on the lower road.', '10 bulwark 0.6 low, 4 mender 0.6 low', 'gold 600'],
        ['Gunship wing', 'Sixteen Gunships join the wave, four of them through the rift.', '12 green 0.5 high, 4 green 0.5 rift', 'shields 8']
      ],
      deep: [
        ['Twin warbands', 'Thirteen Reavers join the wave, four of them through the rift.', '9 reaver 0.5 high, 4 reaver 0.5 rift', 'gold 900'],
        ['Rogue Captain', 'A Shield Captain and nine heavy Menders join the wave on the upper road.', '1 boss 0.5 x0.35 t6 high, 9 mender 0.5 high', 'upgrade'],
        ['Ghost squadron', 'Twenty-four Blinks join the wave, six of them through the rift.', '18 blink 0.4, 6 blink 0.4 rift', 'shields 10'],
        ['Rear guard', 'Twelve Bulwarks join the wave, all twelve through the rift.', '12 bulwark 0.5 rift', 'gold 1100']
      ]
    }
  }
  const contracts = freeze(Object.fromEntries(Object.entries(offers).map(([map, pools]) => [map,
    Object.fromEntries(Object.entries(pools).map(([pool, list]) => [pool, list.map(([name, text, ships, pay]) => ({ name, text, ships: fleet(ships, map), pay: paid(pay) }))]))])))

  // One row per wave of the original campaign: its name, its lesson and what the rift, the roads and the Captain add.
  const campaigns = {
    vega: [
      ['Scout Probe', 'A dozen Scouts test the first bend. Build a tower or a squad there and stand your hero beside it.'],
      ['Second Look', 'Scouts first, then Fighters with thicker hulls. Two sites on one bend can share your hero.'],
      ['Speeder Raid', 'Speeders outrun slow reloads. Mix something quick with something heavy. Clear it to draft an upgrade.'],
      ['Gunships', 'Four heavy Gunships follow a crowd of Scouts. Blast the crowd, then keep steady fire on the hulls.'],
      ['Shield Captain', 'The Captain raises a barrier at half health. Strike it then. Clear it for advanced squads and a nuke.', 'add 1 1 boss 1 x0.35 t6'],
      ['Rift Opens', 'Half the Scouts now land on the top stretch, behind your front line. Cover that road. Clear it to draft again.', 'half 2'],
      ['Research Flyover', 'The research ship is optional. Divert fire for alien tech, but Speeders use the rift while your guns look up.', 'rift 3'],
      ['Speed Tide', 'Speeders in front, Speeders through the rift and Fighters between them. A Swarm start pays well here.', 'rift 3'],
      ['Gunship Wing', 'Gunships pin your dearest site. Stand beside it to free it. Clear it for your last draft.', 'half 2'],
      ['Rift Skipper', 'A huge Blink that jumps three times. One gun at one bend gets one shot, so spread out, or chill it to hold it down.', 'half 1, add 1 1 blink 1 !skipper'],
      ['Full Fleet', 'The largest fleet yet, Gunships first. Hold your strike until they bunch at a bend.', 'rift 3'],
      ['Mothership', 'It raises a barrier while Speeders run past. One direct strike breaks it. Evolutions and level 4 open behind it.', 'half 3'],
      ['First Armor', 'Bulwarks block small hits. Evolve a piercing tower or train squads that ignore armor.', 'rift 3'],
      ['Field Hospital', 'Menders ride between the Bulwarks. Kill the green crosses first or the armor never thins out.', 'rift 5'],
      ['Storm Warden', 'A great Gunship that pins fast and holds long, whatever else is pinned. Guard your best site until it falls. Clear it for a nuke.', 'half 1, add 2 1 green 1 !warden'],
      ['Slow Parade', 'Worn hulls march by in close order. An easy wave for a Swarm bonus.'],
      ['Blink Raid', 'Blinks jump past your first bend, and more land by the rift. Guard the exit or slow them early. A research ship passes.', 'rift 3'],
      ['Combined Arms', 'Gunships pin, Bulwarks block, Menders heal and Blinks leap from the rift. Name the one you cannot handle.', 'rift 4'],
      ['Iron and Lightning', 'Armor soaks up your fire while Blinks slip by. Aim one long-range site at Last.', 'half 2'],
      ['The Regent', 'It calls Blinks when its barrier rises. Save a strike for it and guard the exit. Level 5 opens behind it.', 'half 4'],
      ['Reaver Scouts', 'Reavers sprint at half health, but these are lightly built. Learn where they break away.', 'half 3'],
      ['Breakaway', 'Reavers lead and armor follows from both ends. Finish each Reaver with a heavy hit or slow it.', 'half 2'],
      ['Blink Storm', 'Blinks, Reavers, then Blinks again behind you. Frost and long range beat raw damage here.', 'rift 3'],
      ['Armored Clinic', 'Twelve Menders keep a wall of Bulwarks standing. Spend your strike on the crosses, not the wall.', 'half 3'],
      ['Reaver Warlord', 'He starts to sprint at the first scratch. Slow him before you wound him, or hit him very hard. Clear it for a nuke.', 'rift 2, add 1 1 reaver 1 !warlord'],
      ['Thin Hulls', 'Many Reavers, but half-built ones. Take the credits, or the Swarm bonus if you dare.', 'rift 3'],
      ['Last Flyover', 'One more research ship above a road full of armor. Three waves remain to use what it carries.', 'half 1'],
      ['Rift Flood', 'Blinks and Bulwarks pour from both ends together. Put your hero at the rift before you start.', 'half 1, half 4'],
      ['Iron Dawn', 'Reavers and armor with a full hospital, and more Reavers by the rift. Keep a nuke or a strike in hand.', 'rift 4'],
      ['Rift Titan', 'The Titan raises two barriers and launches Reavers. A leak ends the game. Hold a strike for each barrier.', 'half 4']
    ],
    bloom: [
      ['Spore Scouts', 'Scouts wander in on the long way round. A site inside the big loop fires at them twice.'],
      ['First Brood', 'A Carrier drops three fast drones where it dies. Kill it early, with the road still ahead of them.'],
      ['Marsh Speeders', 'Fighters, then Speeders on the long straights. Clear it to draft an upgrade.'],
      ['Carrier Nest', 'Seven Carriers hatch around the first bend. Something with a blast belongs there.'],
      ['Brood Captain', 'The Captain hides between Speeders and a brood. Clear it for advanced squads and a nuke.', 'add 2 1 boss 1 x0.35 t6'],
      ['Rift Spores', 'The rift opens on the lower loop and half the Carriers land there. Clear it to draft again.', 'half 2'],
      ['Swarm Season', 'Ten Carriers hatch as a research ship passes. Chase the tech or stay on the drones.', 'half 2'],
      ['Hatch and Pin', 'Gunships arrive behind the brood and pin the guns that clear it. Free the blast weapon first.', 'rift 3'],
      ['Crowded Loop', 'Gunships and sixteen Carriers share the loop. One strike at the right bend saves three. Your last draft follows.', 'half 2'],
      ['Brood Queen', 'She drops drones every time you hurt her and bursts at the end. Open fire early, with a blast behind her. Speeders use the rift.', 'rift 3, add 2 1 carrier 1 !queen'],
      ['Great Hatch', 'Twenty-three Carriers come first. Everything you fire should splash, chain or slow.', 'rift 3'],
      ['Mothership', 'It crosses behind a screen of Carriers. Clear the screen, then break the barrier. Evolutions and level 4 follow.', 'half 3'],
      ['Bark Armor', 'Bulwarks shield the brood from light hits. Split your guns between armor and drones.', 'half 1'],
      ['Marsh Hospital', 'Menders walk between Bulwarks round the whole loop. Aim early sites at the green crosses.', 'rift 5'],
      ['Moss Surgeon', 'A great Mender that heals the whole block around it. Strike it first or nothing else dies. Clear it for a nuke.', 'half 3, add 1 1 mender 1 !surgeon'],
      ['Driftwood', 'Old hulls float by in close order. Start a Swarm for the bonus or save for the next flyover.'],
      ['Blink Bloom', 'Blinks jump across the loop and drones chase them. Slow both at one bend while a research ship passes.', 'rift 3'],
      ['Mixed Spores', 'Pins, armor, repairs and jumps in one wave. Long range from the middle covers most of it.', 'rift 4'],
      ['Rot March', 'Healed armor grinds round behind a brood. It is slow, so steady fire gets every shot it needs.', 'half 1'],
      ['The Regent', 'Its brood runs ahead and it calls Blinks when its barrier rises. Level 5 opens behind it.', 'half 1'],
      ['Low Tide', 'Reavers show themselves on weak hulls. Find the bend where they start to sprint.', 'half 3'],
      ['Rushing Roots', 'Blast a Carrier beside a Reaver and both start to run. Choose which one dies first.', 'half 2'],
      ['Leap and Sprint', 'Nothing here walks for long. Chill the lower loop, where both waves of Blinks land.', 'rift 3'],
      ['Living Wall', 'Carriers, armor, medics and Reavers in that order. Your strike is worth most on the medics.', 'half 1'],
      ['The Evergreen', 'It regrows whenever the shooting stops. Leave no quiet stretch on the long loop. Clear it for a nuke.', 'rift 2, add 1 1 bulwark 1 !evergreen'],
      ['Loose Seeds', 'A big brood on thin hulls. The best Swarm bonus of the campaign.', 'rift 3'],
      ['Last Flyover', 'Armor below and tech above, for the last time. Three waves remain to use it.', 'half 1'],
      ['Overgrowth', 'Blinks and Carriers flood both halves of the loop. Your hero can only thin one.', 'half 1, half 3'],
      ['Black Bloom', 'Reavers, armor and a hospital, then Reavers at the rift. Keep a nuke or a strike in hand.', 'rift 4'],
      ['Rift Titan', 'The Titan walks the whole loop behind its brood. A leak ends the game. Hold a strike for each barrier.', 'half 1']
    ],
    ember: [
      ['Two Portals', 'Scouts split between two roads. Guard one with your hero and the other with a build.'],
      ['Uneven Roads', 'Scouts take turns, but every Fighter comes from below. Lean your second site that way.', 'low 2'],
      ['Fast and Slow', 'Speeders above, Fighters below. Match each road to what it faces. Clear it to draft an upgrade.', 'high 1, low 2'],
      ['Upper Weight', 'Gunships take the upper road behind a crowd of Scouts. Keep something cheap below.', 'high 2'],
      ['Ash Captain', 'The Captain comes down the upper road as Speeders spread out. Clear it for advanced squads and a nuke.', 'add 1 1 boss 1 x0.35 t6 high'],
      ['Crossfire', 'Gunships fly low and pin sites on either road. Stand where you can free both. Clear it to draft again.', 'low 1'],
      ['Rift Below', 'The rift opens halfway down the lower road, just as a research ship arrives. Two calls on the same guns.', 'rift 3'],
      ['Hammer', 'Speeders above, then Speeders from the rift below. Start high, then run.', 'high 1, rift 3'],
      ['Pinned Down', 'Gunships on both roads at once. Two cheap sites are harder to pin than one dear one. Your last draft follows.', 'half 2'],
      ['Cinder Twins', 'One on each road. When one falls the other breaks into a sprint, so wear both down together.', 'high 1, half 2, add 1 1 blue 0.1 !twins high, add 1 1 blue 1 !twins low'],
      ['Ember Tide', 'A full fleet, with Speeders from the rift at the end. Keep a strike for where the roads meet.', 'rift 3'],
      ['Mothership', 'It takes the lower road while Speeders split. Break its barrier with a strike. Evolutions and level 4 follow.', 'low 2, half 3'],
      ['Armor Above', 'Bulwarks take the upper road and Speeders the lower. One side needs strength, the other speed.', 'high 1, low 2'],
      ['Slag Hospital', 'Gunships above, then a healed wall below. Your hero is needed twice.', 'high 1, low 2, low 3'],
      ['Slag Golem', 'Its plates shrug off small hits. Bring something heavy or piercing to the lower road. Clear it for a nuke.', 'half 1, add 2 1 bulwark 1 !golem low'],
      ['Cinder Parade', 'Cracked hulls on both roads. Take the Swarm bonus and even out your two sides.'],
      ['Twin Tides', 'Blinks above, armor below, then Blinks at the rift. They all land near the last bend. A research ship passes.', 'high 1, low 2, rift 3'],
      ['Four Problems', 'Pins above and armor below, with medics on both. Blinks finish from the rift.', 'high 1, low 2, rift 4'],
      ['Slag Wall', 'A slow wall fills the lower road. Pull your hero down and let long range hold the top.', 'high 1, low 3'],
      ['The Regent', 'It takes the upper road and calls Blinks when its barrier rises. Level 5 opens behind it.', 'high 2, half 4'],
      ['Banked Coals', 'Light Reavers feel out both roads. Use the rest to raise the weaker side.', 'half 3'],
      ['Firebreak', 'Reavers high, armor low. Slow the Reavers so your hero has time to come back.', 'high 1, low 2'],
      ['Leaping Fire', 'Blinks on both roads with Reavers between them, then more by the rift. Stack the exit.', 'rift 3'],
      ['Blind Side', 'Armor and medics fill the lower road before Reavers break out above. Keep your quiet sites.', 'low 1, low 2, high 3'],
      ['Road Thief', 'It swaps roads twice on its way in. Keep both sides armed and your hero near the middle. Clear it for a nuke.', 'half 2, add 1 1 blink 1 !thief high'],
      ['Ash Fall', 'Reavers on brittle hulls. Good credits, and a Swarm bonus for the brave.'],
      ['Last Flyover', 'Reavers above, armor below and tech overhead. Pick two.', 'high 1, low 3, half 2'],
      ['Backdraft', 'The rift empties into the lower road while Reavers run the upper. Save the road you cannot rebuild.', 'half 1, high 2, half 4'],
      ['Meltdown', 'Both roads at full strength with no pause. Keep a nuke or a strike for the junction.', 'half 2'],
      ['Rift Titan', 'The Titan takes the lower road and launches Reavers. A leak ends the game. Leave enough above to hold.', 'high 1, low 2, half 3']
    ]
  }

  // Veteran's fleets are larger and closer together.
  const press = { count: 1.1, gap: 0.9 }

  const tables = freeze(Object.fromEntries(Object.entries(campaigns).map(([map, rows]) => {
    const standard = rows.map(([, , text], i) => overlay(baseRules.sectors[map].waves?.[i + 1] ?? baseRules.waves[i], text, map))
    const veteran = standard.map(groups => groups.map(group =>
      ({ ...group, count: group.count < 3 ? group.count : Math.round(group.count * press.count), gap: Math.round(group.gap * press.gap * 100) / 100 })))
    return [map, { standard, veteran, lessons: rows.map(([name, text]) => ({ name, text })) }]
  })))

  // Every boss on a map in order, for the briefing and the route: its wave, its ship type, and its name.
  function bosses(map = 'vega') {
    const named = { 12: 'Mothership', 20: 'Regent', 30: 'Rift Titan' }
    return tables[map].standard.flatMap((groups, i) => {
      const lead = groups.find(({ type, chief }) => chief || baseRules.enemies[type].barrier)
      return lead ? [{ wave: i + 1, type: lead.type, chief: lead.chief || null, name: named[i + 1] || waves(map)[i].name }] : []
    })
  }

  // The names and lessons of a map's waves.
  function waves(map = 'vega') {
    if (!Object.hasOwn(tables, map)) throw new Error('Unknown map: ' + map)
    return tables[map].lessons
  }

  // The bonus mothership's hull on each wave it visits.
  const flyover = freeze({
    waves: { 7: 600, 17: 3300, 27: 9500 },
    enterAt: 4,
    duration: 20
  })

  // Mini-bosses, one on waves 10, 15 and 25 of each map. Each borrows a ship's type and picture and changes one rule.
  // `hull` is a share of the hull the next great boss brings, so a chief always stays the smaller of the two.
  const chiefs = freeze({
    skipper: { name: 'Rift Skipper', type: 'blink', color: '#ff6af0', wave: 10, hull: 0.6, speed: 84, jump: 150, jumps: 3, first: 330, every: 210, fact: 'three jumps unless chilled' },
    warden: { name: 'Storm Warden', type: 'green', color: '#ffd23f', wave: 15, hull: 0.6, speed: 56, pin: { aim: 0.8, rest: 1.2, hold: 5, range: 210 }, fact: 'pins a site every few seconds' },
    warlord: { name: 'Reaver Warlord', type: 'reaver', color: '#ff4d4d', wave: 25, hull: 0.5, speed: 62, rush: 1.9, rushAt: 0.97, fact: 'sprints from the first hit' },
    queen: { name: 'Brood Queen', type: 'carrier', color: '#ff8ad8', wave: 10, hull: 0.85, speed: 66, barriers: 3, escort: 'drone', count: 5, hatch: 6, fact: 'drops drones as you hurt her' },
    surgeon: { name: 'Moss Surgeon', type: 'mender', color: '#7dff9a', wave: 15, hull: 0.38, speed: 60, heal: 110, radius: 160, interval: 1.6, fact: 'heals every ship around it' },
    evergreen: { name: 'The Evergreen', type: 'bulwark', color: '#5fe08a', wave: 25, hull: 0.75, speed: 60, armor: 7, regrow: { after: 1.5, rate: 0.05 }, fact: 'regrows when nothing hits it' },
    twins: { name: 'Cinder Twins', type: 'blue', color: '#ff9a3d', wave: 10, hull: 0.45, speed: 62, pact: true, rush: 1.8, rushAt: 0, lives: 4, gold: 20, fact: 'if one falls, the other sprints' },
    golem: { name: 'Slag Golem', type: 'bulwark', color: '#ff7a3c', wave: 15, hull: 0.45, speed: 50, armor: 24, fact: 'blocks 24 damage from every hit' },
    thief: { name: 'Road Thief', type: 'blink', color: '#c79bff', wave: 25, hull: 0.65, speed: 72, jump: 0, crossings: [330, 850], fact: 'swaps roads twice' }
  })

  const veteranEnemies = freeze({
    red: { gold: 2 },
    blue: { gold: 4 },
    yellow: { gold: 3 },
    green: { gold: 7 },
    carrier: { gold: 3 },
    bulwark: { gold: 8, armor: 9 },
    mender: { gold: 6, heal: 38 },
    blink: { gold: 5 },
    reaver: { gold: 10 },
    boss: { gold: 80, barrier: 200 },
    regent: { gold: 140, barrier: 620, count: 6 },
    titan: { gold: 200, barrier: 1000, count: 4 }
  })

  // The hero's career in a thirty-wave campaign. Field command keeps the ranks in command.js.
  const ranks = freeze([
    { name: 'Private', merit: 0, ring: 100, damage: 4, rally: 1.4, speed: 1, strike: null, perk: 'Rifle and a ×1.4 rally ring' },
    { name: 'Corporal', merit: 12, ring: 105, damage: 5, strike: { charge: 14, damage: 20 }, perk: 'Barrage: 20 damage across your ring' },
    { name: 'Sergeant', merit: 45, ring: 110, damage: 7, choice: 0, perk: 'Pick a doctrine' },
    { name: 'Lieutenant', merit: 100, ring: 115, rally: 1.5, damage: 10, strike: { charge: 14, damage: 45 }, perk: 'Barrage 45 · rally ×1.5' },
    { name: 'Captain', merit: 165, ring: 120, damage: 14, choice: 1, perk: 'Pick a rally order' },
    { name: 'Colonel', merit: 220, damage: 20, speed: 1.4, strike: { charge: 14, damage: 90 }, perk: 'Double time: moves 40% faster · barrage 90' },
    { name: 'General', merit: 290, ring: 135, damage: 28, strike: { charge: 16, damage: 170, radius: 200, air: true }, perk: 'Air strike: 170 damage, wide blast' },
    { name: 'Two-star General', merit: 370, damage: 40, choice: 2, perk: 'Pick a barrage drill' },
    { name: 'Three-star General', merit: 460, ring: 145, damage: 58, rally: 1.6, strike: { charge: 16, damage: 420, radius: 220, air: true }, perk: 'Barrage 420 · rally ×1.6' },
    { name: 'Four-star General', merit: 550, damage: 85, choice: 3, strike: { charge: 16, damage: 700, radius: 230, air: true }, perk: 'Pick how the base is supplied' }
  ])

  // Extra health for every ship of a wave, on top of the difficulty's hull.
  const reinforcements = {
    vega: {
      standard: [0.92, 0.99, 0.79, 0.73, 0.83, 2.47, 2.74, 2.72, 3.4, 5.3, 3.6, 1.87, 5.8, 2.44, 5.2, 4.3, 4.3, 5.5, 7.1, 4, 5.1, 7.3, 8.7, 6, 9.9, 3.7, 10.3, 13.9, 7.6, 4.4],
      veteran: [0.96, 0.96, 1.15, 1.82, 1.01, 1.84, 2.94, 1.82, 2.65, 3.25, 4.5, 3.2, 5.77, 3.7, 5.9, 6.2, 4.9, 7, 5.95, 5.7, 5.7, 8.45, 9.6, 6.8, 6.65, 6.2, 10.2, 14.25, 9.9, 6.7]
    },
    bloom: {
      standard: [0.95, 0.6, 0.82, 0.73, 1.5, 1.69, 3, 4.4, 2.63, 9.7, 10.4, 4.2, 10.5, 7.3, 9.3, 12.1, 15.4, 15.2, 22.4, 10.6, 10.4, 24.5, 22, 25.3, 22.8, 6.1, 23.3, 28.4, 14.4, 10.9],
      veteran: [0.7, 0.6, 0.77, 0.72, 1.39, 0.91, 1.73, 1.83, 2.14, 8.6, 12.2, 3.3, 8.6, 5.9, 7, 9.6, 13.5, 12.9, 19.1, 9.6, 7.7, 16.4, 15.1, 19.7, 14.9, 5.6, 19.1, 21.3, 10.9, 9.8]
    },
    ember: {
      standard: [0.8, 0.6, 0.6, 0.72, 0.8, 1.97, 1.32, 4.8, 3.4, 6.5, 4.7, 1.66, 8.3, 4.4, 6.1, 4.8, 5.7, 8.8, 12.6, 4.4, 4.8, 9.6, 10.4, 13.5, 11.9, 6, 8.8, 16.2, 14, 5.2],
      veteran: [0.6, 0.6, 0.6, 0.84, 0.7, 1.35, 1.66, 2.02, 2.56, 5.6, 4.2, 1.7, 7.2, 4.4, 7.3, 4.5, 6.6, 7.4, 11.4, 5.1, 3.9, 7.5, 10.2, 11.7, 9.3, 4.9, 8.2, 12.9, 10.8, 5.1]
    }
  }

  const modeConfig = freeze({
    standard: { gold: 150, waveBonus: 12, hull: 1, hold: 3, enemies: {} },
    veteran: { gold: 135, waveBonus: 8, hull: 1.18, hold: 4, barrierPins: true, enemies: veteranEnemies }
  })

  const shotFields = ['splash', 'targets', 'chain', 'reach', 'slow', 'duration', 'pierces', 'chillRadius', 'brittle', 'burn', 'ticks']

  function stats(tower, game) {
    if (!tower || typeof tower !== 'object' || typeof tower.unit !== 'string' || !Object.hasOwn(units, tower.unit)) {
      throw new Error('Unknown unit: ' + (tower && tower.unit))
    }
    const spec = units[tower.unit]
    const merged = tower.platoon ? platoon.damage : 1
    const level = spec.level === 3 && Object.hasOwn(elite, tower.level) ? tower.level : spec.level
    const extra = level - spec.level
    const shot = {
      unit: tower.unit,
      name: spec.name,
      text: spec.text,
      cost: spec.cost,
      type: spec.type,
      level,
      next: merged > 1 ? [] : spec.next.slice(),
      damage: Math.round(spec.damage * merged * (extra ? elite[level].damage : 1)),
      range: spec.range,
      interval: spec.interval,
      upgrade: null,
      sell: Math.floor((totalCostOf[tower.unit] * (tower.platoon ? 2 : 1) + (extra > 0 ? price(tower.unit, 4) : 0) + (extra > 1 ? price(tower.unit, 5) : 0)) * 0.75)
    }
    for (const key of shotFields) {
      if (spec[key] !== undefined) shot[key] = spec[key]
    }
    if (shot.burn) shot.burn = Math.round(shot.burn * merged * (extra ? elite[level].damage : 1))
    if (extra) for (const [key, step] of Object.entries(growth[tower.unit])) shot[key] = Math.round((shot[key] + step * extra) * 100) / 100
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
    return temper(shot, game)
  }

  // Plasma Cores, for towers and squads alike.
  function temper(shot, game) {
    if (!game?.tech?.includes('plasma')) return shot
    if (shot.burn) shot.burn = Math.round(shot.burn * salvageBonus.plasmaHeat)
    else if (shot.splash) Object.assign(shot, { burn: Math.max(1, Math.round(shot.damage * salvageBonus.plasmaBurn)), ticks: salvageBonus.plasmaTicks })
    return shot
  }

  function cloneValue(value) {
    if (Array.isArray(value)) return value.map(cloneValue)
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, cloneValue(v)]))
    }
    return value
  }

  // Numbered from 1, the way the engine looks waves up.
  const numbered = list => Object.fromEntries(list.map((item, i) => [i + 1, item]))

  const table = Object.fromEntries(Object.keys(modeConfig).map(mode => [mode, build(mode)]))

  function rules(mode = 'standard') {
    if (typeof mode !== 'string' || !Object.hasOwn(table, mode)) {
      throw new Error('Unknown campaign mode: ' + mode)
    }
    return table[mode]
  }

  function build(mode) {
    const cfg = modeConfig[mode]
    const enemies = {}
    for (const [id, spec] of Object.entries(baseRules.enemies)) {
      enemies[id] = freeze({ ...spec, ...(id === 'drone' && { gold: 0 }), ...cfg.enemies[id] })
    }
    // Each chief's hull is worked back from the great boss that follows it, whatever strength its own wave has.
    const chieftains = Object.fromEntries(Object.entries(chiefs).map(([id, { hull, wave, ...own }]) => {
      const map = Object.keys(maps).find(map => tables[map].standard[wave - 1].some(group => group.chief === id))
      const strength = reinforcements[map][mode], [boss, at] = wave < 12 ? ['boss', 12] : wave < 20 ? ['regent', 20] : ['titan', 30]
      return [id, { ...enemies[own.type], lives: 6, gold: 40, ...own, hp: enemies[boss].hp * hull * strength[at - 1] / strength[wave - 1] }]
    }))
    return freeze({
      chiefs: chieftains,
      gold: cfg.gold,
      lives: 20,
      firstSector: 'vega',
      waveBonus: cfg.waveBonus,
      swarm: { ...baseRules.swarm },
      endless: { ...baseRules.endless },
      safeEntryPixels: baseRules.safeEntryPixels,
      strike: { ...baseRules.strike },
      drafts: [],
      tech: cloneValue({
        ...baseRules.tech,
        shatter: { ...baseRules.tech.shatter, extraDamage: 0.4 },
        pierce: { ...baseRules.tech.pierce, extraDamage: 0.3 },
        drive: { ...baseRules.tech.drive, duration: 5 },
        battery: { ...baseRules.tech.battery, barrage: 2 / 3 },
        repair: { ...baseRules.tech.repair, shields: 1, restore: 0.3 },
        nova: { ...baseRules.tech.nova, barrage: 1.5 },
        plasma: {},
        anchor: { slow: 0.5, duration: 5 },
        ward: { hold: 1 },
        alloy: { discount: 0.2 }
      }),
      pin: { type: 'green', from: 5, most: [1, 2, 3], range: 170, aim: 1.5, rest: 3.5, guard: 70, hold: cfg.hold, barriers: !!cfg.barrierPins },
      towers: cloneValue(baseRules.towers),
      evolutions: cloneValue(baseRules.evolutions),
      upgrades: { ...baseRules.upgrades },
      enemies,
      spoils: cloneValue(spoils[mode]),
      waves: cloneValue(tables.vega[mode]),
      sectors: Object.fromEntries(Object.keys(maps).map(map => {
        const { name, brief, goal, paths, pads } = baseRules.sectors[map]
        return [map, {
          name, brief, goal: { ...goal }, paths: cloneValue(paths), pads: cloneValue(pads),
          rank: modes[mode].name,
          hull: cfg.hull,
          reinforcements: numbered(reinforcements[map][mode]),
          waves: numbered(cloneValue(tables[map][mode]))
        }]
      })),
      unitStats: stats,
      temper
    })
  }

  return freeze({ units, stats, advanced, combined, elite, price, modes, maps, waves, bosses, chiefs, salvage, drafts, career, typical, skills, ranks, medals, draws, contracts, heavy, platoon, nuke, flyover, rules })
})()

if (typeof module !== 'undefined') module.exports = Forces
