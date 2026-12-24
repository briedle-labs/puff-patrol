const SiegeArt = (() => {
  const gold = '#ffd35c'
  const cyan = '#6ef3ff'
  const warmAmber = '#ff9f4d'

  const UNITS = {
    infantry:   { color: '#b6ff5c', plate: '#4c6d4a', trim: '#d7ff99' },
    gunner:     { color: '#ffd24c', plate: '#755c2e', trim: '#ffe994' },
    nest:       { color: '#ffe066', plate: '#8c6927', trim: '#fff4a8' },
    minigun:    { color: '#ffae34', plate: '#7c4428', trim: '#ffd875' },
    demolition: { color: '#ff8a42', plate: '#6e3e32', trim: '#ffc28f' },
    mortar:     { color: '#ff6a33', plate: '#5c3430', trim: '#ffb58a' },
    rocket:     { color: '#ff4e63', plate: '#592d40', trim: '#ff9ca6' },
    marksman:   { color: '#58e8ff', plate: '#345473', trim: '#b8f7ff' },
    sniper:     { color: '#32d8ff', plate: '#29486b', trim: '#9ef2ff' },
    railgun:    { color: '#8ef9ff', plate: '#394f82', trim: '#e0feff' },
    chemical:   { color: '#9dff44', plate: '#446334', trim: '#d2ff96' },
    flame:      { color: '#ff642e', plate: '#782e26', trim: '#ffbe6b' },
    acid:       { color: '#69ff3d', plate: '#2d5c35', trim: '#c7ff9e' },
    science:    { color: '#78b8ff', plate: '#3e477d', trim: '#c4e0ff' },
    cryo:       { color: '#54eeff', plate: '#295e8f', trim: '#c4fcff' },
    tesla:      { color: '#c68aff', plate: '#4d3282', trim: '#edd1ff' }
  }

  const weapons = {
    infantry: 'tracer', gunner: 'tracer', nest: 'tracer', minigun: 'tracer',
    marksman: 'precise', sniper: 'precise', railgun: 'rail', demolition: 'lob', mortar: 'lob', rocket: 'rocket',
    chemical: 'spray', flame: 'fire', acid: 'acid', science: 'frost', cryo: 'frost', tesla: 'bolt',
    dart: 'tracer', cannon: 'lob', frost: 'frost', storm: 'bolt'
  }
  const weapon = unit => weapons[unit] || 'tracer'
  const endings = { lob: 'blast', rocket: 'blast', spray: 'fire', fire: 'fire', acid: 'fire', frost: 'cold' }
  const ending = unit => endings[weapons[unit]] || 'bullet'

  // Pulse, Cannon, Cryo and Tesla are drawn by display.js. Only their colors are needed here.
  const looks = ({ unit, type }) => UNITS[unit] || { color: beams[type], trim: '#ffffff' }

  const wrecks = {
    bullet: { parts: 4, tint: null, speed: 40, fall: 46, spin: 1.8, seconds: .55 },
    blast: { parts: 7, tint: '#ff8a3c66', speed: 104, fall: 30, spin: 5, seconds: .6 },
    cold: { parts: 8, tint: '#9ff4ffc0', speed: 58, fall: 62, spin: 3, seconds: .6 },
    fire: { parts: 3, tint: '#1c0f14c8', speed: 15, fall: 20, spin: .7, seconds: .75 }
  }

  let sharedSprites = null

  function once(paint) {
    const sprites = new Map()
    return key => {
      if (!sprites.has(key)) sprites.set(key, paint(key))
      return sprites.get(key)
    }
  }

  function onceEach(paint) {
    const sprites = once(key => {
      const [id, ...rest] = key.split(':')
      return paint(id, ...rest.map(Number))
    })
    return (...key) => sprites(key.join(':'))
  }

  function slab(c, x, y, w, h, r, fill, edge, width) {
    const box = new Path2D()
    box.roundRect(x, y, w, h, r)
    shape(c, box, fill, edge, width)
  }

  function star(c, x, y, r, fill, edge, width) {
    const path = new Path2D()
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5
      const d = i % 2 ? r * .44 : r
      path.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
    }
    path.closePath()
    shape(c, path, fill, edge, width)
  }

  const generalStars = [[[0, 0]], [[-6, 0], [6, 0]], [[0, -5.5], [-6.5, 5], [6.5, 5]], [[0, -7.5], [-7.5, 0], [7.5, 0], [0, 7.5]]]

  function drawInsignia(c, rank, color) {
    c.lineJoin = c.lineCap = 'round'
    if (rank <= 2) {
      for (let i = 0; i <= rank; i++) {
        const y = -6 + i * 6 - rank * 2
        shape(c, 'M-9 ' + y + 'L0 ' + (y + 6) + 'L9 ' + y, null, ink, 6.2)
        shape(c, 'M-9 ' + y + 'L0 ' + (y + 6) + 'L9 ' + y, null, color, 3)
      }
    } else if (rank <= 4) {
      for (let i = 0; i < rank - 2; i++) {
        const x = (rank === 4 ? -5 + i * 10 : 0) - 2.5
        shape(c, 'M' + x + ' -9h5v18h-5Z', color, ink, 2)
      }
    } else if (rank === 5) {
      shape(c, 'M0 -4Q-6 -10 -11 -6Q-8 -2 -10 2Q-4 1 0 6Q4 1 10 2Q8 -2 11 -6Q6 -10 0 -4Z', color, ink, 2)
      oval(c, 0, -6, 2.5, 2.5, ink)
    } else {
      const spots = generalStars[Math.min(rank, 9) - 6]
      const size = [10, 7.4, 6.8, 6.4][spots.length - 1]
      for (const [x, y] of spots) star(c, x, y, size, color, ink, 1.8)
    }
  }

  const rankBadge = once(rank => surface(34, 34, c => {
    const top = rank >= 6
    c.translate(17, 17)
    oval(c, 0, 0, 14, 14, '#0c1630e8', top ? '#ffe985' : gold, 2)
    c.scale(.92, .92)
    drawInsignia(c, rank, top ? '#fff0a8' : gold)
  }))

  function getSharedSprites() {
    if (sharedSprites) return sharedSprites
    sharedSprites = {
      rallyLocal: surface(152, 152, g => {
        g.translate(76, 76)
        glow(g, 0, 0, 74, '#ffd35c8a')
        oval(g, 0, 0, 56, 48, '#ffd35c14', '#ffd35c', 3.2)
      }),
      rallyGlobal: surface(140, 140, g => {
        g.translate(70, 70)
        glow(g, 0, 0, 66, '#75e8ff64')
        oval(g, 0, 0, 52, 44, '#75e8ff10', '#75e8ff', 2.4)
      }),
      interceptHalo: surface(144, 144, g => {
        g.translate(72, 72)
        glow(g, 0, 0, 68, '#ff944760')
        oval(g, 0, 0, 53, 45, '#ff8e4714', '#ffaa55', 2.6)
      }),
      saucer: surface(164, 100, c => {
        c.translate(82, 50)
        c.save()
        c.scale(1, .6)
        glow(c, 0, 0, 80, '#5ceeff58')
        c.restore()
        mirrored(c, () => {
          shape(c, 'M26 -2L63 -18L76 -4L67 12L35 17Z', steel(c), ink, 3)
          shape(c, 'M43 -4L63 -11L67 -3L53 6Z', '#74f5ff', ink, 1.6)
          shape(c, 'M20 14L41 25L31 30L15 20Z', '#273a69', ink, 2.2)
        })
        oval(c, 0, 14, 54, 15, gradient(c, 4, 30, '#465c94', '#162044'), ink, 3)
        oval(c, 0, 7, 62, 16, gradient(c, -12, 22, '#f5fcff', '#92addb', '#2c4170', '#141e3e'), ink, 3)
        oval(c, 0, 2, 46, 11, '#18264a', '#6bf4ff', 2.2)
        oval(c, 0, -10, 31, 22, gradient(c, -33, 8, '#ecffff', '#5df4ff', '#875cff', '#1b2756'), ink, 3)
        oval(c, 0, -10, 23, 14, gradient(c, -25, 4, '#ffffffaa', '#70fbff88', '#52299e55'))
        shape(c, 'M-18 -18Q-8 -28 8 -26', null, '#ffffff', 3)
        oval(c, 0, 22, 20, 7, '#0d1834', '#6bf4ff', 2)
        oval(c, 0, 22, 12, 4, '#e0ffff')
        shape(c, 'M-56 9Q0 25 56 9', null, '#f074ff', 3)
      })
    }
    return sharedSprites
  }

  // Advanced weapons can be bought up twice: level 4 is silver, level 5 is gold.
  const alloys = {
    4: { metal: ['#ffffff', '#c3daf7', '#6d8fc4', '#2a3f69'], aura: '#8fc4ff70', bulk: 1.12 },
    5: { metal: ['#fffbe0', '#ffd95e', '#d98a22', '#6b3414'], aura: '#ffc53d90', bulk: 1.22 }
  }
  const alloy = (c, level, y, end) => alloys[level] ? gradient(c, y, end, ...alloys[level].metal) : gradient(c, y, end, '#f2faff', '#91aacf', '#334973')

  const corps = {
    infantry: 'helmet', gunner: 'helmet', nest: 'helmet', minigun: 'helmet',
    demolition: 'helmet', mortar: 'helmet', rocket: 'helmet',
    marksman: 'scout', sniper: 'scout', railgun: 'scout',
    chemical: 'hazmat', flame: 'hazmat', acid: 'hazmat',
    science: 'coat', cryo: 'coat', tesla: 'coat'
  }
  const skins = ['#ffd2a6', '#b97a4e', '#f0b487', '#8a5638']

  // Feet stand at x and y. Everyone faces right, and a squad that aims left is mirrored.
  function muster(id, level, platoon) {
    if (platoon) {
      return [
        { x: -22, y: 5, holds: 'pack' }, { x: 20, y: 5, holds: 'pack' },
        { x: -40, y: 24, gun: id }, { x: 38, y: 24, gun: id }, { x: 0, y: 28, gun: id, size: 1.12 }
      ]
    }
    if (level === 1) return [{ x: 0, y: 11, gun: 'rifle', size: 1.1 }, { x: -27, y: 26, gun: 'rifle', size: 1.14 }, { x: 22, y: 27, gun: 'rifle', size: 1.14 }]
    const lead = { x: 6, y: 24, gun: id, size: 1.2, kneels: id === 'sniper' }
    const mate = { x: -24, y: 17, holds: mates[id] || 'pack', size: 1.05 }
    const crew = [mate, lead]
    if (level > 2) crew.unshift({ x: 30, y: 10, gun: 'rifle' })
    if (level === 5) crew.unshift({ x: -3, y: 0, holds: 'flag' })
    return crew
  }

  const mates = { gunner: 'belt', nest: 'belt', minigun: 'belt', demolition: 'shell', mortar: 'shell', rocket: 'missile',
    marksman: 'glass', sniper: 'glass', science: 'flask', cryo: 'flask', tesla: 'flask' }

  const crewSize = .98
  const spread = { rifle: 34, gunner: 42, nest: 46, minigun: 46, demolition: 36, mortar: 34, rocket: 44, marksman: 50, sniper: 58, railgun: 54,
    chemical: 40, flame: 46, acid: 42, science: 38, cryo: 42, tesla: 42 }

  const squads = new Map()
  function squad(id, level, platoon) {
    const key = id + level + !!platoon
    if (!squads.has(key)) {
      const crew = muster(id, level, platoon)
      const guns = crew.filter(({ gun }) => gun).map(({ gun: kind, x, y, size = 1, kneels }) => {
        const bulk = (kind === 'rifle' ? 1 : alloys[level]?.bulk || 1) * size * crewSize
        return { kind, x: x + 8 * size, y: y - (kneels ? 17 : 22) * size, bulk }
      })
      const reach = Math.max(...guns.map(({ kind, x, y, bulk }) => Math.hypot(x, y) + spread[kind] * bulk)) + 14
      squads.set(key, { crew, guns, reach })
    }
    return squads.get(key)
  }

  function muzzleOf({ kind, x, y, bulk }, angle) {
    const side = Math.cos(angle) < 0 ? -1 : 1
    if (kind === 'mortar') return { x: (x + 13 * bulk) * side, y: y - 20 * bulk }
    return { x: x * side + Math.cos(angle) * spread[kind] * bulk, y: y + Math.sin(angle) * spread[kind] * bulk }
  }

  // The six numbers of the transform that puts a gun in its owner's hands. It turns, but never upside down.
  function gunFrame({ kind, x, y, bulk }, angle, pinned) {
    const side = Math.cos(angle) < 0 ? -1 : 1
    const low = pinned ? duck : 0
    if (kind === 'mortar') return { a: side * bulk, b: 0, c: 0, d: bulk, e: x * side, f: y + low }
    const cos = Math.cos(angle) * bulk, sin = Math.sin(angle) * bulk
    return { a: cos, b: sin, c: -sin * side, d: cos * side, e: x * side, f: y + low }
  }

  const duck = 11

  function drawSandbag(c, x, y, turn = 0, size = 1) {
    c.save()
    c.translate(x, y)
    c.rotate(turn)
    c.scale(size, size)
    slab(c, -13, -7.5, 26, 15, 7, gradient(c, -8, 8, '#f3dcab', '#c39f68', '#7d5c3c'), ink, 2.8)
    shape(c, 'M-7 -4Q0 -6 7 -4', null, '#fff2cf', 1.8)
    c.restore()
  }

  function drawBase(c, id, level, platoon) {
    const { color } = UNITS[id]
    const metal = alloys[level]
    const wide = platoon ? 66 : 48, deep = platoon ? 39 : 31
    glow(c, 0, 6, metal || platoon ? 72 : 60, metal ? metal.aura : color + '48')
    if (metal) {
      mirrored(c, () => {
        shape(c, 'M34 -2L66 -19L62 -4L68 2L59 13L61 21L49 29L34 32Z', alloy(c, level, -20, 34), ink, 4)
        shape(c, 'M48 -3L58 -8M50 9L59 5M49 20L55 17', null, level === 5 ? '#7a430f' : '#22355c', 2.6)
      })
    }
    oval(c, 0, 16, wide + 4, deep + 2, '#040819a8')
    oval(c, 0, 10, wide, deep, gradient(c, 10 - deep, 10 + deep, '#a68460', '#7a5b45', '#49342f'), ink, 4)
    oval(c, 0, 10, wide - 4, deep - 4, null, metal ? metal.metal[1] : color, 2.6)
    for (const [x, y, r] of [[-25, -4, 4], [18, -9, 3], [30, 6, 3.4], [-6, 1, 3]]) oval(c, x, y, r * 1.6, r, '#5a413680')
  }

  function drawWall(c, level, platoon) {
    const bags = platoon ? [[-61, 24, .5], [61, 24, -.5], [-42, 36, .22], [42, 36, -.22], [-20, 42], [20, 42]] : [[-43, 21, .5], [43, 21, -.5], [-26, 33, .2], [26, 33, -.2]]
    for (const [x, y, turn] of bags) drawSandbag(c, x, y, turn)
    const y = platoon ? 43 : 36
    if (level === 1) return drawSandbag(c, 0, y)
    if (level === 2 && !platoon) {
      drawSandbag(c, 0, y)
      for (const [color, width] of [[ink, 7], [gold, 3.4]]) shape(c, 'M-8 32L0 38L8 32', null, color, width)
      return
    }
    const stars = platoon ? 3 : level - 2
    const half = 7 + stars * 8
    const plate = `M${-half} ${y - 9}H${half}L${half - 5} ${y + 9}H${5 - half}Z`
    shape(c, plate, level === 5 ? '#4b2370' : level === 4 ? '#22407a' : '#5a3c22', ink, 5)
    shape(c, plate, null, alloys[level]?.metal[1] || gold, 2.4)
    for (let i = 0; i < stars; i++) star(c, (i - (stars - 1) / 2) * 16, y, 7.4, level === 4 ? '#ffffff' : '#fff0a0', ink, 1.6)
  }

  function drawTrooper(c, { x, y, size = 1, holds, kneels }, id, level, i) {
    const look = UNITS[id], kind = corps[id]
    const { color, plate, trim } = look
    const metal = alloys[level]
    const suit = (from, end) => gradient(c, from, end, ...kind === 'coat' ? ['#ffffff', '#eef4ff', '#a9b9da'] : [trim, color, plate])
    c.save()
    c.translate(x, y)
    c.scale(size * crewSize, size * crewSize)
    oval(c, 0, 0, 14, 5, '#04081980')
    const boots = kind === 'coat' ? '#33406a' : '#1a2440'
    const leg = (path, foot) => {
      shape(c, path, null, ink, 9.4)
      shape(c, path, null, kind === 'coat' ? '#4a5b8c' : plate, 5)
      oval(c, foot, -2, 6, 3.6, boots, ink, 2)
    }
    if (kneels) {
      leg('M-4 -12L-9 -4', -13)
      leg('M4 -12L10 -10V-4', 12)
      c.translate(0, 5)
    } else {
      leg('M-5 -16V-4', -4)
      leg('M5 -16V-4', 7)
    }

    if (holds === 'flag') {
      shape(c, 'M-12 -8V-62', null, ink, 5.6)
      shape(c, 'M-12 -8V-62', null, '#ffe27a', 2.6)
      shape(c, 'M-12 -62H16L9 -54L16 -46H-12Z', color, ink, 2.6)
      star(c, -1, -54, 5.6, '#fff8d0', ink, 1.4)
    }
    if (kind === 'hazmat') {
      slab(c, -18, -34, 11, 20, 5, gradient(c, -34, -14, '#ffffff', trim, plate), ink, 2.6)
      shape(c, 'M-17 -26H-8', null, ink, 2)
    } else if (kind === 'helmet') slab(c, -15, -32, 9, 15, 3, plate, ink, 2.4)

    shape(c, kind === 'coat' ? 'M-9 -33Q0 -36 9 -33L13 -7Q0 -3 -13 -7Z' : 'M-9 -33Q0 -37 10 -33L12 -15Q0 -10 -12 -15Z', suit(-35, -10), ink, 2.8)
    if (kind === 'coat') {
      shape(c, 'M2 -33L4 -6', null, '#8596bd', 1.8)
      shape(c, 'M-3 -33L2 -26L7 -33Z', color, ink, 1.4)
    } else {
      shape(c, 'M-10 -17Q0 -13 11 -17', null, ink, 3.6)
      if (kind === 'helmet') shape(c, 'M-6 -32L7 -19', null, plate, 4)
    }
    if (metal) oval(c, -8, -31, 6.4, 5, alloy(c, level, -36, -26), ink, 2.2)

    c.translate(1, -39)
    drawFace(c, kind, look, suit, level, i, kneels)
    c.translate(-1, 39)
    drawHeld(c, holds, look)
    c.restore()
  }

  function drawFace(c, kind, { color, plate, trim }, suit, level, i, down) {
    const metal = alloys[level]
    const skin = skins[i % skins.length]
    if (kind === 'hazmat') {
      oval(c, 0, 0, 12, 12.4, suit(-13, 13), ink, 2.8)
      slab(c, -5, -8, 18, 14, 6, skin, ink, 2.4)
      for (const x of [3, 8.6]) oval(c, x, -.6, 1.5, 2.2, ink)
      shape(c, 'M-2 -5Q3 -6.6 9 -5', null, '#ffffffd0', 2)
      slab(c, 0, 6, 12, 6, 2.5, '#39445f', ink, 2)
      if (metal) shape(c, 'M-9 -9Q0 -16 9 -9', null, metal.metal[1], 3)
      return
    }
    oval(c, 1, 1, 10.4, 10, skin, ink, 2.6)
    for (const x of [3.4, 8.4]) oval(c, x, 2, 1.5, 2.2, ink)
    if (kind === 'coat') {
      const hair = ['#5b3a22', '#e8e8f2', '#26223a', '#c9672e'][i % 4]
      shape(c, 'M-10 4Q-14 -13 1 -13Q13 -13 12 -4Q4 -4 0 -7Q-4 -2 -6 5Z', hair, ink, 2.6)
      slab(c, -2, -3.4, 14, 8, 3.6, color, ink, 2.2)
      shape(c, 'M1 0L4 -1.6M7.6 0L10 -1.6', null, '#ffffff', 1.8)
      if (metal) shape(c, 'M-8 -9Q1 -15 9 -9', null, metal.metal[1], 3)
      return
    }
    if (kind === 'scout') {
      shape(c, 'M-11 9Q-15 -14 0 -14Q12 -14 13 -3L6 -5Q-1 -6 -4 0Q-6 6 -3 11Z', suit(-14, 12), ink, 2.8)
      oval(c, 8, 1, 4.4, 4.6, '#0c2a48', ink, 2)
      oval(c, 8.6, .6, 2.6, 2.8, '#8ef7ff')
    } else {
      shape(c, 'M-12 1Q-13 -14 1 -14Q14 -14 14 -2L16 0H4L-4 0L-5 5H-11Z', suit(-15, 6), ink, 2.8)
      shape(c, 'M-7 -8Q-4 -11 1 -11', null, '#ffffffc0', 2.2)
      shape(c, 'M-4 3Q-2 10 5 11', null, plate, 2)
    }
    if (metal) shape(c, kind === 'scout' ? 'M-8 -10Q0 -16 9 -9' : 'M-9 -4Q1 -8 13 -4', null, metal.metal[1], 3)
    if (level === 5) shape(c, 'M-4 -14Q-14 -20 -13 -8Q-9 -12 -2 -12Z', '#ffd95e', ink, 2)
  }

  function drawHeld(c, holds, { color, plate, trim }) {
    const hand = (x, y) => oval(c, x, y, 4, 4, '#39445f', ink, 2)
    if (holds === 'belt') {
      slab(c, 2, -25, 17, 12, 2.5, '#66753f', ink, 2.6)
      shape(c, 'M6 -25V-29M10.5 -25V-29M15 -25V-29', null, '#ffd24c', 3)
      hand(3, -17)
    } else if (holds === 'shell') {
      shape(c, 'M4 -16V-29Q9 -39 14 -29V-16Z', gradient(c, -36, -14, '#ffd9a0', '#ff7a35', '#8f2518'), ink, 2.6)
      hand(5, -18)
      hand(14, -21)
    } else if (holds === 'missile') {
      c.save()
      c.translate(6, -20)
      c.rotate(-.9)
      slab(c, -14, -4.5, 26, 9, 2, '#e4ecfa', ink, 2.6)
      shape(c, 'M11 -5.5L22 0L11 5.5Z', '#ff3b52', ink, 2.4)
      shape(c, 'M-14 -4L-20 -8V8L-14 4Z', '#ff9ca6', ink, 2)
      c.restore()
      hand(6, -19)
    } else if (holds === 'glass') {
      slab(c, 9, -43, 13, 8, 2.5, '#24395f', ink, 2.4)
      oval(c, 22, -39, 3, 4, '#8ef7ff', ink, 1.8)
      shape(c, 'M4 -27L12 -35', null, ink, 7)
      shape(c, 'M4 -27L12 -35', null, color, 3.4)
      hand(13, -35)
    } else if (holds === 'flask') {
      softGlow(c, 13, -23, 14, color + 'c0')
      shape(c, 'M10 -33H16V-27L21 -15H5L10 -27Z', color, ink, 2.6)
      shape(c, 'M9 -20H17', null, '#ffffff', 2.4)
      hand(6, -20)
    } else {
      shape(c, 'M-2 -28L8 -21', null, ink, 7)
      shape(c, 'M-2 -28L8 -21', null, trim, 3.4)
      hand(9, -20)
    }
  }

  // Every gun points right with its grip at zero, and brings the hands that hold it.
  const weaponry = {
    rifle(c, { color }) {
      slab(c, -11, -3, 14, 7.5, 2, '#a8794f', ink, 2.2)
      slab(c, -2, -4, 25, 7.5, 2, '#dbe7fb', ink, 2.2)
      slab(c, 22, -2.6, 11, 4.8, 1.5, '#ffffff', ink, 2)
      shape(c, 'M2 0H18', null, color, 2.2)
    },
    gunner(c, { color }) {
      slab(c, -14, -3, 16, 8, 2.5, '#5c4636', ink, 2.6)
      slab(c, -3, -6, 28, 11, 3, steel(c), ink, 2.8)
      slab(c, 24, -3.5, 17, 6, 1.5, '#b9c9e4', ink, 2.4)
      oval(c, 7, 9, 8, 7, color, ink, 2.6)
      shape(c, 'M26 3L22 12M29 3L33 12', null, ink, 3)
      shape(c, 'M1 -1H20', null, color, 2.4)
    },
    nest(c, { color }, metal) {
      for (const y of [-6, 4]) {
        slab(c, 14, y - 2.5, 32, 6, 1.5, '#b9c9e4', ink, 2.4)
        slab(c, 39, y - 3.5, 7, 8, 1.5, metal, ink, 2)
      }
      slab(c, -10, -9, 28, 17, 4, steel(c), ink, 3)
      shape(c, 'M17 -18L25 -14V14L17 18Z', metal, ink, 2.8)
      oval(c, 2, 12, 9, 7, color, ink, 2.6)
    },
    minigun(c, { color }, metal) {
      for (const y of [-7.5, -2.5, 2.5, 7.5]) {
        shape(c, `M12 ${y}H44`, null, ink, 6)
        shape(c, `M12 ${y}H43`, null, '#dfeaff', 2.8)
      }
      for (const x of [18, 36]) slab(c, x, -12, 6.5, 24, 2.5, metal, ink, 2.4)
      slab(c, -10, -10, 25, 20, 6, gradient(c, -10, 10, '#ffe4a0', color, '#7c4428'), ink, 3)
      softGlow(c, 45, 0, 11, '#ff8c3390')
    },
    demolition(c, { color }) {
      slab(c, -13, -3, 14, 8, 2.5, '#5c4636', ink, 2.6)
      slab(c, 8, -7, 27, 14, 3, steel(c), ink, 3)
      oval(c, 6, 1, 10, 11, gradient(c, -10, 12, '#ffd0a0', color, '#7a2c1e'), ink, 3)
      for (const y of [-4, 5]) oval(c, 6, y, 2.6, 2.6, ink)
      oval(c, 35, 0, 3.6, 7.6, ink, color, 2)
    },
    mortar(c, { color }, metal) {
      shape(c, 'M8 -4L-2 21M14 -4L24 21', null, ink, 7)
      shape(c, 'M8 -4L-2 21M14 -4L24 21', null, '#9fb6d8', 3)
      c.save()
      c.translate(8, 18)
      c.rotate(.24)
      slab(c, -9.5, -38, 19, 39, 5, gradient(c, -38, 2, '#ebf7ff', '#7d92b8', '#2f3f66'), ink, 3)
      slab(c, -11, -22, 22, 7, 2, color, ink, 2.4)
      oval(c, 0, -38, 12, 6, metal, ink, 2.8)
      oval(c, 0, -38, 6.5, 3, '#2a0d10')
      c.restore()
    },
    rocket(c, { color }, metal) {
      shape(c, 'M-23 -7L-30 -11V9L-23 5Z', '#3b4a69', ink, 2.6)
      slab(c, -24, -8, 50, 14, 4, gradient(c, -8, 6, '#f2f7ff', '#8fa3c8', '#3c4c74'), ink, 2.8)
      for (const x of [-15, 16]) slab(c, x, -9.5, 6, 17, 2, metal, ink, 2.2)
      shape(c, 'M26 -9Q42 -8 45 -1Q42 6 26 7Z', gradient(c, -9, 7, '#ffb3ba', color, '#8f1430'), ink, 2.8)
    },
    marksman(c, { color }) {
      slab(c, -15, -2, 18, 8, 2.5, '#5c4636', ink, 2.6)
      slab(c, -2, -4, 28, 8, 2, steel(c), ink, 2.6)
      slab(c, 25, -2.5, 25, 4.8, 1.5, '#b9c9e4', ink, 2.2)
      slab(c, 0, -12, 17, 7, 2.5, '#24395f', ink, 2.4)
      oval(c, 17, -8.5, 3.4, 4, '#b8fcff', ink, 1.8)
      shape(c, 'M2 0H20', null, color, 2.2)
    },
    sniper(c, { color }, metal) {
      shape(c, 'M29 2L24 15M31 2L38 15', null, ink, 3.6)
      slab(c, -17, -3, 21, 10, 3, '#33566f', ink, 2.8)
      slab(c, -2, -5, 31, 10, 2.5, steel(c), ink, 2.8)
      slab(c, 28, -3, 25, 6, 1.5, '#b9c9e4', ink, 2.4)
      slab(c, 49, -5, 9, 10, 2, metal, ink, 2.4)
      slab(c, -2, -15, 24, 9, 3, metal, ink, 2.6)
      softGlow(c, 23, -10, 11, '#6ef3ffb0')
      oval(c, 23, -10.5, 4, 5.4, '#b8fcff', ink, 2)
      shape(c, 'M3 0H22', null, color, 2.6)
    },
    railgun(c, { color }, metal) {
      slab(c, -14, -9, 25, 18, 4, gradient(c, -9, 9, '#7f97d0', '#394f82', '#1c274d'), ink, 3)
      softGlow(c, 32, 0, 24, '#78f7ff90')
      shape(c, 'M8 0H50', null, '#7ef7ff', 6)
      shape(c, 'M8 0H49', null, '#ffffff', 2.6)
      for (const y of [-7.5, 7.5]) slab(c, 6, y - 3.5, 46, 7, 2, steel(c), ink, 2.6)
      for (const x of [16, 30, 44]) slab(c, x, -12, 5, 24, 2, metal, ink, 2.2)
      oval(c, -3, 0, 5, 5, '#e0feff', ink, 2)
    },
    chemical(c, { color }) {
      shape(c, 'M-12 10Q-4 14 2 4', null, ink, 6)
      shape(c, 'M-12 10Q-4 14 2 4', null, color, 2.8)
      slab(c, -5, -5, 27, 10, 3, steel(c), ink, 2.8)
      shape(c, 'M21 -5L33 -10V10L21 5Z', color, ink, 2.8)
      for (const [x, y, r] of [[39, -5, 3.4], [42, 3, 2.8]]) oval(c, x, y, r, r, '#d2ff96', ink, 1.6)
    },
    flame(c, { color }, metal) {
      shape(c, 'M-12 10Q-4 14 2 4', null, ink, 6.4)
      shape(c, 'M-12 10Q-4 14 2 4', null, '#ffbe6b', 3)
      softGlow(c, 42, 0, 18, '#ff7326c0')
      shape(c, 'M29 -8Q46 -13 56 0Q46 13 29 8Z', '#ff5a22', ink, 2.4)
      shape(c, 'M29 -4.5Q40 -7 46 0Q40 7 29 4.5Z', '#fff299')
      slab(c, -6, -6, 28, 12, 3, steel(c), ink, 2.8)
      slab(c, 20, -8, 12, 16, 3, metal, ink, 2.8)
      shape(c, 'M4 -6V6M12 -6V6', null, color, 2.6)
    },
    acid(c, { color }, metal) {
      slab(c, -6, -5, 32, 10, 3, steel(c), ink, 2.8)
      shape(c, 'M25 -6L36 -10V10L25 6Z', metal, ink, 2.6)
      oval(c, 8, -9, 10, 10, gradient(c, -19, 1, '#f0ffc8', color, '#1f7a2c'), ink, 2.8)
      oval(c, 5, -12, 2.8, 2.4, '#ffffff')
      softGlow(c, 42, 0, 12, '#6bff3da0')
      for (const [x, y, r] of [[42, 0, 4.4], [39, 9, 2.8]]) oval(c, x, y, r, r, '#a8ff5c', ink, 1.8)
    },
    science(c, { color }) {
      slab(c, -6, -5, 26, 10, 4, '#ffffff', ink, 2.8)
      shape(c, 'M2 0H15', null, color, 3)
      slab(c, 18, -8, 6, 16, 2.5, '#5d74b8', ink, 2.4)
      softGlow(c, 32, 0, 14, color + 'c0')
      shape(c, 'M23 0L31 -7L41 0L31 7Z', gradient(c, -7, 7, '#ffffff', color), ink, 2.4)
    },
    cryo(c, { color }, metal) {
      slab(c, -8, -6, 28, 12, 4, '#ffffff', ink, 2.8)
      slab(c, -4, -13, 16, 8, 3.5, color, ink, 2.4)
      slab(c, 18, -10, 7, 20, 2.5, metal, ink, 2.6)
      softGlow(c, 34, 0, 19, '#54eeffb0')
      for (const y of [-1, 1]) shape(c, `M24 ${y * 3}L38 ${y * 15}L34 ${y * 3}Z`, '#a6f8ff', ink, 2.2)
      shape(c, 'M23 -6L48 0L23 6Z', gradient(c, -6, 6, '#ffffff', '#1382d6'), ink, 2.6)
    },
    tesla(c, { color }, metal) {
      slab(c, -8, -6, 24, 12, 4, '#ffffff', ink, 2.8)
      shape(c, 'M12 0H30', null, ink, 9)
      shape(c, 'M12 0H30', null, '#8a6cc4', 4)
      for (const x of [15, 22]) slab(c, x, -9, 5, 18, 2, metal, ink, 2.2)
      softGlow(c, 36, 0, 24, '#c68affc0')
      oval(c, 36, 0, 10, 10, gradient(c, -10, 10, '#ffffff', color, '#4d2394'), ink, 2.8)
      shape(c, 'M38 -7L32 1H36L34 7L41 -1H37Z', '#ffffff')
    }
  }

  function drawGun(c, kind, id, level) {
    const look = UNITS[id]
    weaponry[kind](c, look, alloy(c, level, -14, 14))
    if (kind === 'mortar') return
    const glove = corps[id] === 'coat' ? '#8fd6ff' : corps[id] === 'hazmat' ? '#39445f' : '#f0cf9c'
    shape(c, 'M-9 4L0 5', null, ink, 8.4)
    shape(c, 'M-9 4L0 5', null, corps[id] === 'coat' ? '#eef4ff' : look.color, 4.4)
    oval(c, 1, 5, 4.4, 4.2, glove, ink, 2.2)
    oval(c, 15, 4.5, 4.4, 4.2, glove, ink, 2.2)
  }

  function drawCrew(c, id, level, platoon, side = 1, low = 0) {
    c.save()
    c.scale(side, 1)
    c.translate(0, low)
    for (const [i, one] of squad(id, level, platoon).crew.entries()) drawTrooper(c, one, id, level, i)
    c.restore()
    drawWall(c, level, platoon)
  }

  function drawGuns(c, id, level, platoon, angle) {
    for (const gun of squad(id, level, platoon).guns) {
      const { a, b, c: skewed, d, e, f } = gunFrame(gun, angle)
      c.save()
      c.transform(a, b, skewed, d, e, f)
      drawGun(c, gun.kind, id, level)
      c.restore()
    }
  }

  const squadSize = (level, platoon) => platoon ? [152, 128] : alloys[level] ? [156, 146] : [120, 116]

  const squadSprite = onceEach((id, level, platoon, side, pinned) => {
    const [w, h] = squadSize(level, platoon)
    return surface(w, h, c => {
      c.translate(w / 2, h / 2)
      drawBase(c, id, level, platoon)
      drawCrew(c, id, level, platoon, side, pinned ? duck : 0)
      if (!pinned) return
      c.globalCompositeOperation = 'source-atop'
      c.fillStyle = '#1a183878'
      c.fillRect(-w, -h, w * 2, h * 2)
    })
  })

  const gunSprite = onceEach((id, level, own) => trimmed(surface(180, 180, c => {
    c.translate(90, 90)
    drawGun(c, own ? id : 'rifle', id, level)
  }), 90))

  // A gun keeps only the box it fills around its grip.
  function trimmed(image, half) {
    const { width, height } = image
    const { data } = image.getContext('2d').getImageData(0, 0, width, height)
    let left = width, top = height, right = 0, bottom = 0
    for (let i = 3, at = 0; i < data.length; i += 4, at++) {
      if (data[i] < 10) continue
      const x = at % width, y = (at - x) / width
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
    const w = right - left + 1, h = bottom - top + 1
    const box = surface(w, h, c => c.drawImage(image, -left, -top), 1)
    const unit = half * 2 / width
    return { image: box, x: left * unit - half, y: top * unit - half, w: w * unit, h: h * unit }
  }

  const bead = once(() => surface(24, 24, c => {
    c.translate(12, 12)
    shape(c, 'M0 -10L7.6 0L0 10L-7.6 0Z', '#fff3b0', '#7a430f', 3)
  }))

  const silhouette = once(type => surface(100, 100, c => {
    c.drawImage(Art[type], 0, 0, 100, 100)
    c.globalCompositeOperation = 'source-in'
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 100, 100)
  }, 1))

  const flameFrames = 10
  const flames = once(frame => surface(64, 64, c => {
    const t = frame / flameFrames * Math.PI * 2
    c.translate(32, 42)
    softGlow(c, 0, -2, 25, '#ff6d2458')
    for (let i = -1; i <= 1; i++) {
      const x = i * 10 + Math.sin(t + i * 2.1) * 2.4
      const h = (i ? 13 : 19) + Math.cos(t + i) * 3.5
      shape(c, `M${x - 6} 4Q${x - 4} ${-h * .6} ${x} ${-h}Q${x + 4} ${-h * .6} ${x + 6} 4Z`, '#ff6d24d8', ink, 1.4)
      shape(c, `M${x - 3} 3Q${x} ${-h * .65} ${x + 3} 3Z`, '#ffe878')
    }
  }))

  const puffs = { smoke: ['#6b6883', '#b9b6cc'], steam: ['#b9c0d2', '#e8ecf5'], cloud: ['#4b2f35', '#8d5a4a'], fireball: ['#ff7a24', '#fff0a8'] }
  const puff = once(name => surface(64, 64, c => {
    const [dark, light] = puffs[name]
    for (const [x, y, size] of [[32, 32, 30], [22, 36, 19], [43, 35, 19], [30, 22, 19], [40, 44, 16]]) glow(c, x, y, size, dark + 'b0')
    if (name === 'smoke' || name === 'steam') for (const [x, y, size] of [[24, 35, 11], [38, 34, 12], [31, 26, 11]]) oval(c, x, y, size, size, light + '70')
    glow(c, 27, 24, 17, light + '90')
  }))

  function drawPuff(c, name, x, y, size) {
    c.drawImage(puff(name), x - size, y - size, size * 2, size * 2)
  }

  const cone = once(name => surface(128, 80, c => {
    const [hot, warm, edge] = name === 'fire' ? ['#fff6b8', '#ff9a2e', '#ff3d1c'] : ['#f0ffc0', '#a6f24a', '#3f9a34']
    const fill = (from, to, ...stops) => {
      const g = c.createLinearGradient(from, 0, to, 0)
      stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color))
      return g
    }
    shape(c, 'M0 40Q50 25 86 8Q92 18 108 12Q104 24 126 26Q114 34 128 41Q112 47 124 58Q106 55 108 70Q92 62 84 73Q50 55 0 40Z', fill(0, 128, warm, edge + 'e0', edge + '50'))
    shape(c, 'M0 40Q48 31 82 20Q86 32 104 32Q96 40 106 48Q88 48 82 61Q48 49 0 40Z', fill(0, 106, hot, warm, warm + '60'))
    shape(c, 'M0 40Q36 35 62 32Q58 40 64 47Q36 45 0 40Z', hot)
  }))

  const splat = once(() => surface(72, 72, c => {
    c.translate(36, 36)
    glow(c, 0, 0, 34, '#69ff3d70')
    shape(c, 'M-15 -4Q-20 -16 -7 -13Q-2 -27 5 -13Q17 -18 15 -5Q28 1 15 6Q17 19 5 13Q-1 25 -6 13Q-20 17 -15 5Q-27 0 -15 -4Z', '#5fe63a', '#1d5a22', 2)
    shape(c, 'M-8 -5Q-6 -11 2 -9Q-3 -7 -4 -2Z', '#e9ffd0')
    for (const [x, y, size] of [[-25, -14, 3.4], [23, -17, 2.6], [27, 13, 3.6], [-19, 23, 2.8], [8, 29, 2.4]]) oval(c, x, y, size, size, '#8dff52', '#1d5a22', 1.2)
  }))

  const icicles = once(() => surface(80, 80, c => {
    c.translate(40, 40)
    glow(c, 0, 0, 36, '#54eeff80')
    for (let i = 0; i < 7; i++) {
      shape(c, i % 2 ? 'M-3.5 -9L0 -27L3.5 -9L0 -5Z' : 'M-4.5 -10L0 -37L4.5 -10L0 -5Z', i % 2 ? '#a9f3ff' : '#f2ffff', '#1b64a6', 1.3)
      c.rotate(Math.PI * 2 / 7)
    }
  }))

  const mushroom = once(() => surface(280, 300, c => {
    c.translate(140, 0)
    const cap = [[-78, 104, 46], [78, 104, 46], [-44, 66, 50], [44, 66, 50], [0, 52, 48], [0, 100, 58]]
    const skirt = [[-50, 262, 25], [50, 262, 25], [-20, 270, 26], [20, 270, 26]]
    const stem = 'M-34 270Q-15 210 -27 130H27Q15 210 34 270Z'
    for (const [x, y, size] of [...skirt, ...cap]) oval(c, x, y, size + 4, size + 4, ink)
    shape(c, stem, ink, ink, 8)
    const fire = gradient(c, 10, 290, '#ffe9b0', '#ff9b45', '#b83c2c', '#ff8a3c', '#fff0b0')
    for (const [x, y, size] of skirt) oval(c, x, y, size, size, '#b5553a')
    shape(c, stem, fire)
    for (const [x, y, size] of cap) {
      oval(c, x, y, size, size, gradient(c, y - size, y + size, '#ffd98c', '#e8693a', '#7c2436'))
      const edge = new Path2D()
      edge.arc(x, y, size - 9, Math.PI * 1.12, Math.PI * 1.55)
      shape(c, edge, null, '#fff3cc', 4.5)
    }
    oval(c, 0, 138, 60, 13, '#58182c', '#ffb15c', 3)
    shape(c, 'M-10 262Q-2 210 -9 156M9 256Q3 214 8 156', null, '#fff0b8', 4)
  }))

  const jet = once(shadow => surface(76, 60, c => {
    c.translate(38, 30)
    const body = shadow ? '#04071499' : gradient(c, -26, 26, '#8fa6cc', '#f2f7ff', '#8fa6cc')
    const edge = shadow ? null : ink
    shape(c, 'M34 0L12 -5L-4 -26H-14L-7 -5L-22 -4L-31 -14H-36L-31 0L-36 14H-31L-22 4L-7 5L-14 26H-4L12 5Z', body, edge, 2.4)
    if (!shadow) shape(c, 'M22 0L10 -2.6V2.6Z', '#4fefff')
  }))

  const skull = once(() => surface(52, 52, c => {
    c.translate(26, 25)
    oval(c, 0, 0, 23, 23, '#2a0a18ee', '#ff4e63', 3)
    shape(c, 'M-13 -3Q-13 -16 0 -16Q13 -16 13 -3Q13 3 8 6V13H-8V6Q-13 3 -13 -3Z', '#fff4ee', ink, 2)
    mirrored(c, () => oval(c, 5.4, -2, 3.8, 4.3, ink))
    shape(c, 'M0 3L-2 7H2ZM-3.6 9V13M0 9V13M3.6 9V13', ink, ink, 1.4)
  }))

  const crossfireMark = once(() => surface(24, 24, c => {
    c.translate(12, 12)
    oval(c, 0, 0, 10, 10, '#2e1206e6', warmAmber, 1.8)
    shape(c, 'M-5 -5L5 5M5 -5L-5 5', null, '#ffe39d', 2.6)
  }))

  const scorch = once(() => surface(120, 84, c => {
    c.translate(60, 44)
    c.scale(1, .66)
    glow(c, 0, 0, 56, '#0a0710f0')
    glow(c, 0, 0, 38, '#0a0710f0')
    for (let i = 0; i < 9; i++) {
      c.rotate(.7)
      shape(c, 'M8 0L46 -3L52 1L44 4Z', '#0c0912a0')
    }
    shape(c, 'M-18 8L-6 -2L4 6L18 -6M-8 -16L2 -8L14 -18', null, '#ff6a2ad0', 2.4)
  }))

  const crownPath = 'M-32 16L-40 -16L-21 -3L0 -28L21 -3L40 -16L32 16Z'
  const crown = once(() => surface(108, 80, c => {
    c.translate(54, 46)
    glow(c, 0, -4, 44, '#ffc53d80')
    shape(c, crownPath, alloy(c, 5, -28, 18), ink, 4)
    shape(c, 'M-32 16H32V23H-32Z', alloy(c, 5, 14, 26), ink, 3.4)
    for (const [x, y] of [[-40, -17], [0, -30], [40, -17]]) oval(c, x, y, 5, 5, '#c68aff', ink, 2.2)
    shape(c, 'M0 -8L7 3L0 13L-7 3Z', '#c68aff', ink, 2)
  }))

  const rays = once(color => surface(256, 256, c => {
    c.translate(128, 128)
    const fade = c.createRadialGradient(0, 0, 10, 0, 0, 126)
    fade.addColorStop(0, color + 'c0')
    fade.addColorStop(1, color + '00')
    for (let i = 0; i < 12; i++) {
      shape(c, i % 2 ? 'M0 0L-11 -126H11Z' : 'M0 0L-19 -126H19Z', fade)
      c.rotate(Math.PI / 6)
    }
  }, 1))

  const beam = once(color => surface(64, 256, c => {
    c.fillStyle = gradient(c, 0, 256, color + '00', color + '50', color + '90', color + 'd0', color + '00')
    c.fillRect(0, 0, 64, 256)
    c.globalCompositeOperation = 'destination-in'
    const sides = c.createLinearGradient(0, 0, 64, 0)
    for (const [at, shade] of [[0, '#0000'], [.3, '#000'], [.7, '#000'], [1, '#0000']]) sides.addColorStop(at, shade)
    c.fillStyle = sides
    c.fillRect(0, 0, 64, 256)
  }, 1))

  const tractor = once(() => surface(320, 200, c => {
    const fade = gradient(c, 0, 200, '#d8fdffe8', '#6ef3ff90', '#6ef3ff50', '#6ef3ff00')
    shape(c, 'M112 0H208L316 200H4Z', fade)
    shape(c, 'M130 0H190L236 200H84Z', gradient(c, 0, 200, '#ffffff80', '#6ef3ff40', '#6ef3ff00'))
  }, 1))

  const searchlights = once(() => surface(220, 220, c => {
    c.translate(110, 110)
    const fade = c.createRadialGradient(0, 0, 14, 0, 0, 108)
    fade.addColorStop(0, '#8df0ffb8')
    fade.addColorStop(1, '#8df0ff00')
    for (let i = 0; i < 3; i++) {
      shape(c, 'M0 0L-24 -105Q0 -112 24 -105Z', fade)
      c.rotate(Math.PI * 2 / 3)
    }
  }, 1))

  const molten = once(() => surface(150, 110, c => {
    c.translate(75, 55)
    c.scale(1, .7)
    glow(c, 0, 0, 74, '#ff5a1e90')
    const cracks = 'M-14 0L-34 -14L-46 -9L-66 -22M-34 -14L-38 -34M10 -8L22 -30L18 -44L32 -62M22 -30L42 -36M14 6L38 14L48 6L68 14M38 14L44 34M-6 10L-14 34L-30 42L-32 60M-14 34L4 50'
    shape(c, cracks, null, '#1a0508', 9)
    shape(c, cracks, null, '#ff6a24', 4.6)
    shape(c, cracks, null, '#ffe9a0', 1.6)
  }))

  // The belly of a ship too big for the map.
  const shadowShip = once(() => surface(480, 190, c => {
    c.translate(240, 80)
    oval(c, 0, 6, 232, 66, '#060714e0')
    oval(c, 0, 0, 228, 62, gradient(c, -62, 62, '#33447c', '#171b40', '#0a0c22'), ink, 5)
    oval(c, 0, 0, 228, 62, null, '#6ef3ff', 2.4)
    oval(c, 0, 5, 172, 44, gradient(c, -40, 50, '#1b2250', '#0b0e28'), '#5a6cb0', 2.4)
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8 + .2
      shape(c, `M${Math.cos(a) * 118} ${8 + Math.sin(a) * 30}L${Math.cos(a) * 168} ${5 + Math.sin(a) * 43}`, null, '#5a6cb080', 2.4)
    }
    glow(c, 0, 12, 110, '#6ef3ff90')
    oval(c, 0, 10, 98, 25, '#0d3850', '#6ef3ff', 4)
    oval(c, 0, 12, 72, 16, '#b8fbff', '#ffffff', 3)
  }, 1.5))

  const looming = once(() => surface(256, 256, c => {
    c.drawImage(Art.titan, 0, 0, 256, 256)
    c.globalCompositeOperation = 'source-atop'
    c.fillStyle = '#1a0208a8'
    c.fillRect(0, 0, 256, 256)
    c.globalCompositeOperation = 'source-over'
    for (const x of [-34, 34]) glow(c, 128 + x, 116, 24, '#ffb04a')
    glow(c, 128, 126, 44, '#ff5a1ec0')
    oval(c, 128, 126, 21, 23, '#ffe28a', '#ff5a1e', 4)
    oval(c, 128, 126, 6, 20, ink)
  }, 1))

  // Every ship breaks along the same jagged wedges, tinted by what killed it.
  const wreckage = once(key => {
    const [type, cause] = key.split(':')
    const { parts, tint } = wrecks[cause]
    const edge = j => {
      const a = (j % parts) * Math.PI * 2 / parts + .5
      return [[50 + Math.cos(a + .16) * 24, 50 + Math.sin(a + .16) * 24], [50 + Math.cos(a) * 72, 50 + Math.sin(a) * 72]]
    }
    return Array.from({ length: parts }, (_, i) => {
      const [near, far] = edge(i), [nextNear, nextFar] = edge(i + 1)
      const outline = [[50, 50], near, far, nextFar, nextNear]
      const span = axis => {
        const along = outline.map(point => Math.max(4, Math.min(96, point[axis])))
        const from = Math.floor(Math.min(...along))
        return [from, Math.ceil(Math.max(...along)) - from]
      }
      const [x, w] = span(0), [y, h] = span(1)
      const image = surface(w, h, c => {
        c.translate(-x, -y)
        c.beginPath()
        for (const point of outline) c.lineTo(...point)
        c.closePath()
        c.clip()
        c.drawImage(Art[type], 0, 0, 100, 100)
        if (!tint) return
        c.globalCompositeOperation = 'source-atop'
        c.fillStyle = tint
        c.fillRect(0, 0, 100, 100)
      }, 1)
      return { image, x: x - 50, y: y - 50, w, h }
    })
  })

  function drawHeroIcon(c) {
    c.translate(48, 52)
    glow(c, 0, -6, 44, '#ffd35c58')
    oval(c, 0, 28, 28, 9, '#060a1cb8', gold, 2.2)
    shape(c, 'M-22 25L-19 -6Q0 -13 19 -6L22 25Q0 33 -22 25Z', gradient(c, -13, 30, '#e8f4ff', '#7f9ac4', '#263a63'), ink, 3.2)
    shape(c, 'M-14 6H14', null, gold, 4)
    for (const y of [-2, 4]) shape(c, 'M-15 ' + y + 'l5 3.5l5 -3.5', null, gold, 2.6)
    oval(c, 0, -20, 17, 16, gradient(c, -36, -4, '#f0f8ff', '#7b96c4', '#24365e'), ink, 3.2)
    shape(c, 'M-10 -25H13Q16 -19 11 -13H-8Q-13 -19 -10 -25Z', gradient(c, -25, -13, '#f0ffff', '#4cefff'), ink, 2.2)
    shape(c, 'M-11 -32Q0 -40 11 -32', null, gold, 3.8)
    star(c, 0, -34, 6.2, '#fff3a8', ink, 1.6)
    c.save()
    c.translate(4, 12)
    c.rotate(-0.34)
    slab(c, -12, -5, 42, 10, 3, steel(c), ink, 2.8)
    shape(c, 'M-4 0H21', null, gold, 2.8)
    c.restore()
  }

  function drawUfoIcon(c) {
    c.translate(48, 50)
    const saucer = getSharedSprites().saucer
    c.drawImage(saucer, -47, -29, 94, 58)
    for (const lx of [-24, -12, 0, 12, 24]) {
      const ly = 7 - (lx * lx) / 140
      oval(c, lx, ly, 2.7, 2.2, lx === 0 ? '#fff6b0' : '#74f5ff', ink, 1.2)
    }
  }

  const heroIcon = once(id => surface(96, 96, id === 'hero' ? drawHeroIcon : drawUfoIcon))

  const squadIcon = onceEach((id, level, platoon) => surface(96, 96, c => {
    const size = platoon ? .72 : level > 3 ? .7 : level > 2 ? .82 : .86
    c.translate(platoon || level > 3 ? 48 : level > 2 ? 45 : 47, platoon ? 50 : level > 3 ? 53 : 51)
    c.scale(size, size)
    drawBase(c, id, level, platoon)
    drawCrew(c, id, level, platoon)
    drawGuns(c, id, level, platoon, -.38)
  }))

  function icon(id, { platoon = false, level = Forces.units[id]?.level } = {}) {
    const master = Forces.units[id] ? squadIcon(id, platoon ? 2 : level, +platoon) : heroIcon(id)
    const copy = document.createElement('canvas')
    copy.width = master.width
    copy.height = master.height
    copy.getContext('2d').drawImage(master, 0, 0)
    copy.setAttribute('aria-hidden', 'true')
    return copy
  }

  function field(canvas) {
    const pose = { stride: 0, facing: -1, aim: 0, hold: 0, flash: 0 }
    const sparks = []
    const volleys = []
    const aims = []
    const turned = []
    const wounds = new WeakMap()
    const trails = new WeakMap()
    const pins = new WeakMap()
    const scorched = new Map()
    const layer = document.createElement('canvas')
    let batches = new Map()
    let view
    let earned = null
    let lastCall = -Infinity
    let heroFade = 1
    let clock = null
    let mode, rules
    let time = 0
    let sway = 0
    let unitsPerPixel = 1
    let zoom = 1
    let grain = 1
    let look = SiegeView.wide
    let sector = 'vega'
    let map = Game.sector({ sector })
    let bounds = { left: 0, top: 0, right: look.width, bottom: look.height }
    let ufoHp = null
    let lastTech
    let ufoFlash = 0
    let ufoJolt = 0

    const base = battlefield(canvas, {
      rules: () => rules,
      beforePads: drawGround,
      drawTower,
      afterEnemies: drawFront,
      sector: () => map
    })
    base.setMap(sector)
    const pen = canvas.getContext('2d')

    function useRules(run) {
      if (mode === run.mode) return
      mode = run.mode
      rules = Forces.rules(mode)
    }

    function textSize(size, minCss) {
      return Math.max(size, minCss * unitsPerPixel)
    }

    function drawLabel(c, text, x, y, color, size = 14, minCss = 11.5) {
      const px = textSize(size, minCss)
      c.save()
      c.font = '800 ' + px + 'px Oxanium, sans-serif'
      c.textAlign = 'center'
      const half = c.measureText(text).width / 2
      const cx = Math.max(bounds.left + half + 10, Math.min(bounds.right - half - 10, x))
      const cy = Math.max(bounds.top + px + 6, Math.min(bounds.bottom - 8, y))
      c.lineWidth = Math.min(5, 3.8 * zoom)
      c.strokeStyle = ink
      c.strokeText(text, cx, cy)
      c.fillStyle = color
      c.fillText(text, cx, cy)
      c.restore()
    }

    function drawPill(c, text, x, y, bg, border, fg, size = 12, minCss = 10.2) {
      const px = textSize(size, minCss)
      c.save()
      c.font = '800 ' + px + 'px Oxanium, sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      const w = c.measureText(text).width + px * 1.1
      const h = px * 1.55
      const cx = Math.max(bounds.left + w / 2 + 8, Math.min(bounds.right - w / 2 - 8, x))
      const cy = Math.max(bounds.top + h / 2 + 6, Math.min(bounds.bottom - 6 - h / 2, y))
      slab(c, cx - w / 2, cy - h / 2, w, h, h / 2, bg, border, 2)
      c.fillStyle = fg
      c.fillText(text, cx, cy + .5)
      c.restore()
    }

    function drawSkyCorridor(c, { status }) {
      const incoming = status === 'incoming'
      const arc = new Path2D()
      for (let i = 0; i <= 20; i++) {
        const { x, y } = Mothership.position(i / 20)
        arc.lineTo(...look.point(x, y))
      }
      c.save()
      c.globalAlpha = incoming ? .55 : .36
      c.setLineDash([10, 9])
      c.lineDashOffset = sway * 24
      shape(c, arc, null, incoming ? gold : cyan, 2.2)
      c.restore()
    }

    function drawWaypoint(c, x, y, color, labelText, faint = false) {
      const bounce = faint ? 0 : Math.abs(Math.sin(sway * 5)) * 4.5
      c.save()
      if (faint) c.globalAlpha = .72
      oval(c, x, y, 15, 6, color + '24', color, 2.2 * Math.min(1.3, zoom))
      oval(c, x, y, 5, 2.4, color)
      shape(c, 'M' + (x - 7) + ' ' + (y - 20 - bounce) + 'L' + x + ' ' + (y - 10 - bounce) + 'L' + (x + 7) + ' ' + (y - 20 - bounce),
        null, color, 3 * Math.min(1.3, zoom))
      if (labelText) drawPill(c, labelText, x, y - 33 - bounce, '#0b1530e0', color, color, 10.5)
      c.restore()
    }

    // Each layer of shots shares one path per weapon family, so a full board costs a handful of strokes.
    const power = { 4: 1.3, 5: 1.65 }
    const volleyArt = {
      tracer(c, { items, color, power }, t) {
        const tail = Math.min(.9, .1 + t)
        c.beginPath()
        for (const { from, x, y } of items) {
          c.moveTo(from.x + (x - from.x) * tail, from.y + (y - from.y) * tail)
          c.lineTo(x, y)
        }
        stroke(c, color + 'a0', (5 - 3 * t) * zoom * power)
        stroke(c, '#fffbe0', 1.8 * zoom * power)
        for (const { from, x, y } of items) {
          if (t < .4) softGlow(c, from.x, from.y, 13 * power, color + 'c0')
          softGlow(c, x, y, (13 - 5 * t) * power, '#fff3b0d0')
        }
      },
      precise(c, { items, color, power }, t) {
        lines(c, items)
        stroke(c, color + '80', (6 * (1 - t) + 1) * zoom * power)
        stroke(c, t < .35 ? '#ffffff' : color, (2 * (1 - t) + .6) * zoom * power)
        for (const { from, x, y } of items) {
          if (t < .3) softGlow(c, from.x, from.y, 22 * power, color + 'd0')
          softGlow(c, x, y, 19 * (1 - t) * power, '#e0fcffe0')
        }
      },
      rail(c, { items, color, power }, t) {
        lines(c, items)
        stroke(c, color + '70', (15 * (1 - t) + 1) * zoom * power)
        stroke(c, '#ffffff', (4.5 * (1 - t) + .6) * zoom * power)
        c.beginPath()
        for (const { from, x, y } of items) {
          const dx = x - from.x, dy = y - from.y, length = Math.hypot(dx, dy) || 1
          for (let i = 0; i <= 18; i++) {
            const swing = Math.sin(i * 1.7) * (4 + 13 * t)
            const px = from.x + dx * i / 18 - dy / length * swing, py = from.y + dy * i / 18 + dx / length * swing
            if (i) c.lineTo(px, py)
            else c.moveTo(px, py)
          }
        }
        stroke(c, '#ffe47a', 1.8 * zoom * power)
        for (const { x, y } of items) softGlow(c, x, y, 34 * (1 - t) * power, '#c8fbffe0')
      },
      lob(c, { items, power }, t) {
        for (const { from, x, y, radius } of items) {
          const lift = 34 + Math.hypot(x - from.x, y - from.y) * .32
          for (let i = 1; i < 7; i++) {
            const p = i / 6.6
            drawPuff(c, 'steam', from.x + (x - from.x) * p, from.y + (y - from.y) * p - lift * 4 * p * (1 - p) - 7 * t, (5 + 7 * t + 2 * (i % 2)) * power)
          }
          const r = radius * Math.min(1, .35 + Math.sqrt(t))
          c.drawImage(puff('fireball'), x - r * .8, y - r * .42, r * 1.6, r * .84)
          oval(c, x, y, r, r * .5, '#ff91482e', '#ffd9a0', (4.5 * (1 - t) + .5) * power)
          for (let i = 0; i < 3; i++) {
            const a = i * 2.1 + .4
            drawPuff(c, 'smoke', x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .38 - 9 * t, 8 + 9 * t)
          }
        }
      },
      rocket(c, { items, power }, t) {
        lines(c, items, Math.min(.92, .45 + t))
        stroke(c, '#ff9a59', (5 * (1 - t) * zoom + .5) * power)
        for (const { from, x, y, radius } of items) {
          for (let i = 1; i < 9; i++) {
            const p = i / 9
            drawPuff(c, 'steam', from.x + (x - from.x) * p, from.y + (y - from.y) * p + Math.sin(i * 2) * 4 * t, (4 + 9 * t * (1.3 - p)) * power)
          }
          const r = radius * Math.min(1, .4 + Math.sqrt(t))
          c.drawImage(puff('fireball'), x - r * .8, y - r * .8, r * 1.6, r * 1.6)
          oval(c, x, y, r, r, null, '#ffd0a0', (5 * (1 - t) + .5) * power)
        }
      },
      fire: (c, { items, power }, t) => sprayed(c, items, t, 'fire', .72 * power),
      spray: (c, { items }, t) => sprayed(c, items, t, 'spray', .46),
      acid(c, { items, color, power }, t) {
        c.beginPath()
        for (const { from, x, y } of items) {
          c.moveTo(from.x, from.y)
          c.quadraticCurveTo((from.x + x) / 2, (from.y + y) / 2 - 26, x, y)
        }
        c.setLineDash([13 * (1 - t) + 2, 6 + 9 * t])
        stroke(c, '#1d5a22', 7 * (1 - t) * zoom * power)
        stroke(c, color, 4.4 * (1 - t) * zoom * power)
        c.setLineDash([])
        for (const { x, y } of items) {
          const size = (58 + 26 * Math.min(1, t * 4)) * Math.sqrt(power)
          c.drawImage(splat(0), x - size / 2, y - size / 2 + 8 * t, size, size)
        }
      },
      frost(c, { items, color, power }, t) {
        lines(c, items)
        stroke(c, color + '70', (6 * (1 - t) + 1) * zoom * power)
        stroke(c, '#f2ffff', 1.5 * zoom * power)
        for (const { x, y, radius } of items) {
          const size = (46 + 34 * t) * Math.sqrt(power)
          c.save()
          c.translate(x, y)
          c.rotate(x + t * .5)
          c.drawImage(icicles(0), -size / 2, -size / 2, size, size)
          c.restore()
          if (radius) oval(c, x, y, radius * (.55 + .45 * t), radius * (.55 + .45 * t), '#54eeff14', '#9cf5ff', (2.5 * (1 - t) + .4) * power)
        }
      },
      bolt(c, { items, color, power }, t) {
        const beat = Math.floor(t * 5)
        c.beginPath()
        for (const { from, x, y } of items) {
          c.moveTo(from.x, from.y)
          for (let i = 1; i < 8; i++) {
            c.lineTo(from.x + (x - from.x) * i / 8 + Math.sin(i * 9 + beat * 5) * 8, from.y + (y - from.y) * i / 8 + Math.cos(i * 7 + beat * 4) * 8)
          }
          c.lineTo(x, y)
        }
        stroke(c, color + '80', (8 * (1 - t) + 2) * power)
        stroke(c, '#ffffff', 2 * power)
        for (const { x, y } of items) softGlow(c, x, y, 24 * power, color)
      }
    }
    const trailSeconds = { tracer: .15, precise: .4, rail: .5, lob: .55, rocket: .45, fire: .32, spray: .32, acid: .55, frost: .32, bolt: .2 }

    function stroke(c, color, width) {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }

    function lines(c, items, tail = 0) {
      c.beginPath()
      for (const { from, x, y } of items) {
        c.moveTo(from.x + (x - from.x) * tail, from.y + (y - from.y) * tail)
        c.lineTo(x, y)
      }
    }

    function sprayed(c, items, t, name, spread) {
      for (const { from, x, y, radius } of items) {
        const dx = x - from.x, dy = y - from.y, length = Math.hypot(dx, dy) + 22
        const w = Math.max(40, length * spread) * (.75 + .5 * t)
        c.save()
        c.translate(from.x, from.y)
        c.rotate(Math.atan2(dy, dx))
        c.drawImage(cone(name), 0, -w / 2, length, w)
        c.restore()
        softGlow(c, x, y, radius * (.7 + .3 * t), name === 'fire' ? '#ff6d2470' : '#8dff4460')
      }
    }

    function drawVolleys(c, step) {
      batches = new Map()
      let keep = 0
      for (const volley of volleys) {
        volley.age += step
        if (volley.age >= volley.seconds) continue
        volleys[keep++] = volley
        const t = volley.age / volley.seconds
        c.globalAlpha = 1 - t * t
        volleyArt[volley.family](c, volley, reducedMotion.matches ? .3 : t)
      }
      volleys.length = keep
      c.globalAlpha = 1
    }

    function addShot({ pad, x, y, from, radius }, { game }) {
      const tower = game.towers[pad]
      if (!tower) return
      const { unit, level } = tower
      const [px, py] = map.pads[pad]
      const angle = Math.atan2(y - py + 6, x - px)
      const { guns } = squad(unit, level, tower.platoon)
      const turn = ((aims[pad]?.turn ?? -1) + 1) % guns.length
      aims[pad] = { angle, time, turn }
      const muzzle = muzzleOf(guns[turn], angle), size = towerScale[sector]
      const start = from || { x: px + muzzle.x * size, y: py + muzzle.y * size }
      const batch = unit + level
      if (!batches.has(batch)) {
        const family = weapon(unit)
        const volley = { family, color: UNITS[unit].color, power: power[level] || 1, seconds: trailSeconds[family], age: 0, items: [] }
        batches.set(batch, volley)
        volleys.push(volley)
        if (volleys.length > 90) volleys.shift()
      }
      batches.get(batch).items.push({ from: start, x, y, radius: radius || 40 * (unit === 'science' ? 0 : 1) })
    }

    // Half a second of kills shares one number, so gold and merit never stack into an unreadable pile.
    function addKill({ type, x, y, merit }) {
      if (!earned || earned.age >= .5 || !sparks.includes(earned)) earned = addSpark({ kind: 'earned', x, y: y - 26, gold: 0, merit: 0, duration: 1.15 })
      earned.gold += rules.enemies[type].gold
      if (merit) earned.merit++
    }

    function addDeath(event, cause, { game }, strike) {
      const { type, x, y, nuke } = event
      const size = sizeOf(event)
      if ((rules.enemies[type].barrier || event.chief) && !nuke) {
        addSpark({ kind: 'bossFall', type, x, y, size, duration: 1.8, real: true })
        shake(7, 520)
      } else {
        const blast = nuke && sparks.findLast(spark => spark.kind === 'nuke')
        const delay = blast && !reducedMotion.matches ? .06 + Math.hypot(x - blast.x, y - blast.y) / 950 : 0
        addSpark({ kind: 'wreck', type, x, y, size, cause, duration: wrecks[cause].seconds, delay, real: !!nuke })
      }
      if (nuke) return
      addKill(strike ? { ...event, x: strike.x, y: strike.y + 66 } : event)
      const [bx, by] = map.paths[0].at(-1)
      if (Math.hypot(x - bx, y - by) > 115 || time - lastCall < 4) return
      lastCall = time
      addSpark({ kind: 'closeCall', x: bx - 26, y: by - 100, duration: 1.2 })
    }

    function shake(pixels, ms) {
      if (reducedMotion.matches || !canvas.animate) return
      const swings = Math.max(4, Math.round(ms / 45))
      canvas.animate(Array.from({ length: swings + 1 }, (_, i) => {
        const fade = pixels * (1 - i / swings)
        const cover = 1 + 2 * fade / canvas.clientHeight
        return { transform: `scale(${cover.toFixed(4)}) translate(${(Math.sin(i * 2.4) * fade).toFixed(1)}px,${(Math.cos(i * 3.1) * fade).toFixed(1)}px)` }
      }), ms)
    }

    const isMothership = ({ type, might }) => type === 'boss' && !(might < 1)
    const sizeOf = enemy => (shipSizes[enemy.type] ?? 49) * (isMothership(enemy) ? 1.35 : enemy.chief ? 1.6 : 1)

    // A mini-boss is its ship drawn large over the small picture, with a crown and a halo in its own color.
    function drawChief(c, enemy, now, stamp) {
      const { x, y, chief, type, hp, maxHp } = enemy
      const { color } = Forces.chiefs[chief], size = sizeOf(enemy)
      const top = y - size * .5
      softGlow(c, x, y, size * .72, color + '90')
      stamp(Art[type], x, y - 5 + Math.sin(now * 3 + x * .04) * 2, size)
      c.drawImage(crown(0), x - 15, top - 22, 30, 22)
      c.fillStyle = ink
      c.fillRect(x - 28, top - 32, 56, 8)
      c.fillStyle = color
      c.fillRect(x - 26, top - 30, 52 * Math.max(0, hp) / maxHp, 4)
    }

    // It shares its type, and so its small picture, with the captains. This covers that picture and stays under the bars.
    function drawMothership(c, enemy, now, stamp) {
      const { x, y, barrier } = enemy
      stamp(Art.boss, x, y - 5 + Math.sin(now * 3 + x * .04) * 2, sizeOf(enemy))
      if (!barrier) return
      c.beginPath()
      c.ellipse(x, y - 4, 68, 60, 0, -.3 * Math.PI, 1.3 * Math.PI)
      stroke(c, '#5ceeff', 3)
    }

    // The regent's guards circle it, so half of them pass behind the ship.
    function drawGuards(c, { x, y }, front) {
      for (let i = 0; i < 5; i++) {
        const a = sway * 1.3 + i * Math.PI * 2 / 5
        if (Math.sin(a) > 0 !== front) continue
        const gx = x + Math.cos(a) * 66, gy = y + 6 + Math.sin(a) * 26
        softGlow(c, gx, gy, 15, '#ffc53da0')
        shape(c, `M${gx} ${gy - 8}L${gx + 7} ${gy}L${gx} ${gy + 9}L${gx - 7} ${gy}Z`, '#ffd95e', ink, 2)
        oval(c, gx, gy, 2.4, 2.4, '#7a2fd0')
      }
    }

    function trailOf(enemy) {
      const { x, y } = enemy
      if (!trails.has(enemy)) trails.set(enemy, [{ x, y }])
      const trail = trails.get(enemy)
      const moved = Math.hypot(x - trail[0].x, y - trail[0].y)
      if (moved > 90) trail.length = 0
      if (moved > 20) trail.unshift({ x, y })
      if (trail.length > 8) trail.pop()
      return trail
    }

    // What a boss does to the ground and the air for as long as it is on the field. The space above it belongs to its bars.
    const signatures = {
      mothership: {
        under(c, { x, y }) {
          c.save()
          c.translate(x, y + 6)
          c.scale(1, .78)
          c.rotate(sway * .8)
          c.drawImage(searchlights(0), -122, -122, 244, 244)
          c.restore()
        },
        over(c, { x, y }) {
          const lit = Math.floor(sway * 7) % 5
          for (let i = 0; i < 5; i++) {
            const lx = x + (i - 2) * 19, ly = y + 32 - (i - 2) ** 2 * 2.4
            if (i === lit) softGlow(c, lx, ly, 13, '#8df0ff')
            oval(c, lx, ly, 3.4, 3, i === lit ? '#ffffff' : '#35bfe0', ink, 1.4)
          }
        }
      },
      regent: {
        under(c, enemy) {
          const { x, y } = enemy
          const r = 74 + 3 * Math.sin(sway * 3)
          c.drawImage(rays('#ffd35c'), x - r * 1.5, y + 8 - r * 1.1, r * 3, r * 2.2)
          oval(c, x, y + 8, r, r * .56, null, '#ffd95e', 2.6 * Math.min(1.35, zoom))
          drawGuards(c, enemy, false)
        },
        over: (c, enemy) => drawGuards(c, enemy, true)
      },
      titan: {
        under(c, enemy) {
          const { x, y } = enemy
          const beat = .5 + .5 * Math.sin(sway * 5)
          for (const [i, spot] of trailOf(enemy).entries()) softGlow(c, spot.x, spot.y + 8, 42 - i * 3.6, i < 4 ? '#ff5a1eb0' : '#ff5a1e60')
          const w = 196 + 8 * beat
          c.drawImage(molten(0), x - w / 2, y + 12 - w * .366, w, w * .733)
        },
        over(c, { x, y }) {
          for (let i = 0; i < 7; i++) {
            const p = reducedMotion.matches ? .3 : (sway * .8 + i * .29) % 1
            const size = 5.5 * (1 - p) + 1.5
            c.fillStyle = i % 2 ? '#ffe28a' : '#ff7a32'
            c.fillRect(x + (i % 2 ? 1 : -1) * (26 + i * 5) + Math.sin(p * 6 + i) * 5 - size / 2, y + 40 - p * 62, size, size)
          }
        }
      }
    }

    const signatureOf = enemy => signatures[isMothership(enemy) ? 'mothership' : enemy.type]

    function drawDanger(c, state) {
      let near = Infinity
      for (const { remaining } of state.enemies) if (remaining < near) near = remaining
      if (near > 240) return
      const [x, y] = map.paths[0].at(-1)
      const level = 1 - near / 240
      const beat = reducedMotion.matches ? .7 : .5 + .5 * Math.sin(sway * (6 + 5 * level))
      c.save()
      c.globalAlpha = .35 + .5 * level
      softGlow(c, x, y, 74 + 20 * beat, '#ff3d5fd0')
      oval(c, x, y, 50 + 9 * beat, 50 + 9 * beat, null, '#ff7088', (2 + 2.5 * beat) * Math.min(1.35, zoom))
      c.restore()
    }

    function drawScorched(c, state) {
      for (const [pad, wave] of scorched) {
        if (state.towers[pad] || state.wave > wave) {
          scorched.delete(pad)
          continue
        }
        const [x, y] = map.pads[pad]
        c.drawImage(scorch(0), x - 60, y - 40, 120, 84)
        softGlow(c, x, y + 4, 30 + 4 * Math.sin(sway * 3 + pad), '#ff5a1e80')
      }
    }

    function drawSmolder(c, state) {
      const { pads } = map
      for (const pad of scorched.keys()) {
        const [x, y] = pads[pad]
        plume(c, x, y - 4, 32, sway * .5 + pad * .3, 4, 74)
        c.globalAlpha = 1
        drawEnemyBurn(c, { x: x + 9, y: y + 10 }, 36)
      }
      c.globalAlpha = 1
    }

    function plume(c, x, y, size, phase, count, height) {
      for (let i = 0; i < count; i++) {
        const p = reducedMotion.matches ? (i + .5) / count : (phase + i / count) % 1
        c.globalAlpha = Math.min(1, p * 6, 1.3 * (1 - p))
        drawPuff(c, 'smoke', x + p * 13 + Math.sin(p * 6 + i) * 3, y - p * height, size * (.6 + p))
      }
    }

    function crack(x, y, reach, seed, sides = 9) {
      const beat = reducedMotion.matches ? 0 : Math.floor(sway * 11)
      const path = new Path2D()
      for (let i = 0; i <= sides; i++) {
        const p = i / sides * 2 - 1
        const jolt = Math.sin(i * 12.9 + beat * 7.3 + seed * 4.1) * 9 * (1 - p * p)
        path.lineTo(x + jolt, y + p * reach)
      }
      return path
    }

    function drawRift(c, { x, y, open, turn }) {
      const beat = reducedMotion.matches ? .5 : .5 + .5 * Math.sin(sway * 4)
      c.save()
      c.translate(x, y)
      c.rotate(turn)
      if (open) {
        softGlow(c, 0, 0, 82 + 8 * beat, '#1fff9cb0')
        oval(c, 0, 0, 20 + 2 * beat, 50, '#06382eee', '#2dffa4', 5)
        oval(c, 0, 0, 12, 40, '#5dffc0', '#eafff6', 2.5)
        shape(c, crack(0, 0, 48, 1), null, '#ffffff', 2.4)
        shape(c, crack(-17, 0, 44, 2), null, '#8dffd2', 2)
        shape(c, crack(17, 0, 44, 3), null, '#8dffd2', 2)
        const slide = reducedMotion.matches ? 0 : sway * 16 % 16
        for (let i = 0; i < 3; i++) {
          const ax = 36 + i * 16 + slide
          c.globalAlpha = Math.max(0, .95 - (ax - 36) / 52)
          shape(c, `M${ax - 6} -11L${ax + 4} 0L${ax - 6} 11`, null, '#5dffc0', 4)
        }
      } else {
        c.globalAlpha = .62 + .22 * beat
        softGlow(c, 0, 0, 50, '#1fff9c70')
        shape(c, crack(0, 0, 42, 1), null, '#0b5a43', 8)
        shape(c, crack(0, 0, 42, 1), null, '#4dffb8', 2.8)
        shape(c, crack(5, -6, 22, 5, 6), null, '#d6fff0', 1.6)
      }
      c.restore()
      if (!open || view.run.game.phase === 'ready') drawPill(c, 'RIFT', x, y - 38 - 28 * Math.abs(Math.cos(turn)), '#062a22e6', '#2dffa4', '#b8ffe2', 11)
    }

    function drawPartners(c, pads) {
      const beat = reducedMotion.matches ? .5 : .5 + .5 * Math.sin(sway * 5)
      for (const pad of view.marks.partners || []) {
        const [x, y] = pads[pad]
        softGlow(c, x, y + 2, 78 + 6 * beat, '#b6ff5cb0')
        oval(c, x, y + 4, 56 + 4 * beat, 46 + 4 * beat, '#b6ff5c22', '#d7ff99', 3.4 * Math.min(1.35, zoom))
      }
    }

    function drawDoomed(c, pads) {
      const size = 46 * Math.min(1.35, zoom)
      for (const pad of view.marks.doomed || []) {
        const [x, y] = pads[pad]
        softGlow(c, x, y - 6, size, '#ff2d4aa0')
        c.drawImage(skull(0), x - size / 2, y - 6 - size / 2, size, size)
      }
    }

    // The two edges close on the squad as the shot charges, and the arc around it empties at the same rate.
    function drawAims(c, state) {
      const { pads } = map
      for (const { aim, x, y } of state.enemies) {
        if (!aim || !state.towers[aim.pad]) continue
        const [px, py] = pads[aim.pad]
        const left = Math.max(0, Math.min(1, aim.left / aim.total))
        const dx = px - x, dy = py - y, length = Math.hypot(dx, dy) || 1
        const w = 3 + 36 * left
        const nx = -dy / length * w, ny = dx / length * w
        const thick = Math.min(1.5, zoom)
        c.save()
        shape(c, `M${x} ${y}L${px + nx} ${py + ny}L${px - nx} ${py - ny}Z`, left < .35 ? '#ff2d5570' : '#ff2d5538')
        c.beginPath()
        c.moveTo(px + nx, py + ny)
        c.lineTo(x, y)
        c.lineTo(px - nx, py - ny)
        stroke(c, ink, 5.5 * thick)
        stroke(c, left < .35 ? '#ffd0d8' : '#ff5f7d', (2 + 1.4 * (1 - left)) * thick)
        const r = 40 + 22 * left
        oval(c, px, py, r, r, null, '#2a0a18c0', 7 * thick)
        c.beginPath()
        c.arc(px, py, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left)
        stroke(c, '#ff5f7d', 4 * thick)
        softGlow(c, x, y, 26, '#ff2d55c0')
        c.restore()
      }
    }

    function drawPin(c, tower, x, y, scale) {
      const full = Math.max(pins.get(tower) || 0, tower.pin)
      pins.set(tower, full)
      const part = tower.pin / full
      c.save()
      c.translate(x, y - 2)
      oval(c, 0, 0, 46 * scale, 40 * scale, '#ff2d5522', '#2a0a18', 7)
      c.beginPath()
      c.ellipse(0, 0, 46 * scale, 40 * scale, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part)
      stroke(c, '#ff5f7d', 4)
      const slip = reducedMotion.matches ? 0 : sway * 5
      for (let i = 0; i < 3; i++) {
        const a = slip + i * Math.PI * 2 / 3
        star(c, Math.cos(a) * 24 * scale, (-30 + Math.sin(a) * 7) * scale, 6, '#ffd0d8', ink, 1.6)
      }
      c.restore()
      drawPill(c, 'PINNED ' + Math.ceil(tower.pin) + 's', x, y + 34 * scale, '#3d0a1cf0', '#ff5f7d', '#ffe4e9', 12, 10.5)
    }

    function drawGround(c, { state, focus, sx }) {
      grain = sx
      const { run, kit, rallied, preview } = view
      const { hero, ufo, queued } = run
      const { pads } = map
      const { x, y } = hero
      const { ring, strike } = kit
      const armed = queued || view.charged
      const live = state.phase === 'running' && !run.paused

      for (const enemy of state.enemies) signatureOf(enemy)?.under(c, enemy)
      if (view.rift) drawRift(c, view.rift)
      drawDanger(c, state)
      drawScorched(c, state)
      drawPartners(c, pads)
      if (ufo?.status === 'incoming' || ufo?.status === 'flying') drawSkyCorridor(c, ufo)

      c.save()
      oval(c, x, y, ring, ring, armed ? '#ffd35c20' : '#ffd35c12')
      c.setLineDash([12, 9])
      c.lineDashOffset = -sway * 18
      oval(c, x, y, ring, ring, null, queued ? warmAmber : '#ffd35cd4', (armed ? 3.2 : 2.3) * Math.min(1.35, zoom))
      if (armed && strike.radius > ring) {
        c.globalAlpha = queued ? 1 : live ? .45 : .65
        c.setLineDash([4, 9])
        oval(c, x, y, strike.radius, strike.radius, queued ? '#ff9f4d18' : null, '#ff9c66', 2.2)
      } else if (armed) {
        c.setLineDash([])
        oval(c, x, y, ring + 6, ring + 6, null, '#ffd35c75', 1.6)
      }
      c.restore()

      c.save()
      c.globalAlpha = live ? .52 : .76
      c.setLineDash([5, 7])
      c.lineDashOffset = -sway * 28
      for (const pad of rallied) {
        const [px, py] = pads[pad]
        shape(c, 'M' + x + ' ' + (y - 22) + 'L' + px + ' ' + (py - 12), null, '#ffd35cb5', 2.2)
      }
      c.restore()

      if (hero.target) {
        const [tx, ty] = hero.target
        c.save()
        c.globalAlpha = .58
        c.setLineDash([4, 7])
        c.lineDashOffset = -sway * 22
        shape(c, 'M' + x + ' ' + y + 'L' + tx + ' ' + ty, null, gold, 2)
        c.restore()
        drawWaypoint(c, tx, ty, gold, run.paused ? 'MOVE' : '')
      }

      if (preview) {
        const { x: px, y: py } = preview
        c.save()
        c.globalAlpha = .42
        c.setLineDash([4, 7])
        shape(c, 'M' + x + ' ' + y + 'L' + px + ' ' + py, null, cyan, 1.8)
        c.restore()
        drawWaypoint(c, px, py, cyan, '', true)
      }

      if (focus != null) drawReach(c, pads[focus], state.towers[focus], state)
    }

    function drawReach(c, [x, y], tower, state) {
      const { range } = tower ? Siege.engine(mode).stats(tower, state) : Forces.stats({ unit: 'infantry' }, state)
      c.save()
      if (tower) {
        const { color, trim } = looks(tower)
        oval(c, x, y, range, range, color + '1c', color + 'e0', 2.4)
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2
          shape(c, 'M' + (x + Math.cos(a) * (range - 7)) + ' ' + (y + Math.sin(a) * (range - 7)) +
            'L' + (x + Math.cos(a) * (range + 3)) + ' ' + (y + Math.sin(a) * (range + 3)), null, trim, 2.2)
        }
      } else {
        c.setLineDash([8, 7])
        oval(c, x, y, range, range, '#b6ff5c12', '#b6ff5c88', 2)
      }
      c.restore()
    }

    function drawTower(c, { tower, pad, x, y, scale, focus, stamp, plain }) {
      const { run, kit, rallied, uplinks } = view
      const { game } = run
      const sprites = getSharedSprites()
      const spec = looks(tower)
      const local = rallied.includes(pad)

      if (local) {
        const size = 146 * scale * (1 + .035 * Math.sin(sway * 6 + pad))
        c.drawImage(sprites.rallyLocal, x - size / 2, y + 2 - size / 2, size, size)
      } else if (kit.battalion) {
        stamp(sprites.rallyGlobal, x, y + 2, 134 * scale)
      }
      if (uplinks.includes(pad)) stamp(sprites.interceptHalo, x, y + 2, 138 * scale)
      if (!tower.unit) {
        plain()
        return drawTags(c, tower, pad, x, y, scale, focus, local, spec)
      }
      if (focus) oval(c, x, y + 2, 54 * scale, 48 * scale, '#12203e88', spec.color, 3 * scale)

      const { unit, level } = tower
      const platoon = +!!tower.platoon
      const pinned = tower.pin > 0
      const aim = aims[pad]
      const angle = pinned ? .5 : aim ? aim.angle : -.4
      const [w, h] = squadSize(level, platoon)
      stamp(squadSprite(unit, level, platoon, Math.cos(angle) < 0 ? -1 : 1, +pinned), x, y, w * scale, h * scale)
      if (level === 5) drawHalo(x, y + 2, 72 * scale, pad, stamp)
      drawGunsHeld(c, tower, pad, x, y, scale, angle, pinned ? 0 : aim ? Math.max(0, 1 - (time - aim.time) * 7) : 0)

      for (const [i, id] of game.tech.entries()) {
        oval(c, x + (i - (game.tech.length - 1) / 2) * 11 * scale, y + 21 * scale, 4.8 * scale, 4.8 * scale, techColors[id], ink, 1.8)
      }
      drawTags(c, tower, pad, x, y, scale, focus, local, spec)
    }

    function drawTags(c, tower, pad, x, y, scale, focus, local, spec) {
      const { run, kit } = view
      const { game } = run
      if (tower.pin > 0) drawPin(c, tower, x, y, scale)

      if (tower.target) {
        const accent = tower.target === 'weakest' ? '#ff7c96' : '#80e5ff'
        drawPill(c, tower.target === 'weakest' ? 'WEAK' : 'LAST', x + 29 * scale, y - 33 * scale, '#0b142ce6', accent, accent, 9.5, 8.5)
      } else if (focus && (run.paused || game.phase === 'ready')) {
        drawPill(c, 'FIRST', x + 29 * scale, y - 33 * scale, '#0b142ce0', spec.color, spec.trim, 9.5, 8.5)
      }

      if (local || kit.battalion) {
        const foot = alloys[tower.level] ? 43 : 37
        const tagY = y > bounds.bottom - 71 ? y - 44 * scale : y + foot * scale + .8 * textSize(13, 10.5)
        drawLabel(c, '×' + +view.boost(pad).toFixed(1), x, tagY, local ? gold : '#8ee8ff', 13, 10.5)
      }
    }

    function drawHalo(x, y, r, pad, stamp) {
      for (let i = 0; i < 8; i++) {
        const a = sway * .35 + pad + i * Math.PI / 4
        stamp(bead(0), x + Math.cos(a) * r, y + Math.sin(a) * r, i % 2 ? 11 : 17)
      }
    }

    // Turning a sprite costs far more than copying it, so a squad's guns are turned once per aim, at the canvas's own resolution.
    function heldGuns(pad, { unit, level, platoon }, pinned, angle, scale) {
      const held = turned[pad] ??= { canvas: document.createElement('canvas') }
      if (held.unit === unit && held.level === level && held.platoon === platoon && held.pinned === pinned && held.angle === angle && held.scale === scale) return held
      const { guns, reach } = squad(unit, level, platoon)
      const { canvas } = held
      const room = Math.ceil(reach * 2 * scale)
      if (canvas.width !== room) canvas.width = canvas.height = room
      const c = canvas.getContext('2d')
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, room, room)
      c.imageSmoothingQuality = 'medium'
      let left = room, top = room, right = 0, bottom = 0
      for (const gun of guns) {
        const { image, x, y, w, h } = gunSprite(unit, level, +(gun.kind === unit))
        const { a, b, c: skewed, d, e, f } = gunFrame(gun, angle, pinned)
        const matrix = [a * scale, b * scale, skewed * scale, d * scale, (e + reach) * scale, (f + reach) * scale]
        c.setTransform(...matrix)
        c.drawImage(image, x, y, w, h)
        for (const px of [x, x + w]) {
          for (const py of [y, y + h]) {
            const dx = px * matrix[0] + py * matrix[2] + matrix[4], dy = px * matrix[1] + py * matrix[3] + matrix[5]
            left = Math.min(left, dx)
            right = Math.max(right, dx)
            top = Math.min(top, dy)
            bottom = Math.max(bottom, dy)
          }
        }
      }
      if (pinned) {
        c.setTransform(1, 0, 0, 1, 0, 0)
        c.globalCompositeOperation = 'source-atop'
        c.fillStyle = '#1a183878'
        c.fillRect(0, 0, room, room)
        c.globalCompositeOperation = 'source-over'
      }
      left = Math.max(0, Math.floor(left))
      top = Math.max(0, Math.floor(top))
      const wide = Math.min(room, Math.ceil(right)) - left, high = Math.min(room, Math.ceil(bottom)) - top
      return Object.assign(held, { unit, level, platoon, pinned, angle, scale, left, top, wide, high, reach })
    }

    function drawGunsHeld(c, tower, pad, x, y, scale, angle, kick) {
      const { canvas, left, top, wide, high, reach } = heldGuns(pad, tower, tower.pin > 0, angle, scale * grain)
      const [bx, by] = tower.unit === 'mortar' ? [0, 1] : [-Math.cos(angle), -Math.sin(angle)]
      const px = Math.round((x + 4 * kick * bx - reach * scale) * grain) + left
      const py = Math.round((y + 4 * kick * by - reach * scale) * grain) + top
      c.drawImage(canvas, left, top, wide, high, px / grain, py / grain, wide / grain, high / grain)
    }

    function drawEnemyBurn(c, { x, y }, size, stamp) {
      const frame = reducedMotion.matches ? 0 : Math.floor(sway * 18 + x * .13) % flameFrames
      const w = size * 1.12
      if (stamp) stamp(flames(frame), x, y - 4 - w * .16, w)
      else c.drawImage(flames(frame), x - w / 2, y - 4 - w * .66, w, w)
    }

    function drawWounds(c, enemies, now) {
      const still = reducedMotion.matches
      const torn = []
      for (const enemy of enemies) {
        const { type, x, y, hp, maxHp } = enemy
        const size = sizeOf(enemy)
        const health = hp + (enemy.barrier || 0)
        let wound = wounds.get(enemy)
        if (!wound) wounds.set(enemy, wound = { health, at: -1 })
        if (health < wound.health && now - wound.at >= .34) wound.at = now
        wound.health = health
        if (now - wound.at < .09) {
          c.globalAlpha = still ? .3 : .78
          c.drawImage(silhouette(type), x - size / 2, y - 5 + Math.sin(now * 3 + x * .04) * 2 - size / 2, size, size)
        }
        if (hp < maxHp / 2) plume(c, x + size * .12, y - size * .3, size * .3, sway * 1.3 + maxHp * .37, 3, size * .75)
        if (hp < maxHp / 4) torn.push(enemy)
      }
      c.globalAlpha = 1
      if (!torn.length) return
      const beat = still ? 0 : Math.floor(sway * 16)
      c.beginPath()
      for (const enemy of torn) {
        const { x, y } = enemy
        const size = sizeOf(enemy)
        for (let i = 0; i < 4; i++) {
          const a = beat * 2.4 + i * 1.7 + size, near = size * .16, far = size * (.32 + .13 * (i % 3))
          c.moveTo(x + Math.cos(a) * near, y - 6 + Math.sin(a) * near)
          c.lineTo(x + Math.cos(a + .2) * far, y - 6 + Math.sin(a + .2) * far)
        }
      }
      stroke(c, '#ff8a2e', 3.2)
      stroke(c, '#fff3a8', 1.3)
    }

    function drawBossBarrier(c, { type, x, y, barrier, phases }, full) {
      const w = 72
      const hpTop = y - ((shipSizes[type] ?? 49) * .56 + 10)
      if (barrier > 0) {
        const left = w * barrier / full
        const top = hpTop - 9
        c.fillStyle = ink
        c.fillRect(x - w / 2 - 2, top - 2, w + 4, 8)
        c.fillStyle = '#183654'
        c.fillRect(x - w / 2, top, w, 4)
        c.fillStyle = '#5ceeff'
        c.fillRect(x - w / 2, top, left, 4)
        c.fillStyle = '#e0ffff'
        c.fillRect(x - w / 2, top, left, 1.3)
      }
      for (let i = 0; i < phases; i++) {
        const px = x + w / 2 + 8 + i * 9
        const py = hpTop + 2
        shape(c, 'M' + px + ' ' + (py - 4.5) + 'L' + (px + 4) + ' ' + py + 'L' + px + ' ' + (py + 4.5) + 'L' + (px - 4) + ' ' + py + 'Z',
          '#5ceeff', ink, 1.4)
      }
    }

    function drawTargetCue(c, run, focus) {
      const { targets } = view
      if (!targets.length) return
      const [px, py] = map.pads[focus]
      const { color, trim } = looks(run.game.towers[focus])
      const pulse = Math.sin(sway * 7) * 2

      c.save()
      c.globalAlpha = .52
      c.setLineDash([6, 6])
      c.lineDashOffset = -sway * 26
      for (const { x, y } of targets) {
        shape(c, 'M' + px + ' ' + (py - 8) + 'L' + x + ' ' + (y - 4), null, color, 2)
      }
      c.setLineDash([])
      c.globalAlpha = 1

      for (const target of targets) {
        const { x, y } = target
        const r = sizeOf(target) * .46 + 5 + pulse
        const inner = r - 9
        c.save()
        c.translate(x, y - 4)
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const corner = 'M' + sx * inner + ' ' + sy * r + 'L' + sx * r + ' ' + sy * r + 'L' + sx * r + ' ' + sy * inner
          shape(c, corner, null, ink, 5.2)
          shape(c, corner, null, trim, 2.6)
        }
        c.restore()
      }
      c.restore()
    }

    function rifleLength(kit) {
      return kit.pierces ? 40 : 30
    }

    function drawSoldier(c, { hero, rank, skills, game, paused, queued }, kit) {
      const general = rank >= 6
      const officer = rank >= 3
      const still = reducedMotion.matches
      const walking = !!hero.target && !paused && game.phase === 'running'
      const swing = walking && !still ? Math.sin(pose.stride) : 0
      const bob = still ? 0 : walking ? Math.abs(Math.cos(pose.stride)) * 2.4 : Math.sin(sway * 2.2) * .7
      const trim = general ? '#ffe67a' : officer ? gold : rank ? cyan : '#b6ff5c'

      c.save()
      c.translate(hero.x, hero.y)
      c.scale(zoom, zoom)
      softGlow(c, 0, -28, 38 + rank * 3, general ? '#ffe27a60' : '#ffd35c3a')
      oval(c, 0, 0, 20, 7, '#060a1cb0', gold, 2.2)
      c.scale(pose.facing, 1)

      if (general) {
        const flutter = still ? 0 : Math.sin(sway * 4 + pose.stride) * 3
        shape(c, 'M-9 -42Q-24 -30 -' + (25 + flutter) + ' -8L-12 -12Q-14 -26 -6 -40Z',
          gradient(c, -42, -8, '#ff5a6e', '#9b1d3a'), ink, 2.4)
      }

      drawLeg(c, -4, -swing * 6)
      drawLeg(c, 5, swing * 6)
      c.translate(0, -bob)

      if (skills[0] === 'signals') {
        shape(c, 'M-20 -41H-6V-19H-20Z', gradient(c, -41, -19, '#4a6a9c', '#1b2747'), ink, 2.5)
        shape(c, 'M-17 -41L-22 -70', null, ink, 2.8)
        shape(c, 'M-17 -41L-22 -70', null, '#9fb6dd', 1.3)
        oval(c, -22, -71, 3.2, 3.2, Math.sin(sway * 7) >= 0 ? '#5cffb0' : '#1d5a40', ink, 1.2)
        shape(c, 'M-18 -30H-8', null, '#5cffb0', 2)
      } else {
        shape(c, 'M-18 -39H-7V-21H-18Z', gradient(c, -39, -21, '#41598a', '#1b2747'), ink, 2.5)
        if (rank) {
          shape(c, 'M-14 -39L-17 -51', null, ink, 2.4)
          oval(c, -17, -52, 2.4, 2.4, Math.sin(sway * 5) >= 0 ? '#ff6b8b' : '#5a2440')
        }
      }

      shape(c, 'M-11 -41Q0 -45 11 -41L13 -22Q0 -16 -13 -22Z', gradient(c, -45, -16, '#f2faff', '#91aacf', '#334973'), ink, 2.6)
      shape(c, 'M-8 -32H9', null, trim, 3)
      shape(c, 'M-12 -22Q0 -17 12 -22', null, ink, 3)
      if (officer) shape(c, 'M-12 -41L-3 -44', null, trim, 3.6)
      else for (let i = 0; i < rank; i++) shape(c, 'M-11 ' + (-39 + i * 4) + 'l4 3l4 -3', null, trim, 2.2)

      oval(c, 1, -51, 10.5, 10, gradient(c, -61, -41, '#e9f4ff', '#7790bd', '#26365e'), ink, 2.6)
      shape(c, 'M1 -54H11Q13 -50 10 -47H1Z', gradient(c, -54, -47, '#effeff', '#4cefff'), ink, 1.8)
      shape(c, 'M-8 -58Q1 -64 10 -58', null, trim, 2.6)

      c.save()
      c.translate(-4, -50)
      c.scale(.42, .42)
      drawInsignia(c, rank, trim)
      c.restore()

      const length = rifleLength(kit)
      c.translate(3, -33)
      c.rotate(pose.aim)
      slab(c, -5, -3.5, length, 7, 2.5, gradient(c, -4, 4, '#e8f4ff', '#5d7299', '#1d2a4a'), ink, 2.2)
      shape(c, 'M1 0H' + (length - 11), null, trim, 2)
      if (kit.pierces) {
        slab(c, 6, -9, 14, 5, 2, '#253656', ink, 1.8)
        oval(c, 20, -6.5, 2.2, 2.2, '#8fe3ff')
      }
      shape(c, 'M5 3L3 9', null, ink, 3.5)
      if (pose.flash > 0) {
        softGlow(c, length, 0, 14, '#fff3a8')
        shape(c, 'M' + (length - 4) + ' 0l11 -5l-3 5l3 5Z', '#fff8c8')
      }
      c.restore()

      if (rank) {
        const s = (rank > 6 ? 31 : 24) * zoom
        const bx = Math.max(bounds.left + 4, hero.x - 27 * zoom - s / 2)
        const by = Math.max(bounds.top + 4, hero.y - 54 * zoom - s / 2)
        c.drawImage(rankBadge(rank), bx, by, s, s)
      }
      if (queued) drawPill(c, 'QUEUED', hero.x, hero.y - 76 * zoom, '#2e1a0ee6', warmAmber, '#ffe69c', 11.5)
    }

    function drawLeg(c, hip, stride) {
      const path = 'M' + hip + ' -22L' + (hip + stride) + ' -3'
      shape(c, path, null, ink, 7.5)
      shape(c, path, null, '#4b6490', 4)
      oval(c, hip + stride + 2, -2.5, 5, 3, '#1a2440', ink, 2)
    }

    function drawHero(c, run, kit, sx, sy) {
      const { hero, game } = run
      const covering = game.enemies.some(({ x, y }) => Math.abs(x - hero.x) < 34 * zoom && y > hero.y - 74 * zoom && y < hero.y + 12 * zoom)
      heroFade += ((covering ? .55 : 1) - heroFade) * (reducedMotion.matches ? 1 : .16)
      if (heroFade > .97) return drawSoldier(c, run, kit)
      const w = Math.ceil(200 * zoom * sx), h = Math.ceil(170 * zoom * sy)
      if (layer.width !== w || layer.height !== h) Object.assign(layer, { width: w, height: h })
      const left = Math.round((hero.x - 100 * zoom) * sx), top = Math.round((hero.y - 130 * zoom) * sy)
      const pen = layer.getContext('2d')
      pen.setTransform(1, 0, 0, 1, 0, 0)
      pen.clearRect(0, 0, w, h)
      pen.setTransform(sx, 0, 0, sy, -left, -top)
      pen.lineJoin = pen.lineCap = 'round'
      drawSoldier(pen, run, kit)
      c.globalAlpha = heroFade
      c.drawImage(layer, left / sx, top / sy, w / sx, h / sy)
      c.globalAlpha = 1
    }

    const crosshair = new Path2D('M0 -28V-51M28 0H51M0 28V51M-28 0H-51')

    function drawAim(c, { x, y, radius }) {
      c.save()
      c.beginPath()
      c.rect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top)
      c.moveTo(x + radius, y)
      c.arc(x, y, radius, 0, Math.PI * 2)
      c.fillStyle = '#090c2385'
      c.fill('evenodd')
      oval(c, x, y, radius, radius, '#ff57ee2e', '#ffa0f6', 2.4 * Math.min(1.35, zoom))
      c.translate(x, y)
      shape(c, crosshair, null, '#ffafff', 3)
      c.restore()
    }

    function drawFront(c, { state, focus, time: now, stamp, sx, sy }) {
      const { run, kit, uplinks } = view
      for (const enemy of state.enemies) {
        if (isMothership(enemy)) drawMothership(c, enemy, now, stamp)
        else if (enemy.chief) drawChief(c, enemy, now, stamp)
      }
      drawWounds(c, state.enemies, now)
      for (const enemy of state.enemies) signatureOf(enemy)?.over(c, enemy)
      for (const enemy of state.enemies) {
        const { barrier } = rules.enemies[enemy.type]
        if (enemy.heat) drawEnemyBurn(c, enemy, sizeOf(enemy), stamp)
        if (barrier) drawBossBarrier(c, enemy, barrier)
        if (enemy.crossfire >= 3) {
          const s = 19 * Math.min(1.4, zoom), half = sizeOf(enemy) * .42
          c.drawImage(crossfireMark(0), enemy.x + half - s / 2, enemy.y + half * .6 - s / 2, s, s)
        }
      }
      drawSmolder(c, state)
      drawAims(c, state)
      if (focus != null && !uplinks.includes(focus)) drawTargetCue(c, run, focus)
      drawHero(c, run, kit, sx, sy)
      drawDoomed(c, map.pads)
      if (view.marks.aim) drawAim(c, SiegeView.event(look, view.marks.aim))
    }

    function drawUfo(c, { ufo, salvage, intercept, game }, uplinks) {
      if (!ufo) return

      if (ufo.status === 'incoming') {
        const entry = Mothership.position(0)
        const [x, y] = look.point(864, entry.y)
        c.save()
        c.globalAlpha = .65 + .35 * Math.cos(sway * 9)
        c.translate(x, y)
        c.rotate(SiegeView.heading(look, -1))
        softGlow(c, 0, 0, 42, '#ffd35c88')
        shape(c, 'M-18 -16L10 0L-18 16', null, gold, 4.5)
        shape(c, 'M-2 -11L19 0L-2 11', null, cyan, 3.2)
        c.restore()
        drawLabel(c, 'BONUS UFO', x - 68, y + 34, '#ffe99d', 13.5)
        return
      }

      if (ufo.status === 'down' && salvage) {
        const x = Math.max(bounds.left + 64, Math.min(bounds.right - 64, ufo.x))
        const { y } = ufo
        const pulse = 1 + .08 * Math.sin(sway * 6)
        softGlow(c, x, y, 30 * pulse, '#ffd35c75')
        oval(c, x, y, 13 * pulse, 13 * pulse, '#142346e0', gold, 2.4)
        star(c, x, y, 7.5, '#fff3a8')
        drawPill(c, 'SALVAGE READY', x, y + 26, '#142346e6', gold, '#ffe994', 11)
        return
      }

      if (ufo.status !== 'flying') return

      const x = ufo.x + Math.sin(sway * 90) * 3.5 * ufoJolt
      const y = ufo.y + Math.sin(sway * 4.2) * 3

      const { pads } = map
      c.save()
      c.globalAlpha = .58
      c.setLineDash([7, 7])
      c.lineDashOffset = -sway * 34
      for (const pad of uplinks) {
        const [px, py] = pads[pad]
        shape(c, 'M' + px + ' ' + (py - 12) + 'L' + x + ' ' + y, null, '#ffaa55b8', 2)
      }
      c.restore()

      shape(c, 'M' + (x - 16) + ' ' + (y + 20) + 'L' + (x + 16) + ' ' + (y + 20) +
        'L' + (x + 34) + ' ' + (y + 80) + 'L' + (x - 34) + ' ' + (y + 80) + 'Z',
        gradient(c, y + 18, y + 84, intercept ? '#ff8be640' : '#65f5ff36', '#65f5ff00'))
      oval(c, x, y + 52, 46, 9, '#060a1c66')
      softGlow(c, x, y, intercept ? 78 : 66, intercept ? '#ff6ee480' : '#5af2ff64')

      c.save()
      c.translate(x, y)
      c.rotate(Math.sin(sway * 2.2) * .035)
      c.drawImage(getSharedSprites().saucer, -74, -45, 148, 90)
      const lights = [-44, -29, -15, 0, 15, 29, 44]
      const bright = Math.floor(sway * 10) % lights.length
      for (const [i, lx] of lights.entries()) {
        const lit = i === bright || (i + 3) % lights.length === bright
        oval(c, lx, 13 - lx * lx / 280, lit ? 4.4 : 3.2, lit ? 3.5 : 2.5, lit ? '#fff8b8' : '#74f5ff', ink, 1.5)
      }
      if (ufoFlash > 0) {
        c.globalAlpha = Math.min(.85, ufoFlash * 6.5)
        oval(c, 0, 2, 58, 19, '#fff7cf')
        oval(c, 0, -8, 28, 18, '#ffffff')
      }
      if (ufo.hp < ufo.maxHp * .55) {
        const smoke = sway * 5 % 1
        c.globalAlpha = .68 * (1 - smoke)
        oval(c, 22 + smoke * 26, -4 - smoke * 12, 6 + smoke * 6, 4 + smoke * 4, '#ff73b9')
      }
      c.restore()

      if (intercept) {
        c.save()
        c.translate(x, y)
        c.rotate(sway * 1.4)
        c.setLineDash([12, 10])
        oval(c, 0, 0, 56, 38, null, warmAmber, 3)
        c.setLineDash([])
        for (let i = 0; i < 4; i++) {
          shape(c, 'M-14 -45L0 -55L14 -45', null, '#ffe39d', 3.2)
          c.rotate(Math.PI / 2)
        }
        c.restore()
      }

      const barW = 92
      const barX = Math.max(bounds.left + 12, Math.min(bounds.right - barW - 12, x - barW / 2))
      const barY = y + 36
      const ratio = ufo.hp / ufo.maxHp
      c.fillStyle = ink
      c.fillRect(barX - 2, barY - 2, barW + 4, 10)
      c.fillStyle = '#243055'
      c.fillRect(barX, barY, barW, 6)
      c.fillStyle = intercept ? warmAmber : ratio < .35 ? '#ff6796' : '#67f3ff'
      c.fillRect(barX, barY, barW * ratio, 6)
      if (intercept) drawLabel(c, 'INTERCEPT · ' + ufo.hp, x, barY + 21, '#ffe28f', 12.5)
    }

    function drawPromotion(c, spark, t) {
      const still = reducedMotion.matches
      const top = spark.rank >= 6
      const y = spark.y - 30 * zoom
      if (still) {
        softGlow(c, spark.x, y, 86, '#ffd35c80')
      } else {
        c.globalAlpha = (top ? .34 : .22) * Math.max(0, 1 - t * 3)
        c.fillStyle = top ? '#fff0b0' : gold
        c.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top)
        c.globalAlpha = 1 - t
        for (let i = 0; i < 3; i++) {
          const r = (36 + i * 32) * Math.sqrt(t) * (top ? 1.6 : 1) + 12
          oval(c, spark.x, y, r, r, null, i === 1 ? '#fff' : gold, 4.5 * (1 - t))
        }
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4 + t
          const d = 28 + (top ? 160 : 100) * Math.sqrt(t)
          drawLabel(c, '★', spark.x + Math.cos(a) * d, y + Math.sin(a) * d + 6, i % 2 ? '#fff6c8' : gold, 15)
        }
      }
      const rise = still ? 0 : 28 * t
      const above = spark.y - 84 * zoom - rise
      const labelY = above > 70 ? above : spark.y + 32 * zoom + rise
      drawLabel(c, Siege.ranks[spark.rank].name.toUpperCase() + '!', spark.x, labelY, top ? '#fff0a8' : gold, top ? 28 : 23)
    }

    function drawBarrage(c, { x, y, radius, air }, t) {
      if (reducedMotion.matches) {
        softGlow(c, x, y, radius, air ? '#ffe9b0c0' : '#ffb15ca0')
        oval(c, x, y, radius, radius, null, air ? '#fff3c4' : '#ffb15c', 4)
        if (air) drawLabel(c, 'AIR STRIKE!', x, Math.max(54, y - radius * .66), '#fff0a8', 24)
        return
      }
      if (air) drawJets(c, x + 60 + t * 2100, y)
      const boom = t
      c.globalAlpha = 1 - boom
      softGlow(c, x, y, radius * (.6 + .75 * boom), air ? '#fff4c8d0' : '#ffb15cb0')
      for (let i = 0; i < 3; i++) {
        const r = radius * Math.sqrt(boom) * (1 - i * .18)
        oval(c, x, y, r, r, null, ['#fff', '#ffcf6b', '#ff7d4d'][i], 5.5 * (1 - boom))
      }
      const shells = air ? 14 : 9
      for (let i = 0; i < shells; i++) {
        const a = i * 2.4, d = radius * Math.sqrt((i + .5) / shells)
        const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d
        const local = Math.min(1, Math.max(0, boom * 2.2 - i / shells))
        if (!local) continue
        c.globalAlpha = 1 - local
        softGlow(c, sx, sy, 10 + 24 * local, '#ffd27ad0')
        oval(c, sx, sy, 6 + 18 * local, 6 + 18 * local, null, '#fff3c0', 2.8 * (1 - local))
      }
      if (air) {
        c.globalAlpha = Math.min(1, 3 * (1 - boom))
        drawLabel(c, 'AIR STRIKE!', x, Math.max(54, y - radius * .66), '#fff0a8', 24)
      }
    }

    function drawJets(c, x, y) {
      for (const [back, side] of [[0, 0], [74, -46], [74, 46]]) {
        const jx = x - back, jy = y - 34 + side
        if (jx < bounds.left - 90 || jx > bounds.right + 90) continue
        c.globalAlpha = .75
        c.drawImage(jet(true), jx - 52, jy + 14, 76, 60)
        c.globalAlpha = 1
        shape(c, `M${jx - 150} ${jy}L${jx - 34} ${jy}`, null, '#ffffff70', 3.5)
        c.drawImage(jet(false), jx - 38, jy - 30, 76, 60)
      }
    }

    function drawFireball(c, x, y, size, t) {
      c.globalAlpha = 1 - t
      const r = size * (.45 + .75 * Math.sqrt(t))
      drawPuff(c, 'fireball', x, y, r)
      oval(c, x, y, r, r, null, '#fff0c0', 5 * (1 - t))
    }

    function drawWreck(c, { type, x, y, size, cause }, t) {
      const { parts, speed, fall, spin } = wrecks[cause]
      const still = reducedMotion.matches
      const p = still ? .3 : t
      const out = Math.sqrt(p) * speed * size / 49
      const pieces = wreckage(type + ':' + cause)
      if (cause === 'blast') drawFireball(c, x, y, size * .75, Math.min(1, p * 1.8))
      else if (cause === 'cold') softGlow(c, x, y - 4, size * (1 - p), '#b8f8ffc0')
      else softGlow(c, x, y - 4, size * .9 * (1 - p), cause === 'fire' ? '#ff6d24b0' : '#ffe6a0b0')
      c.globalAlpha = 1 - t * t
      const w = size * (cause === 'cold' ? 1 - .45 * p : 1)
      for (let i = 0; i < parts; i++) {
        const a = (i + .5) * Math.PI * 2 / parts + .5
        const push = out * (1 + .35 * (i % 3 - 1))
        c.save()
        c.translate(x + Math.cos(a) * push, y - 5 + Math.sin(a) * push * .8 + fall * p * p)
        c.rotate((i % 2 ? 1 : -1) * spin * p)
        const { image, ...part } = pieces[i]
        c.drawImage(image, part.x * w / 100, part.y * w / 100, part.w * w / 100, part.h * w / 100)
        c.restore()
      }
      if (cause === 'fire') {
        drawEnemyBurn(c, { x, y: y + 12 * p }, size * (1.1 - .5 * p))
        c.fillStyle = '#ffb347'
        for (let i = 0; i < 5; i++) c.fillRect(x - size * .3 + i * size * .15 + Math.sin(p * 7 + i) * 4, y - p * (24 + i * 9), 3.5, 3.5)
      }
    }

    const swell = (age, from, to) => Math.max(0, Math.min(1, (age - from) / (to - from)))

    function drawBossFall(c, spark) {
      const { type, x, y, size, age } = spark
      if (reducedMotion.matches) {
        drawFireball(c, x, y, size, .4)
        c.globalAlpha = 1 - age / spark.duration
        return drawWreck(c, { ...spark, cause: 'blast' }, .3)
      }
      if (age < .72) {
        c.globalAlpha = 1
        c.drawImage(Art[type], x - size / 2 + Math.sin(age * 70) * 2.5, y - 5 - size / 2, size, size)
      }
      for (const [i, [dx, dy]] of [[-.36, .1], [.32, -.22], [-.1, -.36], [.24, .26]].entries()) {
        const t = swell(age, i * .17, i * .17 + .4)
        if (t && t < 1) drawFireball(c, x + dx * size, y + dy * size, size * .5, t)
      }
      const last = swell(age, .72, 1.8)
      if (!last) return
      c.globalAlpha = (1 - last) * .9
      for (let i = 0; i < 3; i++) {
        const r = (size * .7 + i * 38) * (.4 + 1.5 * Math.sqrt(last))
        oval(c, x, y, r, r * .62, null, ['#fff', '#ffb15c', '#f08eff'][i], 7 * (1 - last))
      }
      drawWreck(c, { type, x, y, size, cause: 'blast' }, last)
    }

    function drawPlate(c, { name, chief, duration, age }) {
      const still = reducedMotion.matches
      const inward = still ? 1 : 1 - (1 - swell(age, 0, .35)) ** 3
      const outward = still ? 0 : swell(age, duration - .4, duration) ** 2
      const size = textSize(40, 25), high = size * (chief ? 2.75 : 2.05)
      const { color, fact } = Forces.chiefs[chief] || { color: '#ff57d0' }
      const y = look.height * .465, x = look.width / 2 + (1 - inward) * 900 - outward * 900 - (still ? 0 : (age - duration / 2) * 26)
      c.globalAlpha = still ? 1 - (age / duration) ** 4 : 1
      shape(c, `M${x - 470} ${y - high / 2}H${x + 510}L${x + 470} ${y + high / 2}H${x - 510}Z`, '#1c0a30d8')
      shape(c, `M${x - 470} ${y - high / 2}H${x + 510}M${x - 510} ${y + high / 2}H${x + 470}`, null, color, 3.5)
      c.textAlign = 'center'
      c.font = '700 ' + size * .4 + 'px Oxanium, sans-serif'
      c.fillStyle = chief ? color : '#ff9ae6'
      c.fillText(chief ? 'MINI-BOSS' : 'BOSS INCOMING', x, y - size * (chief ? .78 : .42))
      c.font = '800 ' + size + 'px Oxanium, sans-serif'
      c.fillStyle = '#ffffff'
      c.fillText(name.toUpperCase(), x, y + size * (chief ? .2 : .56))
      if (!chief) return
      c.font = '700 ' + size * .52 + 'px Oxanium, sans-serif'
      c.fillStyle = color
      c.fillText(fact[0].toUpperCase() + fact.slice(1), x, y + size * .98)
    }

    function drawPortalFlare(c, { x, y, colors = ['#ff3dc8', '#ffffff', '#ff9af0', '#ff4fd0', '#ffc4f4'] }, t) {
      const p = reducedMotion.matches ? .4 : t
      const [aura, ...rings] = colors
      c.translate(Math.max(bounds.left + 8, x), Math.max(bounds.top + 8, y))
      c.rotate(SiegeView.heading(look, 1))
      softGlow(c, 0, 0, 90 + 130 * Math.sin(p * Math.PI), aura + 'c0')
      for (let i = 0; i < 3; i++) {
        const r = 26 + 74 * Math.max(0, p - i * .12)
        oval(c, 0, 0, r * .55, r, null, rings[i], 6 * (1 - p))
      }
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) * .34, near = 40 + 60 * p, far = near + 60 * (1 - p)
        shape(c, `M${Math.cos(a) * near} ${Math.sin(a) * near}L${Math.cos(a) * far} ${Math.sin(a) * far}`, null, rings[3], 4 * (1 - p) + .5)
      }
    }

    // Rows of text for a boss plate, never wider than the part of the map on screen.
    function drawTitle(c, name, line, x, y, most, color, scale = 1) {
      const wide = bounds.right - bounds.left - 36
      const fitted = (text, weight, size) => {
        c.font = weight + ' ' + size + 'px Oxanium, sans-serif'
        const room = Math.min(1, wide / c.measureText(text).width)
        if (room < 1) c.font = weight + ' ' + size * room + 'px Oxanium, sans-serif'
      }
      c.save()
      c.translate(x, y)
      c.scale(scale, scale)
      c.textAlign = 'center'
      fitted(name.toUpperCase(), 800, most)
      c.lineWidth = most * .16
      c.strokeStyle = ink
      c.strokeText(name.toUpperCase(), 0, most * .22)
      c.fillStyle = '#ffffff'
      c.fillText(name.toUpperCase(), 0, most * .22)
      fitted(line, 700, most * .4)
      c.fillStyle = color
      c.fillText(line, 0, most * .78)
      c.restore()
    }

    function dim(c, color, amount) {
      c.globalAlpha = amount
      c.fillStyle = color
      c.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top)
    }

    // A ship wider than the road glides in over the map, stops, and its beam sets the name down.
    function drawMothershipEntrance(c, { x, y, name, age, duration }) {
      const still = reducedMotion.matches
      const s = still ? 1.4 : age
      const shown = still ? 1 - swell(age, duration - .5, duration) : 1
      const inward = 1 - (1 - swell(s, 0, .8)) ** 3
      const outward = still ? 0 : swell(s, duration - .55, duration) ** 2
      const lit = swell(s, .75, 1.05) * (1 - outward)
      const cx = look.width / 2, cy = look.height * .465
      const size = textSize(44, 27)
      const w = Math.min(560, (bounds.right - bounds.left) * .86)
      const course = SiegeView.heading(look, 1)
      const reach = Math.hypot(look.width, look.height) * .8
      const slide = (outward - (1 - inward)) * reach
      const sx = cx + Math.cos(course) * slide, sy = cy - size * 2.5 + Math.sin(course) * slide + Math.sin(s * 4) * 3

      dim(c, '#070a26', .5 * shown * Math.min(inward, 1 - outward))
      c.globalAlpha = shown * lit * (.82 + .1 * Math.sin(s * 22))
      const spread = w * .62 * lit
      c.drawImage(tractor(0), sx - spread, sy + w * .02, spread * 2, size * 5)
      c.globalAlpha = shown * lit
      softGlow(c, cx, cy + size * 1.05, w * .42, '#6ef3ff90')
      c.globalAlpha = shown
      c.drawImage(shadowShip(0), sx - w / 2, sy - w * .167, w, w * .396)
      const lights = 11, bright = Math.floor(s * 14) % lights
      for (let i = 0; i < lights; i++) {
        const a = Math.PI * (i + .5) / lights
        const on = i === bright || i === (bright + 5) % lights
        const lx = sx + Math.cos(a) * w * .43, ly = sy + Math.sin(a) * w * .115
        if (on) softGlow(c, lx, ly, 20, '#ff8df0')
        oval(c, lx, ly, on ? 5 : 3.6, on ? 4.4 : 3.2, on ? '#ffffff' : '#ff8df0', ink, 1.4)
      }
      if (!lit) return
      c.globalAlpha = shown * lit
      drawTitle(c, name, 'IT BLOCKS OUT THE STARS', cx, cy + size * .5 - (1 - lit) * size * 1.6, size, '#9ff6ff', .4 + .6 * lit)
    }

    // Two halves of a golden gate shut, a crown drops onto them, and they part again to let the regent through.
    function drawRegentEntrance(c, { name, age, duration }) {
      const still = reducedMotion.matches
      const s = still ? 1.6 : age
      const shown = still ? 1 - swell(age, duration - .5, duration) : 1
      const shut = swell(s, 0, .5) ** 3 * (1 - swell(s, duration - .4, duration) ** 2)
      const flash = s > .5 ? 1 - swell(s, .5, .95) : 0
      const drop = swell(s, .6, .95) ** 2
      const cx = look.width / 2, cy = look.height * .465
      const size = textSize(46, 28), high = size * 2.35
      const half = (bounds.right - bounds.left) / 2 + 40
      const gap = (1 - shut) * half

      dim(c, '#1a0733', .5 * shown * shut)
      const r = Math.max(190, size * 5.4)
      c.save()
      c.globalAlpha = shown * drop * shut
      c.translate(cx, cy)
      c.rotate(still ? 0 : s * .35)
      c.drawImage(rays('#ffd35c'), -r, -r, r * 2, r * 2)
      c.restore()

      c.globalAlpha = shown
      for (const side of [-1, 1]) {
        c.save()
        c.translate(cx + side * gap, cy)
        c.scale(side, 1)
        const gate = `M0 ${-high / 2}H${half}V${high / 2}H0L${-high * .14} 0Z`
        shape(c, side < 0 ? gate : `M0 ${-high / 2}H${half}V${high / 2}H0L${high * .14} 0Z`, '#34125ff2')
        shape(c, `M0 ${-high / 2}H${half}M0 ${high / 2}H${half}`, null, '#7a430f', 11)
        shape(c, `M0 ${-high / 2}H${half}M0 ${high / 2}H${half}`, null, '#ffd95e', 6)
        shape(c, `M0 ${-high / 2 + 10}H${half}M0 ${high / 2 - 10}H${half}`, null, '#c68aff', 2)
        c.restore()
      }
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const gx = cx + side * (gap + (i + 1) * Math.min(74, half * .3)), bob = still ? 0 : Math.sin(s * 5 + i) * 3
          for (const row of [-1, 1]) shape(c, `M${gx} ${cy + row * high / 2 - 11 + bob}l9 11l-9 11l-9 -11Z`, '#ffd95e', ink, 2.6)
        }
      }
      if (shut > .98 || drop) {
        c.globalAlpha = shown * Math.min(1, swell(s, .5, .62)) * shut ** 4
        drawTitle(c, name, 'BOW BEFORE THE CROWN', cx, cy + size * .06, size, '#ffd95e')
      }
      if (drop) {
        const w = size * 2.7
        c.globalAlpha = shown * shut ** 4
        c.drawImage(crown(0), cx - w / 2, cy - high / 2 - w * .5 - (1 - drop) * 260, w, w * .74)
      }
      if (flash && !still) {
        c.globalAlpha = flash
        softGlow(c, cx, cy, 260 + 180 * (1 - flash), '#fff3c0')
      }
    }

    // Cracks run from the portal through the middle of the map and out the other side.
    function crackMap({ x, y }) {
      const mid = [look.width / 2, look.height * .465]
      const reach = Math.hypot(look.width, look.height)
      const course = Math.atan2(mid[1] - y, mid[0] - x)
      const line = (px, py, angle, length, seed) => {
        const path = new Path2D()
        path.moveTo(px, py)
        const steps = Math.ceil(length / 34)
        for (let i = 1; i <= steps; i++) {
          const off = i === steps ? 0 : Math.sin(i * 2.3 + seed * 5.3) * 17
          path.lineTo(px + Math.cos(angle) * 34 * i - Math.sin(angle) * off, py + Math.sin(angle) * 34 * i + Math.cos(angle) * off)
        }
        return { path, length: steps * 52 }
      }
      const near = Math.hypot(mid[0] - x, mid[1] - y)
      const arms = [0, .9, 1.9, 2.75, 3.6, 4.6, 5.5].map(turn => course + turn)
      return [
        { ...line(x, y, course, near, 1), from: 0, to: .55 },
        ...arms.map((angle, i) => ({ ...line(...mid, angle, reach * .6, i + 2), from: .5 + i * .03, to: 1.05 })),
        ...arms.map((angle, i) => {
          const out = 130 + i % 3 * 46
          return { ...line(mid[0] + Math.cos(angle) * out, mid[1] + Math.sin(angle) * out, angle + (i % 2 ? .75 : -.75), 130, i + 9), from: .72 + i * .03, to: 1.1 }
        })
      ]
    }

    function drawTitanEntrance(c, spark) {
      const { name, age, duration } = spark
      const still = reducedMotion.matches
      const s = still ? 1.9 : age
      const gone = still ? swell(age, duration - .5, duration) : swell(s, duration - .5, duration)
      const shown = 1 - gone
      const hit = 1
      const cx = look.width / 2, cy = look.height * .465
      const size = textSize(56, 34), high = size * 2.2
      if (!still && s >= hit && !spark.struck) {
        spark.struck = true
        shake(12, 800)
      }
      dim(c, '#160208', .68 * shown * swell(s, 0, .7))

      spark.cracks ??= crackMap(spark)
      const breath = still ? 1 : 1 + .25 * Math.sin(s * 13)
      c.globalAlpha = shown
      for (const [color, width] of [['#1a0508', 17], ['#ff5a1e', 8.5 * breath], ['#fff0b0', 3]]) {
        for (const { path, length, from, to } of spark.cracks) {
          const run = swell(s, from, to)
          if (!run) continue
          c.setLineDash([length * run, length * 2])
          shape(c, path, null, color, width * (1 - .7 * gone))
        }
      }
      c.setLineDash([])
      const w = Math.min(430, (bounds.right - bounds.left) * .9) * (.72 + .28 * swell(s, .3, duration))
      c.globalAlpha = shown * swell(s, .35, 1) * .9
      softGlow(c, cx, cy - size * 2.5, w * .74, '#ff3d1cb0')
      c.drawImage(looming(0), cx - w / 2, cy - size * 1.6 - w * .72, w, w)

      if (!still) {
        for (let i = 0; i < 26; i++) {
          const p = (s * (.32 + i % 5 * .07) + i * .37) % 1
          const px = bounds.left + (i * 97 % 100) / 100 * (bounds.right - bounds.left)
          const dot = 3 + i % 4 * 1.6
          c.globalAlpha = shown * (1 - p) * swell(s, .3, .8)
          c.fillStyle = i % 3 ? '#ff8a32' : '#ffe9a0'
          c.fillRect(px + Math.sin(p * 7 + i) * 14, bounds.bottom - p * (bounds.bottom - bounds.top), dot, dot * 1.5)
        }
      }
      if (s < hit - .16) return
      const slam = swell(s, hit - .16, hit) ** 2
      const left = bounds.left - 20, right = bounds.right + 20, teeth = 9
      const plate = new Path2D()
      for (let i = 0; i <= teeth; i++) plate.lineTo(left + (right - left) * i / teeth, cy - high / 2 + (i % 2 ? -11 : 7) + (i % 3) * 3)
      for (let i = teeth; i >= 0; i--) plate.lineTo(left + (right - left) * i / teeth, cy + high / 2 + (i % 2 ? 11 : -7) - (i % 3) * 3)
      plate.closePath()
      c.globalAlpha = shown * slam
      shape(c, plate, '#1c0408f0', '#ff5a1e', 7)
      shape(c, plate, null, '#ffe9a0', 2)
      drawTitle(c, name, 'FINAL BOSS · THE RIFT TEARS OPEN', cx, cy, size, '#ff9a5c', 3.2 - 2.2 * slam)
      if (still) return
      const shock = swell(s, hit, hit + .7)
      if (!shock || shock === 1) return
      c.globalAlpha = 1 - shock
      softGlow(c, cx, cy, 420 * (1 - shock) + 60, '#fff0c0')
      for (const [i, color] of ['#ffffff', '#ff9a3c'].entries()) {
        const r = 760 * Math.sqrt(shock) * (1 - i * .22)
        oval(c, cx, cy, r, r, null, color, 16 * (1 - shock) + 1)
      }
    }

    // A mini-boss tears the portal in its own color.
    const heralds = chief => {
      const { color } = Forces.chiefs[chief]
      return { colors: [color, '#ffffff', color, color, '#ffffff'] }
    }

    // By name where ships share a type, or else by type. Bosses missing here arrive with the plain flare and plate.
    const entrances = {
      Mothership: { kind: 'mothershipEntrance', duration: 2.6, colors: ['#5af2ff', '#ffffff', '#6ef3ff', '#8f7dff', '#c4fbff'] },
      regent: { kind: 'regentEntrance', duration: 2.8, colors: ['#ffc53d', '#ffffff', '#ffe27a', '#b86bff', '#fff0b0'] },
      titan: { kind: 'titanEntrance', duration: 3.2, colors: ['#ff4a1c', '#ffffff', '#ffb04a', '#ff3d1c', '#ffd9a0'] }
    }

    function drawMaster(c, { x, y, level }, t) {
      const still = reducedMotion.matches
      const top = level === 5
      const p = still ? .45 : t
      const fade = Math.min(1, 3.2 * (1 - t))
      const [light, bright] = top ? ['#ffd35c', '#fff3b0'] : ['#9fd0ff', '#ffffff']
      const rise = 1 - (1 - swell(p, 0, .3)) ** 3
      const w = (top ? 150 : 110) * (1 - .75 * swell(p, .25, .9)), high = (top ? 300 : 230) * rise

      c.globalAlpha = fade * .9
      c.drawImage(beam(light), x - w / 2, y + 34 - high, w, high)
      if (top) {
        const r = 150 * rise
        c.save()
        c.translate(x, y)
        c.rotate(p * 1.1)
        c.globalAlpha = fade * .85
        c.drawImage(rays(light), -r, -r, r * 2, r * 2)
        c.restore()
      }
      c.globalAlpha = 1 - swell(p, .1, .6)
      softGlow(c, x, y, top ? 130 : 96, bright)
      for (let i = 0; i < (top ? 3 : 2); i++) {
        const q = swell(p, i * .1, .6 + i * .1)
        if (!q || q === 1) continue
        c.globalAlpha = 1 - q
        const r = 40 + (top ? 120 : 76) * Math.sqrt(q)
        oval(c, x, y, r, r, null, i % 2 ? light : bright, 9 * (1 - q) + 1)
      }
      c.globalAlpha = fade
      const count = top ? 12 : 8
      for (let i = 0; i < count; i++) {
        const a = i * Math.PI * 2 / count - Math.PI / 2, d = 44 + (top ? 92 : 62) * Math.sqrt(p)
        star(c, x + Math.cos(a) * d, y + Math.sin(a) * d, (i % 2 ? 6 : 9) * (1 - .6 * p), i % 2 ? bright : light, ink, 1.6)
      }
      const roof = Math.max(bounds.top + 64, y - 66)
      if (top) {
        const land = 1 - (1 - swell(p, .05, .4)) ** 3
        c.drawImage(crown(0), x - 38, roof - 64 - 80 * (1 - land), 76, 56)
      }
      drawLabel(c, 'LEVEL ' + level, x, roof + 8, top ? '#ffe27a' : '#dcecff', top ? 27 : 23, top ? 19 : 16)
    }

    function drawNuke(c, { x, y, age, duration, pads }) {
      const still = reducedMotion.matches
      const s = still ? .75 : age
      const fade = 1 - swell(age, duration - .9, duration)
      const rise = 1 - (1 - swell(s, .1, 1.5)) ** 2
      const height = Math.max(70, Math.min(190, y - bounds.top - 70)) * rise
      const wide = 70 + 62 * rise

      c.globalAlpha = fade * .8
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5, r = 40 + 210 * Math.sqrt(swell(s, .05, 1.4))
        drawPuff(c, 'cloud', x + Math.cos(a) * r, y + Math.sin(a) * r * .34, 34 + 22 * rise)
      }
      if (!still) {
        for (const [from, color, width] of [[0, '#ffffff', 16], [.14, '#ffcf6b', 11], [.3, '#ff7d4d', 7]]) {
          const t = swell(s, from, from + 1.05)
          if (!t || t === 1) continue
          c.globalAlpha = 1 - t
          oval(c, x, y, 980 * t, 980 * t, null, color, width * (1 - t) + 2)
        }
      } else {
        c.globalAlpha = fade
        oval(c, x, y, 250, 250, null, '#ffcf6b', 6)
      }
      const { pads: sites } = map
      c.globalAlpha = fade
      for (const pad of pads || []) {
        const [px, py] = sites[pad]
        if (s < Math.hypot(px - x, py - y) / 950) continue
        drawEnemyBurn(c, { x: px - 14, y: py + 8 }, 60)
        drawEnemyBurn(c, { x: px + 15, y: py + 3 }, 74)
      }
      if (rise) {
        const high = (height + 74) * 1.12, across = 280 * (.45 + .6 * rise)
        softGlow(c, x, y - height, wide * 1.5, '#ff8a3cc0')
        c.globalAlpha = fade
        c.drawImage(mushroom(0), x - across / 2 + Math.sin(s * 3) * 2, y + 26 - high, across, high)
        c.globalAlpha = fade * (1 - swell(s, .2, 1.6))
        drawPuff(c, 'fireball', x, y - height, wide * 1.1)
      }
      const burst = 1 - swell(s, .12, .95)
      if (burst) {
        c.globalAlpha = burst
        softGlow(c, x, y, 130 + 170 * swell(s, 0, .3), '#fffbe0')
      }
    }

    const effects = {
      wreck: drawWreck,
      bossFall: drawBossFall,
      plate: drawPlate,
      portal: drawPortalFlare,
      mothershipEntrance: drawMothershipEntrance,
      regentEntrance: drawRegentEntrance,
      titanEntrance: drawTitanEntrance,
      master: drawMaster,
      nuke: drawNuke,
      inbound: (c, { x, y }, t) => drawJets(c, bounds.left - 100 + (x - bounds.left + 160) * t, y),
      earned(c, { x, y, gold: sum, merit }, t) {
        c.globalAlpha = Math.min(1, 4 * (1 - t))
        const text = '+' + sum + (merit ? ' ★' + (merit > 1 ? merit : '') : '')
        drawLabel(c, text, x, y - (reducedMotion.matches ? 0 : 30 * Math.sqrt(t)), '#ffe27a', 17, 14)
      },
      closeCall(c, { x, y }, t) {
        c.globalAlpha = Math.min(1, 4 * (1 - t))
        drawLabel(c, 'CLOSE CALL', x, y - (reducedMotion.matches ? 0 : 10 * t), '#8dfff0', 17, 13)
      },
      leak(c, { x, y, lives }, t) {
        const p = reducedMotion.matches ? .4 : Math.sqrt(t)
        softGlow(c, x, y, 110 * (1 - p) + 20, '#ff3d5fd0')
        for (const r of [40, 74]) oval(c, x, y, r * (.5 + p), r * (.5 + p), null, '#ff8fa4', 6 * (1 - p) + .5)
        c.globalAlpha = Math.min(1, 4 * (1 - t))
        drawLabel(c, '−' + lives, x - 8, y - 52, '#ff8fa4', 25, 19)
      },
      aiming(c, { x, y }, t) {
        const r = reducedMotion.matches ? 66 : 96 - 34 * t
        oval(c, x, y, r, r, null, '#ff5f7d', 5)
      },
      pin(c, { x, y }, t) {
        const p = reducedMotion.matches ? .4 : t
        softGlow(c, x, y, 70 * (1 - p) + 10, '#ff2d55d0')
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4 + .3, near = 34 + 26 * p, far = near + 22 * (1 - p)
          shape(c, `M${x + Math.cos(a) * near} ${y + Math.sin(a) * near}L${x + Math.cos(a) * far} ${y + Math.sin(a) * far}`, null, '#ffb0c0', 4)
        }
      },
      free(c, { x, y, by }, t) {
        const p = reducedMotion.matches ? .5 : Math.sqrt(t)
        const byHero = by === 'hero'
        oval(c, x, y, 34 + 40 * p, 30 + 36 * p, null, byHero ? '#fff3a8' : '#b8c6e4', (byHero ? 7 : 3) * (1 - p) + .4)
        if (!byHero) return
        softGlow(c, x, y, 84 * (1 - t) + 6, '#ffd35cc0')
        c.beginPath()
        for (let i = 0; i < 10; i++) {
          const a = i * Math.PI / 5, near = 40 + 34 * p, far = near + 22 * (1 - p) + 2
          c.moveTo(x + Math.cos(a) * near, y + Math.sin(a) * near)
          c.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far)
        }
        stroke(c, gold, 4)
        c.globalAlpha = Math.min(1, 4 * (1 - t))
        drawLabel(c, 'BACK UP!', x, y - 46 - (reducedMotion.matches ? 0 : 12 * p), '#ffe27a', 22, 17)
      },
      rift(c, { x, y }, t) {
        const p = reducedMotion.matches ? .4 : t
        c.translate(x, y)
        c.rotate(view.rift?.turn ?? 0)
        softGlow(c, 0, 0, 120 * (1 - p) + 14, '#6dffc8e0')
        for (const r of [44, 70]) oval(c, 0, 0, r * (.4 + .5 * p), r * (.7 + .6 * p), null, '#d6fff0', 6 * (1 - p) + .5)
      },
      bolt(c, { from, x, y, pierces }, t) {
        const path = 'M' + from.x + ' ' + from.y + 'L' + x + ' ' + y
        shape(c, path, null, pierces ? '#8cf6ffaa' : '#ffd35c99', (6 * (1 - t) + 1.2) * zoom)
        shape(c, path, null, '#ffffff', 1.7 * zoom)
        softGlow(c, x, y, 14, pierces ? '#9cf8ffcc' : '#ffe58ccc')
      },
      promote: drawPromotion,
      barrage: drawBarrage,
      down(c, { x, y }, t) {
        const still = reducedMotion.matches
        softGlow(c, x, y, still ? 90 : 170 * (1 - t) + 12, '#9cf8ffaa')
        if (!still) {
          for (const [i, color] of ['#ffffff', '#67f3ff', '#f472ff', gold].entries()) {
            const r = (42 + i * 36) * Math.sqrt(t)
            oval(c, x, y, r, r * .62, null, color, 5.5 * (1 - t))
          }
        }
        drawLabel(c, 'SALVAGE READY!', x, Math.max(46, y - 14 - (still ? 0 : 16 * t)), '#ffe88a', 18)
      },
      shard(c, { x, y, vx, vy, color, age }) {
        c.translate(x + vx * age, y + vy * age + 95 * age * age)
        c.rotate(age * 7)
        c.fillStyle = color
        c.fillRect(-4.5, -2.2, 9, 4.4)
      },
      escape(c, { x, y }, t) {
        for (let i = 0; i < 3; i++) {
          const r = (24 + i * 14) * (reducedMotion.matches ? .6 : 1 - t)
          oval(c, x, y, r * .7, r, null, i === 1 ? '#ffffff' : cyan, 2.5)
        }
        drawLabel(c, 'UFO ESCAPED', Math.max(84, x + 68), Math.max(42, y + 18), '#a9efff', 13)
      },
      ufoHit(c, { x, y }, t) {
        const r = 8 + 18 * (reducedMotion.matches ? .5 : t)
        softGlow(c, x, y, r, '#ffdf88cc')
        oval(c, x, y, r * .7, r * .7, null, '#fff8c8', 2.4 * (1 - t))
      },
      tech(c, { x, y, id, from, to }, t) {
        const r = from + (to - from) * (reducedMotion.matches ? 1 : Math.sqrt(t))
        if (id === 'scope') c.setLineDash([10, 7])
        oval(c, x, y, r, r, techColors[id] + '18', techColors[id], 3.8 * (1 - t))
      }
    }

    function drawSparks(c, step, beat) {
      let keep = 0
      for (const spark of sparks) {
        spark.age += spark.real ? beat : step
        if (spark.age >= spark.duration) continue
        sparks[keep++] = spark
        if (spark.age < 0) {
          c.drawImage(Art[spark.type], spark.x - spark.size / 2, spark.y - 5 - spark.size / 2, spark.size, spark.size)
          continue
        }
        const t = spark.age / spark.duration
        c.save()
        c.globalAlpha = 1 - t
        effects[spark.kind](c, spark, t)
        c.restore()
      }
      sparks.length = keep
    }

    function addSpark(spark) {
      if (sparks.length >= 120) sparks.shift()
      const added = { age: -(spark.delay || 0), ...spark }
      sparks.push(added)
      return added
    }

    function addUfoWreck({ kind, x, y }) {
      addSpark({ kind, x, y, duration: 1.4 })
      if (reducedMotion.matches) return
      for (let i = 0; i < 18; i++) {
        const a = i * Math.PI / 9 + i % 3 * .08
        const speed = 65 + i % 5 * 28
        addSpark({
          kind: 'shard', x, y,
          vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 18,
          color: ['#67f3ff', '#f472ff', gold, '#c1fb65'][i % 4],
          duration: .85 + i % 4 * .12
        })
      }
    }

    function addTechPulse({ game }, id) {
      const { pads } = map
      for (const [pad, tower] of game.towers.entries()) {
        if (!tower) continue
        const [x, y] = pads[pad]
        const scope = id === 'scope'
        const to = scope ? Siege.engine(mode).stats(tower, game).range : 110
        addSpark({ kind: 'tech', id, x, y, from: scope ? to * .75 : 24, to, duration: scope ? 1.5 : 1.05 })
      }
    }

    // The caller resizes afterwards, which paints the new ground.
    function setMap(key) {
      sector = key
      base.setMap(key)
      reset()
    }

    // The way the road runs where the rift stands, which differs on every map.
    function riftOf(run) {
      const rift = Siege.rift(run)
      if (!rift) return null
      const { at, lane = 0 } = Forces.maps[run.game.sector].rift
      const ahead = Siege.engine(run.mode).locate(run.game, at + 10, lane)
      return { ...SiegeView.event(look, rift), turn: SiegeView.heading(look, ahead.x - rift.x, ahead.y - rift.y) }
    }

    // Past this many pixels a slow device spends its whole frame filling the canvas.
    const enough = { phone: 1.2e6, larger: 2.1e6 }

    function density({ width, height }) {
      const area = width * height
      return Math.min(devicePixelRatio, Math.max(1, Math.sqrt(enough[area < 4e5 ? 'phone' : 'larger'] / area)))
    }

    function resize(fit) {
      const { room, scale, left, top } = fit
      // Effects remember where they were drawn, so a turned map starts without them.
      if (look !== fit.view) {
        base.reset()
        sparks.length = volleys.length = 0
      }
      look = fit.view
      map = SiegeView.sector(look, Game.sector({ sector }))
      bounds = { left: -left / scale, top: -top / scale, right: (room.width - left) / scale, bottom: (room.height - top) / scale }
      unitsPerPixel = 1 / scale
      zoom = Math.min(1.55, Math.max(1, unitsPerPixel / 1.45))
      base.setFrame(fit, density(room))
    }

    function animate(events, run) {
      useRules(run)
      const hero = SiegeView.event(look, run.hero)
      const shared = []
      let source = 'bullet', strike = null
      for (const event of events.map(happening => SiegeView.event(look, happening))) {
        const { kind, x, y } = event
        if (kind === 'shot' && !run.game.towers[event.pad]?.unit) shared.push(event)
        else if (kind === 'shot') addShot(event, run)
        else if (kind === 'pop') {
          const killer = event.pad === undefined ? null : run.game.towers[event.pad]
          addDeath(event, event.nuke ? 'blast' : killer?.unit ? ending(killer.unit) : source, run, event.pad === undefined && strike)
        } else if (kind === 'leak') {
          addSpark({ kind, x, y, lives: event.toll ?? rules.enemies[event.type].lives, duration: .9 })
          shake(4, 260)
        } else if (kind === 'boss') {
          const { type, name, chief } = event
          const { colors, ...entrance } = chief ? heralds(chief) : entrances[name] || entrances[type] || {}
          addSpark({ kind: 'portal', x, y, colors, duration: 1.1, real: true })
          if (entrance.kind) addSpark({ ...entrance, x, y, name, real: true })
          // Twins share one plate.
          else if (!chief || !sparks.some(spark => spark.kind === 'plate' && spark.chief === chief)) addSpark({ kind: 'plate', name, chief, duration: chief ? 2.2 : 1.9, real: true })
        } else if (kind === 'inbound') {
          addSpark({ ...event, duration: event.seconds, real: true })
        } else if (kind === 'nuke') {
          addSpark({ ...event, duration: 3.4, real: true })
          for (const pad of event.pads) scorched.set(pad, run.game.wave)
          shake(10, 900)
        } else if (kind === 'aiming' || kind === 'pin' || kind === 'rift') {
          addSpark({ ...event, duration: .5 })
        } else if (kind === 'free') {
          addSpark({ ...event, duration: event.by === 'hero' ? 1.1 : .4 })
        } else if (kind === 'bolt') {
          source = 'bullet'
          strike = null
          const kit = Siege.kit(run)
          const reach = rifleLength(kit)
          pose.facing = x < hero.x ? -1 : 1
          pose.aim = Math.max(-1.1, Math.min(1.1, Math.atan2(y - (hero.y - 33 * zoom), Math.abs(x - hero.x))))
          pose.hold = .5
          pose.flash = .08
          addSpark({
            kind, x, y, pierces: kit.pierces, duration: .16,
            from: {
              x: hero.x + pose.facing * (3 + Math.cos(pose.aim) * reach) * zoom,
              y: hero.y + (Math.sin(pose.aim) * reach - 33) * zoom
            }
          })
        } else if (kind === 'master') {
          addSpark({ ...event, duration: event.level === 5 ? 1.9 : 1.4 })
        } else if (kind === 'promote') {
          addSpark({ ...event, duration: event.rank >= 6 ? 2.2 : 1.6 })
        } else if (kind === 'barrage') {
          source = 'blast'
          strike = event
          addSpark({ ...event, duration: event.air ? 1.1 : .95 })
          if (event.air) shake(8, 420)
        } else if (kind === 'down') {
          addUfoWreck(event)
        } else if (kind === 'escape') {
          addSpark({ ...event, duration: .9 })
        } else shared.push(event)
      }
      base.animate(shared, run.game)
    }

    function noticeChanges(run) {
      const { ufo, game } = run
      const hp = ufo?.status === 'flying' ? ufo.hp : null
      if (hp !== null && ufoHp !== null && hp < ufoHp) {
        ufoFlash = .12
        ufoJolt = 1
        addSpark({ kind: 'ufoHit', x: ufo.x, y: ufo.y, duration: .22 })
      }
      ufoHp = hp

      const tech = game.tech.at(-1) ?? null
      if (tech && lastTech !== undefined && tech !== lastTech) addTechPulse(run, tech)
      lastTech = tech
    }

    function movePose({ hero }, step) {
      pose.hold = Math.max(0, pose.hold - step)
      pose.flash = Math.max(0, pose.flash - step)
      if (!hero.target) pose.stride = 0
      else if (step) {
        const dx = hero.target[0] - hero.x
        pose.stride += step * 13
        if (!pose.hold && Math.abs(dx) > 2) pose.facing = Math.sign(dx)
      }
      if (!pose.hold) pose.aim *= Math.max(0, 1 - step * 6)
    }

    // marks.doomed and marks.partners list the pads to draw a skull or a glow over.
    function draw(run, pad = null, dt = 0, preview = null, marks = {}) {
      const step = run.paused ? 0 : Math.min(.1, dt)
      const now = performance.now()
      const beat = clock === null || !step ? 0 : Math.min(.1, (now - clock) / 1000)
      clock = now
      time += step
      sway = reducedMotion.matches ? 0 : time
      ufoFlash = Math.max(0, ufoFlash - step)
      ufoJolt = Math.max(0, ufoJolt - step * 6)
      useRules(run)

      // Rules read the run itself. Everything below draws from the copy the player sees.
      const seen = SiegeView.look(look, run)
      const kit = Siege.kit(run)
      view = {
        run: seen, marks, kit,
        preview: preview && SiegeView.event(look, preview),
        rift: riftOf(run),
        rallied: Siege.rallied(run),
        charged: Siege.canBarrage(run),
        boost: pad => Command.boost(run, kit, pad),
        targets: pad !== null && run.game.towers[pad] ? Siege.engine(run.mode).aimedAt(run.game, pad).map(target => SiegeView.event(look, target)) : [],
        uplinks: run.intercept ? [...run.game.towers.keys()].filter(i => Siege.canReachUfo(run, i)) : []
      }
      movePose(seen, step)
      noticeChanges(seen)
      base.draw(seen.game, pad, null, step, false)
      drawUfo(pen, seen, view.uplinks)
      drawVolleys(pen, step)
      drawSparks(pen, step, beat)
    }

    function reset() {
      base.reset()
      sparks.length = volleys.length = aims.length = 0
      batches = new Map()
      scorched.clear()
      earned = clock = null
      lastCall = -Infinity
      heroFade = 1
      Object.assign(pose, { stride: 0, facing: -1, aim: 0, hold: 0, flash: 0 })
      time = ufoFlash = ufoJolt = 0
      ufoHp = null
      lastTech = undefined
    }

    return { resize, setMap, draw, animate, reset }
  }

  return { icon, field, weapon, ending }
})()

if (typeof module !== 'undefined') module.exports = SiegeArt
