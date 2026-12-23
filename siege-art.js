const SiegeArt = (() => {
  const gold = '#ffd35c'
  const cyan = '#6ef3ff'
  const warmAmber = '#ff9f4d'

  const UNITS = {
    infantry:   { color: '#b6ff5c', plate: '#4c6d4a', trim: '#d7ff99', rotate: true,  flip: true  },
    gunner:     { color: '#ffd24c', plate: '#755c2e', trim: '#ffe994', rotate: true,  flip: false },
    nest:       { color: '#ffe066', plate: '#8c6927', trim: '#fff4a8', rotate: true,  flip: false },
    minigun:    { color: '#ffae34', plate: '#7c4428', trim: '#ffd875', rotate: true,  flip: false },
    demolition: { color: '#ff8a42', plate: '#6e3e32', trim: '#ffc28f', rotate: true,  flip: false },
    mortar:     { color: '#ff6a33', plate: '#5c3430', trim: '#ffb58a', rotate: false, flip: false },
    rocket:     { color: '#ff4e63', plate: '#592d40', trim: '#ff9ca6', rotate: true,  flip: false },
    marksman:   { color: '#58e8ff', plate: '#345473', trim: '#b8f7ff', rotate: true,  flip: true  },
    sniper:     { color: '#32d8ff', plate: '#29486b', trim: '#9ef2ff', rotate: true,  flip: true  },
    railgun:    { color: '#8ef9ff', plate: '#394f82', trim: '#e0feff', rotate: true,  flip: false },
    chemical:   { color: '#9dff44', plate: '#446334', trim: '#d2ff96', rotate: true,  flip: true  },
    flame:      { color: '#ff642e', plate: '#782e26', trim: '#ffbe6b', rotate: true,  flip: true  },
    acid:       { color: '#69ff3d', plate: '#2d5c35', trim: '#c7ff9e', rotate: true,  flip: true  },
    science:    { color: '#78b8ff', plate: '#3e477d', trim: '#c4e0ff', rotate: false, flip: false },
    cryo:       { color: '#54eeff', plate: '#295e8f', trim: '#c4fcff', rotate: false, flip: false },
    tesla:      { color: '#c68aff', plate: '#4d3282', trim: '#edd1ff', rotate: false, flip: false }
  }

  const weapons = {
    infantry: 'tracer', gunner: 'tracer', nest: 'tracer', minigun: 'tracer',
    marksman: 'precise', sniper: 'precise', railgun: 'rail', demolition: 'lob', mortar: 'lob', rocket: 'rocket',
    chemical: 'spray', flame: 'fire', acid: 'acid', science: 'frost', cryo: 'frost', tesla: 'bolt'
  }
  const weapon = unit => weapons[unit] || 'tracer'
  const endings = { lob: 'blast', rocket: 'blast', spray: 'fire', fire: 'fire', acid: 'fire', frost: 'cold' }
  const ending = unit => endings[weapons[unit]] || 'bullet'

  // A platoon fires from its lead squad and both flanks in turn.
  const formation = [[0, -13], [-32, 11], [32, 11]]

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
      star(c, 0, 0, 10, color, ink, 2)
    }
  }

  const rankBadge = once(rank => surface(34, 34, c => {
    const top = rank === 6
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

  function drawUnitPlatform(c, id) {
    const { color, plate, trim } = UNITS[id]
    const tier = Forces.units[id].level
    glow(c, 0, 4, tier === 3 ? 62 : tier === 2 ? 56 : 48, color + (tier === 3 ? '5c' : '40'))
    oval(c, 0, 15, tier === 3 ? 50 : 45, tier === 3 ? 34 : 30, '#040819c8')

    if (tier === 1) {
      oval(c, 0, 4, 38, 29, gradient(c, -22, 32, '#627c68', '#2a3b34', '#121c29'), ink, 4.5)
      oval(c, 0, 3, 33, 24, '#132036', color + 'b0', 2)
      for (const [bx, by, rot] of [[-26, 8, .55], [26, 8, -.55], [-21, -13, -.45], [21, -13, .45]]) {
        c.save()
        c.translate(bx, by)
        c.rotate(rot)
        oval(c, 0, 0, 13, 7, gradient(c, -7, 7, '#a7b47c', '#636d47', '#353e2b'), ink, 2.5)
        shape(c, 'M-7 -2Q0 -5 7 -2', null, '#dce4b5', 1.6)
        c.restore()
      }
      shape(c, 'M-12 24L0 30L12 24', null, ink, 6)
      shape(c, 'M-12 24L0 30L12 24', null, color, 2.8)
      return
    }

    if (tier === 3) {
      mirrored(c, () => {
        shape(c, 'M30 -16L52 -4L50 18L34 31L22 20Z', gradient(c, -18, 30, '#9db4d8', plate, '#141e38'), ink, 4)
        shape(c, 'M40 -3L47 2V14L38 22', null, color, 3)
      })
    }

    const rim = tier === 3
      ? 'M-46 -4L-32 -25H32L46 -4V18L28 36H-28L-46 18Z'
      : 'M-42 -3L-29 -22H29L42 -3V16L25 32H-25L-42 16Z'
    shape(c, rim, gradient(c, -26, 36, '#8da7cc', plate, '#131d36'), ink, 5)
    shape(c, rim, null, color, 2.6)
    const inner = tier === 3
      ? 'M-39 -3L-27 -19H27L39 -3V14L24 28H-24L-39 14Z'
      : 'M-35 -2L-24 -16H24L35 -2V12L21 25H-21L-35 12Z'
    shape(c, inner, '#0f1932', '#ffffff24', 1.4)

    mirrored(c, () => {
      shape(c, tier === 3 ? 'M41 4V14L29 26' : 'M37 4V12L26 22', null, trim, 3.2)
      oval(c, tier === 3 ? 34 : 30, -14, 3.4, 3.4, color, ink, 1.6)
    })

    if (tier === 2) {
      for (const y of [22, 28]) {
        shape(c, 'M-14 ' + y + 'L0 ' + (y + 6) + 'L14 ' + y, null, ink, 5.5)
        shape(c, 'M-14 ' + y + 'L0 ' + (y + 6) + 'L14 ' + y, null, color, 2.5)
      }
    } else {
      shape(c, 'M-26 26H26L18 37H-18Z', gradient(c, 26, 37, '#ffe985', '#d9992b'), ink, 3)
      star(c, 0, 31, 7.2, '#fff9cc', ink, 1.8)
    }
  }

  function drawUnitWeapon(c, id) {
    const { color, plate, trim } = UNITS[id]
    const metal = steel(c)
    const darkMetal = gradient(c, -18, 22, '#697fa6', '#2a3a5e', '#111930')
    const bright = gradient(c, -22, 20, '#ffffff', trim, color)

    if (id === 'infantry') {
      oval(c, -4, 3, 18, 16, gradient(c, -14, 18, '#7a9e6c', plate, '#203126'), ink, 3.2)
      shape(c, 'M-14 -3H6', null, color, 3)
      slab(c, -2, -1, 35, 9, 3, metal, ink, 2.8)
      shape(c, 'M5 3.5H27', null, color, 2.6)
      oval(c, 33, 3.5, 3, 4.2, color, ink, 1.8)
      oval(c, -6, -12, 13, 12, gradient(c, -24, 0, '#b5d69c', '#587854', '#26392c'), ink, 3)
      shape(c, 'M-2 -16H8Q10 -11 7 -7H-2Z', gradient(c, -16, -7, '#f2ffff', '#4fefff'), ink, 2)
      shape(c, 'M-14 -18Q-8 -23 -1 -21', null, '#eefad9', 2.2)
      return
    }

    if (id === 'gunner') {
      shape(c, 'M-24 -16L-8 -24H14L22 -12V12L14 24H-8L-24 16Z', darkMetal, ink, 3.2)
      shape(c, 'M-18 -13H10V13H-18Z', gradient(c, -14, 14, '#c4a45c', plate, '#302514'), ink, 2.4)
      shape(c, 'M-16 14Q-6 27 8 18', null, ink, 8.5)
      shape(c, 'M-16 14Q-6 27 8 18', null, '#ffcf48', 4.5)
      for (const y of [-9, 9]) {
        slab(c, 6, y - 4.5, 34, 9, 2.5, metal, ink, 2.8)
        for (const vx of [14, 20, 26]) shape(c, 'M' + vx + ' ' + (y - 2) + 'V' + (y + 2), null, ink, 2)
        oval(c, 40, y, 3.4, 5, color, ink, 1.8)
      }
      oval(c, -4, 0, 10, 10, metal, ink, 2.6)
      oval(c, -4, 0, 5, 5, color)
      return
    }

    if (id === 'nest') {
      for (const y of [-21, 21]) {
        oval(c, -2, y, 13, 8, gradient(c, y - 8, y + 8, '#ffe994', '#b8842a', '#4a3210'), ink, 2.8)
        shape(c, 'M-8 ' + y + 'H4', null, '#fff8c8', 2)
      }
      for (const y of [-10, 10]) {
        slab(c, 10, y - 5, 34, 10, 2.5, metal, ink, 3)
        shape(c, 'M16 ' + y + 'H34', null, color, 2.8)
        oval(c, 44, y, 3.6, 5.4, '#fff29e', ink, 2)
      }
      shape(c, 'M-28 -16L-12 -27H16L27 -13V13L16 27H-12L-28 16Z',
        gradient(c, -28, 28, '#e3efff', '#889bb8', '#3c4c6b', '#1a233b'), ink, 3.5)
      shape(c, 'M14 -16H24V16H14Z', ink)
      shape(c, 'M17 -13V13', null, color, 3)
      oval(c, -6, 0, 13, 13, gradient(c, -14, 14, '#ffe985', '#a67524'), ink, 2.6)
      oval(c, -6, 0, 7, 7, '#273552', trim, 1.8)
      return
    }

    if (id === 'minigun') {
      oval(c, -16, 15, 14, 12, gradient(c, 3, 27, '#ffb838', '#99471d'), ink, 3)
      shape(c, 'M-24 15H-8', null, '#ffe694', 2.4)
      shape(c, 'M-26 -14L-10 -22H12L16 -12V12L12 22H-10L-26 14Z', darkMetal, ink, 3.2)
      for (const y of [-11, -5.5, 0, 5.5, 11]) {
        shape(c, 'M8 ' + y + 'H43', null, ink, 6.2)
        shape(c, 'M9 ' + y + 'H41', null, Math.abs(y) === 11 ? '#91a9cf' : '#e6f4ff', 2.8)
        oval(c, 43, y, 2.6, 2.6, '#ff7326')
      }
      for (const x of [19, 34]) {
        slab(c, x - 3, -15, 6, 30, 2.5, gradient(c, -15, 15, '#fff0a6', '#ffb433', '#7a3c16'), ink, 2.4)
      }
      softGlow(c, 43, 0, 15, '#ff8c3388')
      oval(c, -8, 0, 10, 10, bright, ink, 2.6)
      return
    }

    if (id === 'demolition') {
      shape(c, 'M-10 -23L10 -26L14 -14V14L10 26L-10 23L-18 10V-10Z',
        gradient(c, -26, 26, '#c7b5ad', plate, '#29191a'), ink, 3.2)
      for (const y of [-18, 18]) {
        oval(c, -16, y, 10, 5.5, gradient(c, y - 5, y + 5, '#ffd08a', '#ff6e2e', '#992818'), ink, 2.4)
        oval(c, -9, y, 3, 3.6, '#fff4b8')
      }
      slab(c, -4, -12, 38, 24, 5, metal, ink, 3.2)
      shape(c, 'M4 -12V12M18 -12V12', null, color, 3.2)
      oval(c, 35, 0, 7, 14, '#3d4f73', ink, 2.8)
      oval(c, 37, 0, 4.5, 10, ink, color, 2.2)
      oval(c, 37, 0, 2.6, 6, '#ffe099')
      return
    }

    if (id === 'mortar') {
      shape(c, 'M-28 16L0 -2L28 16L18 26H-18Z', darkMetal, ink, 3.2)
      for (const [sx, sy] of [[-26, 10], [-18, 16], [-10, 20]]) {
        oval(c, sx, sy, 5, 9, gradient(c, sy - 9, sy + 9, '#ffdf88', '#ff692b', '#8f2518'), ink, 2.2)
      }
      c.save()
      c.translate(4, 6)
      c.rotate(-0.78)
      shape(c, 'M-16 14L4 -20', null, ink, 7)
      shape(c, 'M-16 14L4 -20', null, '#9fb6d8', 3)
      slab(c, -14, -42, 28, 48, 7, gradient(c, -42, 6, '#ebf7ff', '#7d92b8', '#2f3f66', '#161e36'), ink, 3.5)
      shape(c, 'M-14 -16H14M-14 -26H14', null, color, 4)
      oval(c, 0, -42, 16, 8, '#3b4f75', ink, 3)
      oval(c, 0, -42, 11, 5.2, ink, '#ffb46e', 2.2)
      oval(c, 0, -42, 6, 3, '#fff0b0')
      c.restore()
      return
    }

    if (id === 'rocket') {
      shape(c, 'M-26 -13L-14 -21H6L12 0L6 21H-14L-26 13Z', darkMetal, ink, 3.2)
      slab(c, -14, -22, 42, 44, 6, gradient(c, -22, 22, '#99adc9', plate, '#1c182c'), ink, 3.5)
      shape(c, 'M-8 -18H12', null, '#ff9ea8', 2.5)
      for (const y of [-13, 0, 13]) {
        for (const x of [16, 28]) {
          oval(c, x, y, 7.5, 5.2, ink)
          oval(c, x + 2, y, 5.5, 4, gradient(c, y - 4, y + 4, '#fff0a8', '#ff5454', '#9e1930'), ink, 1.6)
          oval(c, x + 4.5, y - 1, 1.8, 1.5, '#ffffff')
        }
      }
      shape(c, 'M-28 -10L-18 -6M-28 0H-18M-28 10L-18 6', null, '#ff9a59', 2.8)
      return
    }

    if (id === 'marksman') {
      oval(c, -8, 4, 17, 15, gradient(c, -12, 18, '#5f87b0', plate, '#182942'), ink, 3)
      slab(c, -12, 0, 52, 7.5, 2.5, metal, ink, 2.6)
      shape(c, 'M-2 3.5H34', null, color, 2.4)
      slab(c, 4, -9.5, 19, 7, 2.5, '#213556', ink, 2.2)
      oval(c, 23, -6, 3.2, 3.2, '#b8fcff', ink, 1.4)
      oval(c, -9, -11, 12.5, 11.5, gradient(c, -22, 0, '#b5e3ff', '#4b7aa6', '#1c3252'), ink, 2.8)
      shape(c, 'M-4 -14H5Q7 -10 4 -6H-4Z', '#70f7ff', ink, 1.8)
      return
    }

    if (id === 'sniper') {
      shape(c, 'M10 8L20 22M10 8L2 22', null, ink, 5.5)
      shape(c, 'M10 8L20 22M10 8L2 22', null, '#8ea7cc', 2.5)
      shape(c, 'M-26 14Q-22 -14 -4 -18L8 4L-14 18Z', gradient(c, -18, 18, '#5587ab', plate, '#172a45'), ink, 3)
      slab(c, -16, 0, 56, 7.5, 2.5, metal, ink, 2.8)
      slab(c, 38, -3, 12, 13.5, 2, '#31476e', ink, 2.4)
      shape(c, 'M42 -1V8M46 -1V8', null, color, 1.8)
      slab(c, 2, -12, 24, 9.5, 3, '#1e3357', ink, 2.4)
      oval(c, 26, -7.2, 4.6, 4.6, '#b8fcff', ink, 1.6)
      shape(c, 'M26 -14V0M19 -7.2H33', null, '#ffffff', 1.8)
      oval(c, -11, -12, 12, 11, gradient(c, -23, -1, '#c8f0ff', '#3a6c99', '#162b4a'), ink, 2.8)
      shape(c, 'M-18 -17Q-11 -24 -2 -18', null, gold, 2.6)
      shape(c, 'M-6 -14H3Q5 -10 2 -7H-6Z', '#7ef7ff', ink, 1.6)
      return
    }

    if (id === 'railgun') {
      shape(c, 'M-28 -16L-8 -22H10V22H-8L-28 16Z', darkMetal, ink, 3.2)
      for (const y of [-11, 11]) {
        oval(c, -14, y, 8, 5, bright, ink, 2)
        slab(c, 0, y - 4.5, 46, 9, 2.5, metal, ink, 2.8)
        shape(c, 'M8 ' + y + 'H40', null, color, 2.5)
      }
      shape(c, 'M16 -14V14M32 -14V14', null, '#ffe47a', 3)
      softGlow(c, 26, 0, 20, '#78f7ff88')
      shape(c, 'M4 0H45', null, '#7ef7ff', 6)
      shape(c, 'M6 0H44', null, '#ffffff', 2.6)
      return
    }

    if (id === 'chemical') {
      for (const [cx, cy] of [[-18, -11], [-18, 9]]) {
        slab(c, cx - 10, cy - 7, 20, 14, 6, gradient(c, cy - 7, cy + 7, '#d8ff99', color, '#326e24'), ink, 2.6)
      }
      shape(c, 'M-10 -15H12V15H-10Z', darkMetal, ink, 3)
      shape(c, 'M-6 -11L4 -11L-2 -3L8 -3', null, '#ffe354', 3)
      slab(c, 8, -5, 28, 10, 3, metal, ink, 2.6)
      shape(c, 'M33 -9L42 -12V12L33 9Z', color, ink, 2.4)
      oval(c, 44, 0, 4, 6, '#e0ff9c')
      return
    }

    if (id === 'flame') {
      for (const [cx, cy] of [[-18, -13], [-18, 11]]) {
        slab(c, cx - 12, cy - 8, 24, 16, 7, gradient(c, cy - 8, cy + 8, '#ffc178', '#ff572b', '#8c1b1d'), ink, 2.8)
        shape(c, 'M' + (cx - 4) + ' ' + (cy - 8) + 'V' + (cy + 8), null, '#ffe385', 3)
      }
      shape(c, 'M-8 -12H14V12H-8Z', darkMetal, ink, 3)
      slab(c, 8, -6.5, 27, 13, 3, metal, ink, 2.8)
      shape(c, 'M15 -6V6M23 -6V6', null, '#ff9d47', 2.4)
      shape(c, 'M34 -11L42 -14V14L34 11Z', '#3b4a69', ink, 2.4)
      softGlow(c, 46, 0, 18, '#ff7326aa')
      shape(c, 'M40 -8Q54 -10 56 0Q54 10 40 8Q44 0 40 -8Z', '#ff6426', ink, 1.8)
      shape(c, 'M41 -4Q50 -4 51 0Q50 4 41 4Z', '#fff299')
      return
    }

    if (id === 'acid') {
      for (const cy of [-14, 14]) {
        oval(c, -15, cy, 13, 10, gradient(c, cy - 10, cy + 10, '#d8ff99', '#5cff33', '#1d6628'), ink, 2.8)
        oval(c, -19, cy - 3, 3, 2.4, '#f2ffd9')
        oval(c, -11, cy + 2, 2.4, 2.4, '#b8ff75')
      }
      shape(c, 'M-8 -13H14V13H-8Z', darkMetal, ink, 3)
      slab(c, 8, -6, 24, 12, 3, metal, ink, 2.6)
      shape(c, 'M30 -11L42 -15V15L30 11Z', gradient(c, -15, 15, '#c4ff88', color, '#206328'), ink, 2.6)
      softGlow(c, 45, 0, 16, '#6bff3d88')
      for (const [dx, dy, r] of [[46, -7, 3.2], [49, 0, 4], [46, 7, 3.2]]) {
        oval(c, dx, dy, r, r, '#c7ff8c', ink, 1.4)
      }
      return
    }

    if (id === 'science') {
      mirrored(c, () => {
        shape(c, 'M14 10L16 -14L29 -28L34 -6L24 12Z', metal, ink, 2.8)
        shape(c, 'M21 -8L28 -21L29 -7L22 4Z', color)
      })
      oval(c, 0, 8, 22, 11, darkMetal, ink, 3)
      oval(c, 0, 5, 15, 7, color)
      glow(c, 0, -14, 28, color + '66')
      shape(c, 'M0 -38L16 -14L0 8L-16 -14Z', bright, ink, 3)
      shape(c, 'M0 -34L-11 -14L0 -9Z', '#ffffff')
      shape(c, 'M0 -34L11 -14L0 4Z', '#2d7be8')
      return
    }

    if (id === 'cryo') {
      mirrored(c, () => {
        slab(c, 14, -14, 15, 28, 6, gradient(c, -14, 14, '#e3ffff', '#52eeff', '#1b64a6'), ink, 2.8)
        shape(c, 'M17 -2H26', null, '#ffffff', 2.4)
      })
      glow(c, 0, -16, 34, '#54eeff77')
      mirrored(c, () => {
        shape(c, 'M8 2L14 -28L25 -38L24 -12L15 6Z', bright, ink, 2.6)
      })
      shape(c, 'M0 -46L17 -18L9 8L0 14L-9 8L-17 -18Z', gradient(c, -46, 14, '#ffffff', '#78f7ff', '#1382d6'), ink, 3)
      shape(c, 'M0 -42L-11 -18L-2 -14Z', '#ffffff')
      shape(c, 'M0 -18V-30M-8 -21L8 -15M-8 -15L8 -21', null, '#ffffff', 2.4)
      return
    }

    mirrored(c, () => {
      shape(c, 'M16 2L31 -12L26 -24', null, ink, 6)
      shape(c, 'M16 2L31 -12L26 -24', null, '#b6c9e8', 2.8)
      oval(c, 26, -24, 5.5, 5.5, '#e8c4ff', ink, 2)
    })
    for (const [y, rx] of [[10, 20], [1, 18], [-8, 16]]) {
      oval(c, 0, y, rx, 6.5, gradient(c, y - 6, y + 6, '#ffe099', '#a67b4d', '#2b3859'), ink, 2.6)
    }
    glow(c, 0, -26, 36, '#c68aff88')
    oval(c, 0, -26, 20, 20, gradient(c, -46, -6, '#fff0ff', '#be6bff', '#4d2394'), ink, 3)
    shape(c, 'M4 -42L-10 -23H-1L-5 -10L11 -30H2Z', '#ffffff')
    shape(c, 'M-14 -31Q-11 -38 -5 -39', null, '#ffffff', 2.2)
  }

  const unitBase = once(id => surface(128, 128, c => {
    c.translate(64, 66)
    drawUnitPlatform(c, id)
  }))

  const unitHead = once(id => surface(128, 128, c => {
    c.translate(64, 64)
    drawUnitWeapon(c, id)
  }))

  const pinnedHead = once(id => surface(128, 128, c => {
    c.drawImage(unitHead(id), 0, 0, 128, 128)
    c.globalCompositeOperation = 'source-atop'
    c.fillStyle = '#1a1838b8'
    c.fillRect(0, 0, 128, 128)
  }))

  function drawPlatoonPlatform(c, id) {
    c.save()
    c.scale(1.22, 1.16)
    drawUnitPlatform(c, id)
    c.restore()
    mirrored(c, () => shape(c, 'M36 36L56 24L56 31L36 43Z', gold, ink, 2))
    for (const x of [-9, 0, 9]) star(c, x, 45, 5.4, '#fff3a8', ink, 1.4)
  }

  function drawFormation(c, id, angle) {
    for (const i of [1, 2, 0]) {
      const [x, y] = formation[i]
      c.save()
      c.translate(x, y - 6)
      if (i) c.scale(.72, .72)
      if (UNITS[id].rotate) c.rotate(angle)
      drawUnitWeapon(c, id)
      c.restore()
    }
  }

  const platoonBase = once(id => surface(168, 156, c => {
    c.translate(84, 80)
    drawPlatoonPlatform(c, id)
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

  const masterIcon = once(id => surface(96, 96, c => {
    if (id === 'hero') return drawHeroIcon(c)
    if (id === 'ufo') return drawUfoIcon(c)
    c.translate(48, 50)
    c.scale(.78, .78)
    drawUnitPlatform(c, id)
    c.translate(0, -6)
    if (UNITS[id].rotate) c.rotate(-0.48)
    drawUnitWeapon(c, id)
  }))

  const platoonIcon = once(id => surface(96, 96, c => {
    c.translate(48, 48)
    c.scale(.66, .66)
    drawPlatoonPlatform(c, id)
    drawFormation(c, id, -.48)
  }))

  function icon(id, { platoon = false } = {}) {
    const master = platoon ? platoonIcon(id) : masterIcon(id)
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
    const wounds = new WeakMap()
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
    let look = SiegeView.wide
    let map = Game.sector({ sector: 'vega' })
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
    base.setMap('vega')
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
    const trails = {
      tracer(c, { items, color }, t) {
        const tail = Math.min(.9, .1 + t)
        c.beginPath()
        for (const { from, x, y } of items) {
          c.moveTo(from.x + (x - from.x) * tail, from.y + (y - from.y) * tail)
          c.lineTo(x, y)
        }
        stroke(c, color + 'a0', (5 - 3 * t) * zoom)
        stroke(c, '#fffbe0', 1.8 * zoom)
        for (const { from, x, y } of items) {
          if (t < .4) softGlow(c, from.x, from.y, 13, color + 'c0')
          softGlow(c, x, y, 13 - 5 * t, '#fff3b0d0')
        }
      },
      precise(c, { items, color }, t) {
        lines(c, items)
        stroke(c, color + '80', (6 * (1 - t) + 1) * zoom)
        stroke(c, t < .35 ? '#ffffff' : color, (2 * (1 - t) + .6) * zoom)
        for (const { from, x, y } of items) {
          if (t < .3) softGlow(c, from.x, from.y, 22, color + 'd0')
          softGlow(c, x, y, 19 * (1 - t), '#e0fcffe0')
        }
      },
      rail(c, { items, color }, t) {
        lines(c, items)
        stroke(c, color + '70', (15 * (1 - t) + 1) * zoom)
        stroke(c, '#ffffff', (4.5 * (1 - t) + .6) * zoom)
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
        stroke(c, '#ffe47a', 1.8 * zoom)
        for (const { x, y } of items) softGlow(c, x, y, 34 * (1 - t), '#c8fbffe0')
      },
      lob(c, { items }, t) {
        for (const { from, x, y, radius } of items) {
          const lift = 34 + Math.hypot(x - from.x, y - from.y) * .32
          for (let i = 1; i < 7; i++) {
            const p = i / 6.6
            drawPuff(c, 'steam', from.x + (x - from.x) * p, from.y + (y - from.y) * p - lift * 4 * p * (1 - p) - 7 * t, 5 + 7 * t + 2 * (i % 2))
          }
          const r = radius * Math.min(1, .35 + Math.sqrt(t))
          c.drawImage(puff('fireball'), x - r * .8, y - r * .42, r * 1.6, r * .84)
          oval(c, x, y, r, r * .5, '#ff91482e', '#ffd9a0', 4.5 * (1 - t) + .5)
          for (let i = 0; i < 3; i++) {
            const a = i * 2.1 + .4
            drawPuff(c, 'smoke', x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .38 - 9 * t, 8 + 9 * t)
          }
        }
      },
      rocket(c, { items }, t) {
        lines(c, items, Math.min(.92, .45 + t))
        stroke(c, '#ff9a59', 5 * (1 - t) * zoom + .5)
        for (const { from, x, y, radius } of items) {
          for (let i = 1; i < 9; i++) {
            const p = i / 9
            drawPuff(c, 'steam', from.x + (x - from.x) * p, from.y + (y - from.y) * p + Math.sin(i * 2) * 4 * t, 4 + 9 * t * (1.3 - p))
          }
          const r = radius * Math.min(1, .4 + Math.sqrt(t))
          c.drawImage(puff('fireball'), x - r * .8, y - r * .8, r * 1.6, r * 1.6)
          oval(c, x, y, r, r, null, '#ffd0a0', 5 * (1 - t) + .5)
        }
      },
      fire: (c, { items }, t) => sprayed(c, items, t, 'fire', .72),
      spray: (c, { items }, t) => sprayed(c, items, t, 'spray', .46),
      acid(c, { items, color }, t) {
        c.beginPath()
        for (const { from, x, y } of items) {
          c.moveTo(from.x, from.y)
          c.quadraticCurveTo((from.x + x) / 2, (from.y + y) / 2 - 26, x, y)
        }
        c.setLineDash([13 * (1 - t) + 2, 6 + 9 * t])
        stroke(c, '#1d5a22', 7 * (1 - t) * zoom)
        stroke(c, color, 4.4 * (1 - t) * zoom)
        c.setLineDash([])
        for (const { x, y } of items) {
          const size = 58 + 26 * Math.min(1, t * 4)
          c.drawImage(splat(0), x - size / 2, y - size / 2 + 8 * t, size, size)
        }
      },
      frost(c, { items, color }, t) {
        lines(c, items)
        stroke(c, color + '70', (6 * (1 - t) + 1) * zoom)
        stroke(c, '#f2ffff', 1.5 * zoom)
        for (const { x, y, radius } of items) {
          const size = 46 + 34 * t
          c.save()
          c.translate(x, y)
          c.rotate(x + t * .5)
          c.drawImage(icicles(0), -size / 2, -size / 2, size, size)
          c.restore()
          if (radius) oval(c, x, y, radius * (.55 + .45 * t), radius * (.55 + .45 * t), '#54eeff14', '#9cf5ff', 2.5 * (1 - t) + .4)
        }
      },
      bolt(c, { items, color }, t) {
        const beat = Math.floor(t * 5)
        c.beginPath()
        for (const { from, x, y } of items) {
          c.moveTo(from.x, from.y)
          for (let i = 1; i < 8; i++) {
            c.lineTo(from.x + (x - from.x) * i / 8 + Math.sin(i * 9 + beat * 5) * 8, from.y + (y - from.y) * i / 8 + Math.cos(i * 7 + beat * 4) * 8)
          }
          c.lineTo(x, y)
        }
        stroke(c, color + '80', 8 * (1 - t) + 2)
        stroke(c, '#ffffff', 2)
        for (const { x, y } of items) softGlow(c, x, y, 24, color)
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
        trails[volley.family](c, volley, reducedMotion.matches ? .3 : t)
      }
      volleys.length = keep
      c.globalAlpha = 1
    }

    function addShot({ pad, x, y, from, radius }, { game }) {
      const tower = game.towers[pad]
      if (!tower) return
      const [px, py] = map.pads[pad]
      const angle = Math.atan2(y - py + 6, x - px)
      const turn = tower.platoon ? ((aims[pad]?.turn ?? -1) + 1) % 3 : 0
      const [ox, oy] = tower.platoon ? formation[turn] : [0, 0]
      aims[pad] = { angle, time, turn }
      const start = from || { x: px + ox + Math.cos(angle) * 24, y: py - 6 + oy + Math.sin(angle) * 24 }
      const { unit } = tower
      if (!batches.has(unit)) {
        const family = weapon(unit)
        const volley = { family, color: UNITS[unit].color, seconds: trailSeconds[family], age: 0, items: [] }
        batches.set(unit, volley)
        volleys.push(volley)
        if (volleys.length > 90) volleys.shift()
      }
      batches.get(unit).items.push({ from: start, x, y, radius: radius || 40 * (unit === 'science' ? 0 : 1) })
    }

    // Half a second of kills shares one number, so gold and merit never stack into an unreadable pile.
    function addKill({ type, x, y, merit }) {
      if (!earned || earned.age >= .5 || !sparks.includes(earned)) earned = addSpark({ kind: 'earned', x, y: y - 26, gold: 0, merit: 0, duration: 1.15 })
      earned.gold += rules.enemies[type].gold
      if (merit) earned.merit++
    }

    function addDeath(event, cause, { game }, strike) {
      const { type, x, y, nuke } = event
      const size = shipSizes[type] ?? 49
      if (rules.enemies[type].barrier && !nuke) {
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

    function drawRift(c, { x, y, open }) {
      const beat = reducedMotion.matches ? .5 : .5 + .5 * Math.sin(sway * 4)
      const turn = SiegeView.heading(look, 1)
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

    function drawGround(c, { state, focus }) {
      const { run, kit, rallied, preview } = view
      const { hero, ufo, queued } = run
      const { pads } = map
      const { x, y } = hero
      const { ring, strike } = kit
      const armed = queued || view.charged
      const live = state.phase === 'running' && !run.paused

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
      const { range } = Forces.stats(tower || { unit: 'infantry' }, state)
      c.save()
      if (tower) {
        const { color, trim } = UNITS[tower.unit]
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

    function drawTower(c, { tower, pad, x, y, scale, focus, stamp }) {
      const { run, kit, rallied, uplinks } = view
      const { game } = run
      const sprites = getSharedSprites()
      const spec = UNITS[tower.unit]
      const local = rallied.includes(pad)

      if (local) {
        const size = 146 * scale * (1 + .035 * Math.sin(sway * 6 + pad))
        c.drawImage(sprites.rallyLocal, x - size / 2, y + 2 - size / 2, size, size)
      } else if (kit.battalion) {
        stamp(sprites.rallyGlobal, x, y + 2, 134 * scale)
      }
      if (uplinks.includes(pad)) stamp(sprites.interceptHalo, x, y + 2, 138 * scale)
      if (focus) oval(c, x, y + 2, 54 * scale, 48 * scale, '#12203e88', spec.color, 3 * scale)

      if (tower.platoon) stamp(platoonBase(tower.unit), x, y, 160 * scale, 149 * scale)
      else stamp(unitBase(tower.unit), x, y, 122 * scale)

      for (const [i, id] of game.tech.entries()) {
        oval(c, x + (i - (game.tech.length - 1) / 2) * 11 * scale, y - 24 * scale, 4.8 * scale, 4.8 * scale, techColors[id], ink, 1.8)
      }

      if (tower.platoon) {
        for (const i of [1, 2, 0]) {
          const [ox, oy] = formation[i]
          drawHead(c, tower, x + ox * scale, y + (oy - 8) * scale, (i ? 78 : 100) * scale, aims[pad], i)
        }
      } else drawHead(c, tower, x, y - 8 * scale, 104 * scale, aims[pad], 0)
      if (tower.pin > 0) drawPin(c, tower, x, y, scale)

      if (tower.target) {
        const accent = tower.target === 'weakest' ? '#ff7c96' : '#80e5ff'
        drawPill(c, tower.target === 'weakest' ? 'WEAK' : 'LAST', x + 29 * scale, y - 33 * scale, '#0b142ce6', accent, accent, 9.5, 8.5)
      } else if (focus && (run.paused || game.phase === 'ready')) {
        drawPill(c, 'FIRST', x + 29 * scale, y - 33 * scale, '#0b142ce0', spec.color, spec.trim, 9.5, 8.5)
      }

      if (local || kit.battalion) {
        const tagY = y > bounds.bottom - 71 ? y - 44 * scale : y + 37 * scale + .8 * textSize(13, 10.5)
        drawLabel(c, '×' + +view.boost(pad).toFixed(2), x, tagY, local ? gold : '#8ee8ff', 13, 10.5)
      }
    }

    function drawHead(c, { unit, pin }, x, y, size, aim, turn) {
      const { rotate, flip } = UNITS[unit]
      const pinned = pin > 0
      const image = pinned ? pinnedHead(unit) : unitHead(unit)
      const kick = aim && !pinned && aim.turn === turn ? Math.max(0, 1 - (time - aim.time) * 7) : 0
      c.save()
      c.translate(x, y)
      if (rotate) {
        const angle = pinned ? .7 : aim ? aim.angle : -.55
        c.rotate(angle)
        if (flip && Math.cos(angle) < 0) c.scale(1, -1)
        c.drawImage(image, -5 * kick - size / 2, -size / 2, size, size)
      } else {
        const s = size * (1 + .05 * kick)
        c.drawImage(image, -s / 2, -4 * kick - s / 2, s, s)
      }
      c.restore()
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
        const size = shipSizes[type] ?? 49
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
      for (const { type, x, y } of torn) {
        const size = shipSizes[type] ?? 49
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
      const hpTop = y - (shipSizes[type] * .56 + 10)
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
      const { color, trim } = UNITS[run.game.towers[focus].unit]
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

      for (const { type, x, y } of targets) {
        const r = (shipSizes[type] ?? 49) * .46 + 5 + pulse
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
      const general = rank === 6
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
        const s = 24 * zoom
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

    function drawFront(c, { state, focus, time: now, stamp, sx, sy }) {
      const { run, kit, uplinks } = view
      drawWounds(c, state.enemies, now)
      for (const enemy of state.enemies) {
        const { barrier } = rules.enemies[enemy.type]
        if (enemy.heat) drawEnemyBurn(c, enemy, shipSizes[enemy.type] ?? 49, stamp)
        if (barrier) drawBossBarrier(c, enemy, barrier)
        if (enemy.crossfire >= 3) {
          const s = 19 * Math.min(1.4, zoom), half = (shipSizes[enemy.type] ?? 49) * .42
          c.drawImage(crossfireMark(0), enemy.x + half - s / 2, enemy.y + half * .6 - s / 2, s, s)
        }
      }
      drawSmolder(c, state)
      drawAims(c, state)
      if (focus != null && !uplinks.includes(focus)) drawTargetCue(c, run, focus)
      drawHero(c, run, kit, sx, sy)
      drawDoomed(c, map.pads)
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
      const top = spark.rank === 6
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
      drawLabel(c, Command.ranks[spark.rank].name.toUpperCase() + '!', spark.x, labelY, top ? '#fff0a8' : gold, top ? 28 : 23)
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

    function drawPlate(c, { name, seconds, duration, age }) {
      const still = reducedMotion.matches
      const inward = still ? 1 : 1 - (1 - swell(age, 0, .35)) ** 3
      const outward = still ? 0 : swell(age, duration - .4, duration) ** 2
      const size = textSize(40, 25), high = size * 2.05
      const y = look.height * .465, x = look.width / 2 + (1 - inward) * 900 - outward * 900 - (still ? 0 : (age - duration / 2) * 26)
      c.globalAlpha = still ? 1 - (age / duration) ** 4 : 1
      shape(c, `M${x - 470} ${y - high / 2}H${x + 510}L${x + 470} ${y + high / 2}H${x - 510}Z`, '#1c0a30d8')
      shape(c, `M${x - 470} ${y - high / 2}H${x + 510}M${x - 510} ${y + high / 2}H${x + 470}`, null, '#ff57d0', 3.5)
      c.textAlign = 'center'
      c.font = '700 ' + size * .4 + 'px Oxanium, sans-serif'
      c.fillStyle = '#ff9ae6'
      c.fillText('BOSS INCOMING', x, y - size * .42)
      c.font = '800 ' + size + 'px Oxanium, sans-serif'
      c.fillStyle = '#ffffff'
      c.fillText(name.toUpperCase(), x, y + size * .56)
    }

    function drawPortalFlare(c, { x, y }, t) {
      const p = reducedMotion.matches ? .4 : t
      c.translate(Math.max(bounds.left + 8, x), Math.max(bounds.top + 8, y))
      c.rotate(SiegeView.heading(look, 1))
      softGlow(c, 0, 0, 90 + 130 * Math.sin(p * Math.PI), '#ff3dc8c0')
      for (let i = 0; i < 3; i++) {
        const r = 26 + 74 * Math.max(0, p - i * .12)
        oval(c, 0, 0, r * .55, r, null, ['#ffffff', '#ff9af0', '#ff4fd0'][i], 6 * (1 - p))
      }
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) * .34, near = 40 + 60 * p, far = near + 60 * (1 - p)
        shape(c, `M${Math.cos(a) * near} ${Math.sin(a) * near}L${Math.cos(a) * far} ${Math.sin(a) * far}`, null, '#ffc4f4', 4 * (1 - p) + .5)
      }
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
        softGlow(c, x, y, 120 * (1 - p) + 14, '#6dffc8e0')
        for (const r of [44, 70]) oval(c, x, y, r * (.4 + .5 * p), r * (.7 + .6 * p), null, '#d6fff0', 6 * (1 - p) + .5)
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
        const to = scope ? Forces.stats(tower, game).range : 110
        addSpark({ kind: 'tech', id, x, y, from: scope ? to * .75 : 24, to, duration: scope ? 1.5 : 1.05 })
      }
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
      map = SiegeView.sector(look, Game.sector({ sector: 'vega' }))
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
        if (kind === 'shot') addShot(event, run)
        else if (kind === 'pop') {
          const killer = event.pad === undefined ? null : run.game.towers[event.pad]
          addDeath(event, event.nuke ? 'blast' : killer ? ending(killer.unit) : source, run, event.pad === undefined && strike)
        } else if (kind === 'leak') {
          addSpark({ kind, x, y, lives: rules.enemies[event.type].lives, duration: .9 })
          shake(4, 260)
        } else if (kind === 'boss') {
          addSpark({ kind: 'portal', x, y, duration: 1.1, real: true })
          addSpark({ kind: 'plate', name: event.name, duration: 1.9, real: true })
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
        } else if (kind === 'promote') {
          addSpark({ ...event, duration: event.rank === 6 ? 2.2 : 1.6 })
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
      const kit = Siege.kit(run), rift = Siege.rift(run)
      view = {
        run: seen, marks, kit,
        preview: preview && SiegeView.event(look, preview),
        rift: rift && SiegeView.event(look, rift),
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

    return { resize, draw, animate, reset }
  }

  return { icon, field, weapon, ending }
})()

if (typeof module !== 'undefined') module.exports = SiegeArt
