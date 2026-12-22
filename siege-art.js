const SiegeArt = (() => {
  const gold = '#ffd35c'
  const cyan = '#6ef3ff'
  const warmAmber = '#ff9f4d'
  const techColors = { split: '#c68aff', winter: '#54eeff', scope: '#9fff6d' }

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

  let sharedSprites = null

  // Draws each sprite once, the first time it is needed.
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

  function icon(id) {
    const master = masterIcon(id)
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
    // What this frame shows. Set by draw, read by the battlefield hooks below.
    let view
    let mode, rules
    let time = 0
    // Drives idle motion and stays at zero under reduced motion.
    let sway = 0
    let unitsPerPixel = 1
    let zoom = 1
    let sized = false
    // The saucer's hull and the salvage in use last frame, to notice a hit or a claim.
    let ufoHp = null
    let lastTech
    let ufoFlash = 0
    let ufoJolt = 0

    const base = battlefield(canvas, {
      rules: () => rules,
      beamColor: tower => UNITS[tower.unit].color,
      beforePads: drawGround,
      drawTower,
      afterEnemies: drawFront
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
      const cx = Math.max(half + 10, Math.min(900 - half - 10, x))
      const cy = Math.max(px + 6, Math.min(568, y))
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
      const cx = Math.max(w / 2 + 8, Math.min(900 - w / 2 - 8, x))
      const cy = Math.max(h / 2 + 6, Math.min(570 - h / 2, y))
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
        arc.lineTo(x, y)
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

    function drawGround(c, { state, focus }) {
      const { run, kit, rallied, preview } = view
      const { hero, ufo, queued } = run
      const { pads } = Game.sector(state)
      const { x, y } = hero
      const { ring, strike } = kit
      // Siege.canBarrage also rearms the weapon, and drawing must not change the game.
      const armed = queued || !!strike && Siege.engine(run.mode).strikeCount(state, hero) > 0
      const live = state.phase === 'running' && !run.paused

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
        // Give the order to a stand-in to see where the hero would really stop.
        const scout = { hero: {} }
        Drill.command(scout, preview.x, preview.y)
        const [px, py] = scout.hero.target
        c.save()
        c.globalAlpha = .42
        c.setLineDash([4, 7])
        shape(c, 'M' + x + ' ' + y + 'L' + px + ' ' + py, null, cyan, 1.8)
        c.restore()
        drawWaypoint(c, px, py, cyan, '', true)
      }

      if (focus != null) drawReach(c, pads[focus], state.towers[focus], state)
    }

    // An open site shows what the first recruit would cover.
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

    function drawTower(c, { tower, pad, x, y, scale, aim, time: now, focus, stamp }) {
      const { run, kit, rallied, uplinks } = view
      const { game } = run
      const sprites = getSharedSprites()
      const spec = UNITS[tower.unit]
      const local = rallied.includes(pad)

      if (local) {
        // Drawn without stamp, which keeps a copy of every size and this one changes each frame.
        const size = 146 * scale * (1 + .035 * Math.sin(sway * 6 + pad))
        c.drawImage(sprites.rallyLocal, x - size / 2, y + 2 - size / 2, size, size)
      } else if (kit.battalion) {
        stamp(sprites.rallyGlobal, x, y + 2, 134 * scale)
      }
      if (uplinks.includes(pad)) stamp(sprites.interceptHalo, x, y + 2, 138 * scale)
      if (focus) oval(c, x, y + 2, 54 * scale, 48 * scale, '#12203e88', spec.color, 3 * scale)

      stamp(unitBase(tower.unit), x, y, 122 * scale)

      const [tech] = game.tech
      if (tech) oval(c, x, y - 24 * scale, 4.8 * scale, 4.8 * scale, techColors[tech], ink, 1.8)

      const kick = aim ? Math.max(0, 1 - (now - aim.time) * 7) : 0
      c.save()
      c.translate(x, y - 8 * scale)
      if (spec.rotate) {
        const angle = aim ? aim.angle : -.55
        c.rotate(angle)
        if (spec.flip && Math.cos(angle) < 0) c.scale(1, -1)
        const s = 104 * scale
        c.drawImage(unitHead(tower.unit), -5 * kick * scale - s / 2, -s / 2, s, s)
      } else {
        const s = 104 * scale * (1 + .05 * kick)
        c.drawImage(unitHead(tower.unit), -s / 2, -4 * kick * scale - s / 2, s, s)
      }
      c.restore()

      if (tower.target) {
        const accent = tower.target === 'weakest' ? '#ff7c96' : '#80e5ff'
        drawPill(c, tower.target === 'weakest' ? 'WEAK' : 'LAST', x + 29 * scale, y - 33 * scale, '#0b142ce6', accent, accent, 9.5, 8.5)
      } else if (focus && (run.paused || game.phase === 'ready')) {
        drawPill(c, 'FIRST', x + 29 * scale, y - 33 * scale, '#0b142ce0', spec.color, spec.trim, 9.5, 8.5)
      }

      if (local || kit.battalion) {
        // Sits below the platform so the tier chevrons or star stay in view.
        const tagY = y > 505 ? y - 44 * scale : y + 37 * scale + .8 * textSize(13, 10.5)
        drawLabel(c, '×' + +Command.boost(run, kit, pad).toFixed(2), x, tagY, local ? gold : '#8ee8ff', 13, 10.5)
      }
    }

    function drawEnemyBurn(c, { x, y }, size) {
      const t = reducedMotion.matches ? 0 : sway * 11 + x * .08
      c.save()
      c.translate(x, y - 4)
      softGlow(c, 0, -2, size * .52, '#ff6d2458')
      for (let i = -1; i <= 1; i++) {
        const fx = i * size * .2 + Math.sin(t + i * 2.1) * 2.4
        const h = size * (i ? .26 : .38) + Math.cos(t * 1.3 + i) * 3.5
        shape(c, 'M' + (fx - 6) + ' 4Q' + (fx - 4) + ' ' + (-h * .6) + ' ' + fx + ' ' + (-h) +
          'Q' + (fx + 4) + ' ' + (-h * .6) + ' ' + (fx + 6) + ' 4Z', '#ff6d24d8', ink, 1.4)
        shape(c, 'M' + (fx - 3) + ' 3Q' + fx + ' ' + (-h * .65) + ' ' + (fx + 3) + ' 3Z', '#ffe878')
      }
      c.restore()
    }

    // The shield bar and one pip for each shield the boss can still raise.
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
      const targets = Siege.engine(run.mode).aimedAt(run.game, focus)
      if (!targets.length) return
      const [px, py] = Game.sector(run.game).pads[focus]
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
        const bx = Math.max(4, hero.x - 27 * zoom - s / 2)
        const by = Math.max(4, hero.y - 54 * zoom - s / 2)
        c.drawImage(rankBadge(rank), bx, by, s, s)
      }
      if (queued) drawPill(c, 'BARRAGE QUEUED', hero.x, hero.y - 76 * zoom, '#2e1a0ee6', warmAmber, '#ffe69c', 11.5)
    }

    function drawLeg(c, hip, stride) {
      const path = 'M' + hip + ' -22L' + (hip + stride) + ' -3'
      shape(c, path, null, ink, 7.5)
      shape(c, path, null, '#4b6490', 4)
      oval(c, hip + stride + 2, -2.5, 5, 3, '#1a2440', ink, 2)
    }

    function drawFront(c, { state, focus }) {
      const { run, kit, uplinks } = view
      for (const enemy of state.enemies) {
        const { barrier } = rules.enemies[enemy.type]
        if (enemy.heat) drawEnemyBurn(c, enemy, shipSizes[enemy.type] ?? 49)
        if (barrier) drawBossBarrier(c, enemy, barrier)
      }
      // A diverted squad fires at the saucer, so it has no target on the lane.
      if (focus != null && !uplinks.includes(focus)) drawTargetCue(c, run, focus)
      drawSoldier(c, run, kit)
    }

    function drawUfo(c, { ufo, salvage, intercept, game }, uplinks) {
      if (!ufo) return

      if (ufo.status === 'incoming') {
        const { y } = ufo
        c.save()
        c.globalAlpha = .65 + .35 * Math.cos(sway * 9)
        softGlow(c, 864, y, 42, '#ffd35c88')
        shape(c, 'M882 ' + (y - 16) + 'L854 ' + y + 'L882 ' + (y + 16), null, gold, 4.5)
        shape(c, 'M866 ' + (y - 11) + 'L845 ' + y + 'L866 ' + (y + 11), null, cyan, 3.2)
        c.restore()
        drawLabel(c, 'BONUS UFO', 796, y + 34, '#ffe99d', 13.5)
        return
      }

      if (ufo.status === 'down' && salvage) {
        const x = Math.max(64, Math.min(836, ufo.x))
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

      const { pads } = Game.sector(game)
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
      const barX = Math.max(12, Math.min(900 - barW - 12, x - barW / 2))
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
        c.fillRect(0, 0, 900, 576)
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
        if (air) drawLabel(c, 'AIR STRIKE!', x, Math.max(54, y - radius * .48), '#fff0a8', 24)
        return
      }
      if (air) {
        c.globalAlpha = Math.max(0, 1 - t * 1.2)
        for (let i = 0; i < 3; i++) {
          const lead = Math.min(1, t * 1.8 - i * .08)
          if (lead <= 0) continue
          const jx = -80 + lead * 1060, jy = y - 70 + i * 34
          shape(c, 'M' + (jx - 160) + ' ' + jy + 'L' + (jx - 20) + ' ' + jy, null, '#ffffffaa', 3)
          c.save()
          c.translate(jx, jy)
          shape(c, 'M14 0L-10 -9L-5 0L-10 9Z', '#dfe9ff', ink, 2)
          c.restore()
        }
      }
      const boom = air ? Math.max(0, (t - .25) / .75) : t
      if (!boom) return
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
        drawLabel(c, 'AIR STRIKE!', x, Math.max(54, y - radius * .48), '#fff0a8', 24)
      }
    }

    // Each effect runs from t = 0 to 1 and fades out. Under reduced motion it holds still and only fades.
    const effects = {
      bolt(c, { from, x, y, pierces }, t) {
        const path = 'M' + from.x + ' ' + from.y + 'L' + x + ' ' + y
        shape(c, path, null, pierces ? '#8cf6ffaa' : '#ffd35c99', (6 * (1 - t) + 1.2) * zoom)
        shape(c, path, null, '#ffffff', 1.7 * zoom)
        softGlow(c, x, y, 14, pierces ? '#9cf8ffcc' : '#ffe58ccc')
      },
      merit(c, { x, y }, t) {
        drawLabel(c, '★', x + 14, y - 22 - (reducedMotion.matches ? 0 : 24 * t), gold, 13.5)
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

    function drawSparks(c, step) {
      let keep = 0
      for (const spark of sparks) {
        spark.age += step
        if (spark.age >= spark.duration) continue
        sparks[keep++] = spark
        const t = spark.age / spark.duration
        c.save()
        c.globalAlpha = 1 - t
        effects[spark.kind](c, spark, t)
        c.restore()
      }
      sparks.length = keep
    }

    function addSpark(spark) {
      if (sparks.length >= 72) sparks.shift()
      sparks.push({ age: 0, ...spark })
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
      const { pads } = Game.sector(game)
      for (const [pad, tower] of game.towers.entries()) {
        if (!tower) continue
        const [x, y] = pads[pad]
        const scope = id === 'scope'
        // Long Sight sweeps out to the range the squad now has.
        const to = scope ? Forces.stats(tower, game).range : 110
        addSpark({ kind: 'tech', id, x, y, from: scope ? to * .75 : 24, to, duration: scope ? 1.5 : 1.05 })
      }
    }

    function resize() {
      base.resize()
      const { width } = canvas.getBoundingClientRect()
      if (!width) return
      sized = true
      unitsPerPixel = 900 / Math.max(240, width)
      zoom = Math.min(1.55, Math.max(1, unitsPerPixel / 1.45))
    }

    function animate(events, run) {
      useRules(run)
      const { hero } = run
      const shared = []
      for (const event of events) {
        const { kind, x, y } = event
        if (kind === 'bolt') {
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
          addSpark({ ...event, duration: event.air ? 1.45 : .95 })
        } else if (kind === 'down') {
          addUfoWreck(event)
        } else if (kind === 'escape') {
          addSpark({ ...event, duration: .9 })
        } else {
          if (event.merit) addSpark({ kind: 'merit', x, y, duration: .75 })
          shared.push(event)
        }
      }
      base.animate(shared, run.game)
    }

    // Hits and claims leave no event of their own, so compare with the last frame.
    function noticeChanges(run) {
      const { ufo, game } = run
      const hp = ufo?.status === 'flying' ? ufo.hp : null
      if (hp !== null && ufoHp !== null && hp < ufoHp) {
        ufoFlash = .12
        ufoJolt = 1
        addSpark({ kind: 'ufoHit', x: ufo.x, y: ufo.y, duration: .22 })
      }
      ufoHp = hp

      const tech = game.tech[0] ?? null
      // Undefined on the first frame, when a loaded run may already hold salvage.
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

    function draw(run, pad = null, dt = 0, preview = null) {
      if (!sized) resize()
      const step = run.paused ? 0 : Math.min(.1, dt)
      time += step
      sway = reducedMotion.matches ? 0 : time
      ufoFlash = Math.max(0, ufoFlash - step)
      ufoJolt = Math.max(0, ufoJolt - step * 6)
      movePose(run, step)
      noticeChanges(run)
      useRules(run)

      view = {
        run, preview,
        kit: Siege.kit(run),
        rallied: Siege.rallied(run),
        // Squads whose next shot goes to the saucer.
        uplinks: run.intercept ? [...run.game.towers.keys()].filter(i => Siege.canReachUfo(run, i)) : []
      }
      base.draw(run.game, pad, null, step, false)
      drawUfo(pen, run, view.uplinks)
      drawSparks(pen, step)
    }

    function reset() {
      base.reset()
      sparks.length = 0
      Object.assign(pose, { stride: 0, facing: -1, aim: 0, hold: 0, flash: 0 })
      time = ufoFlash = ufoJolt = 0
      ufoHp = null
      lastTech = undefined
    }

    resize()
    return { resize, draw, animate, reset }
  }

  return { icon, field }
})()

if (typeof module !== 'undefined') module.exports = SiegeArt
