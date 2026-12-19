function landscape() {
  const map = document.createElement('canvas')
  map.width = 300
  map.height = 192
  const c = map.getContext('2d')
  let seed = 815
  function random(n) {
    seed = seed * 16807 % 2147483647
    return Math.floor(seed * n / 2147483647)
  }
  function box(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function oval(x, y, w, h, color) {
    for (let i = -h; i <= h; i++) {
      const r = Math.round(w * Math.sqrt(1 - (i / (h + 0.2)) ** 2))
      box(x - r, y + i, r * 2 + 1, 1, color)
    }
  }
  function patch(x, y, w, color) {
    oval(x, y, w, Math.ceil(w * 0.54), color)
    for (let i = 0; i < 4; i++) {
      oval(x - w + random(w * 2), y - (w >> 1) + random(w), 2 + random(4), 2, color)
    }
  }
  box(0, 0, 300, 192, '#8ccf55')
  for (let i = 0; i < 145; i++) {
    patch(random(300), random(192), 4 + random(16), ['#7ec951', '#99d956', '#81ca50'][random(3)])
  }
  for (let i = 0; i < 1400; i++) {
    const x = random(300), y = random(192)
    const color = ['#69bc51', '#b2e761', '#a8e057', '#71c44d'][random(4)]
    box(x, y, 1 + random(3), 1, color)
    if (!random(3)) {
      box(x - 1, y - 1, 1, 1, color)
      box(x + 2, y - 2, 1, 2, color)
    }
  }

  function river(y) {
    return Math.round(176 + 4 * Math.sin(y / 13) + 2 * Math.cos(y / 8) + 14 * Math.exp(-(((y - 74) / 20) ** 2)) - 19 / (1 + Math.exp((130 - y) / 7)))
  }
  for (let y = 0; y < 192; y++) {
    const x = river(y)
    const width = Math.round(10 + 2 * Math.cos(y / 10))
    for (const [grow, color] of [[6,'#65b44b'],[4,'#b8e555'],[3,'#608844'],[2,'#a16c40'],
      [1,'#d59756'],[0,'#f4d589'],[-1,'#85f2e5'],[-2,'#39d6df'],[-4,'#20b7e0']]) {
      box(x - width - grow, y, (width + grow) * 2, 1, color)
    }
    if (!random(2)) box(x + random(11) - 7, y, 2 + random(4), 1, random(3) ? '#45cde7' : '#8bf5ef')
  }

  const road = RULES.path.map(([x, y]) => [x / 3, y / 3])
  function trail(size, color) {
    road.forEach(([x, y], i) => {
      if (i) {
        const [a, b] = road[i - 1]
        box(Math.min(x, a) - (x === a ? size : 0), Math.min(y, b) - (y === b ? size : 0),
          Math.abs(x - a) || size * 2 + 1, Math.abs(y - b) || size * 2 + 1, color)
      }
      oval(x, y, size, size, color)
    })
  }
  trail(13, '#76b746')
  trail(12, '#b4e455')
  trail(11, '#ac713c')
  trail(10, '#dc9950')
  trail(9, '#f3b95e')
  trail(8, '#f6c872')
  for (let i = 1; i < road.length; i++) {
    const [a, b] = road[i - 1], [x, y] = road[i]
    for (let t = 0; t < Math.hypot(x - a, y - b); t++) {
      const u = a + t * Math.sign(x - a), v = b + t * Math.sign(y - b)
      for (const side of [-1,1]) {
        const d = side * (7 + random(3))
        box(u + (x === a ? d : 0), v + (y === b ? d : 0), random(3) + 1, 1, '#edac57')
      }
      const d = random(15) - 7
      box(u + (x === a ? d : 0), v + (y === b ? d : 0), 1 + random(3), 1, random(2) ? '#eeb564' : '#ffdb88')
    }
  }
  box(160, 31, 33, 24, '#80502e')
  for (let x = 161; x <= 190; x += 4) {
    const y = 32 - random(2)
    box(x, y, 3, 21, '#d78945')
    box(x, y, 1, 19, '#ffca72')
    box(x + 2, y, 1, 19, '#b66737')
    box(x + 1, y + random(12) + 3, 1, 4, '#ec9e4c')
  }
  for (const y of [29, 50]) {
    box(157, y, 39, 4, '#663f2e')
    box(157, y + 1, 39, 1, '#f1ac53')
    for (const x of [157, 174, 191]) {
      box(x, y - 2, 5, 7, '#573b2d')
      box(x + 1, y - 1, 3, 5, '#ae602f')
      box(x + 1, y - 1, 3, 2, '#ffd476')
    }
  }

  function rock(x, y, r) {
    oval(x, y, r + 2, 2, '#60a648')
    oval(x, y - 1, r, r - 1, '#465869')
    oval(x, y - 2, r - 1, r - 2, '#8195a0')
    box(x - r + 2, y - r, r, 2, '#d0d7c3')
    box(x - r + 1, y - r + 2, 2, r - 3, '#a8bcb2')
  }
  function fence(x, y, n) {
    for (let j = 0; j < 2; j++) {
      box(x, y + j * 4, n * 8, 3, '#804628')
      box(x, y + j * 4, n * 8, 1, '#ffc36c')
    }
    for (let i = x; i <= x + n * 8; i += 8) {
      box(i, y - 2, 4, 11, '#78482f')
      box(i + 1, y - 3, 2, 10, '#cd793a')
      box(i + 1, y - 3, 2, 2, '#ffda7f')
    }
  }
  fence(9, 23, 4)
  fence(81, 163, 3)
  fence(245, 17, 4)
  fence(240, 148, 3)
  for (const [x, y, r] of [[35,19,4],[81,77,4],[86,78,3],[146,18,4],[211,17,4],[263,72,5],
    [270,74,3],[18,118,5],[44,176,4],[114,159,3],[162,105,4],[202,165,5],[198,168,3],[279,149,5]]) rock(x,y,r)

  function pine(x, y, h) {
    const w = Math.round(h * 0.39)
    oval(x + 2, y, w, 3, '#5aab46')
    oval(x, y - 1, w - 3, 2, '#38844a')
    box(x - 2, y - 9, 5, 10, '#553832')
    box(x - 1, y - 9, 2, 9, '#ae6333')
    for (let tier = 0; tier < 3; tier++) {
      const size = w - tier * 2
      const top = y - h + (2 - tier) * Math.round(h / 4)
      for (let j = 0; j < size; j++) {
        const row = top + Math.round(j * 1.4)
        box(x - j - 1, row, j * 2 + 3, 4, '#155049')
        box(x - j, row, j * 2 + 1, 3, '#178054')
        box(x - j, row, j + (j % 3), 2, tier === 2 ? '#74d148' : '#4bbe49')
        if (j > 2) box(x + 1, row + 1, j - 1, 1, '#21964a')
        if (j % 3 === 1) box(x - j, row, 2, 1, '#b0e74d')
      }
      box(x - size + 3, top + Math.round(size * 1.4) + 1, 3, 2, '#155049')
    }
  }
  const trees = []
  function grove(x, y, count, dx, dy) {
    for (let i = 0; i < count; i++) trees.push([x + i * dx + random(6), y + i * dy + random(5), 17 + random(13)])
  }
  grove(-5, 12, 12, 12, 0)
  grove(197, 8, 10, 12, 0)
  grove(0, 75, 10, 0, 13)
  grove(292, 20, 7, 0, 13)
  grove(-6, 187, 10, 12, 1)
  grove(184, 194, 11, 12, -1)
  trees.push([14,98,23],[32,122,22],[46,128,17],[112,78,24],[101,79,17],[96,125,17],
    [209,94,25],[201,97,18],[281,51,24],[283,164,26],[271,169,19],[71,21,21],[14,23,21],[58,181,23])
  trees.sort((a,b) => a[1] - b[1]).forEach(args => pine(...args))

  for (const [x,y] of [[28,65],[39,98],[86,59],[86,116],[122,21],[154,91],[208,62],[189,113],
    [209,149],[246,64],[269,108],[251,166],[109,178],[65,163],[16,137],[149,156],[140,16],[48,27]]) {
    for (let i = 0; i < 5; i++) {
      const a = x + random(12) - 6, b = y + random(9) - 4
      box(a, b, 1, 3, '#388745')
      box(a - 1, b, 3, 1, i % 2 ? '#ff7459' : '#fff4c2')
      box(a, b - 1, 1, 2, i % 2 ? '#ffe048' : '#ffffff')
    }
  }

  function turret(x, y) {
    box(x - 6, y, 13, 23, '#35364d')
    box(x - 5, y, 11, 22, '#787899')
    box(x - 5, y, 8, 20, '#bcbfd1')
    for (let i = 0; i < 5; i++) box(x - 5 + i % 2 * 4, y + i * 4, 4, 1, '#eae4d8')
    box(x - 1, y + 6, 3, 6, '#383350')
    for (let j = 0; j < 9; j++) {
      box(x - j, y - 14 + j * 2, j * 2 + 1, 3, '#392742')
      box(x + 1 - j, y - 14 + j * 2, Math.max(0, j * 2 - 1), 2, '#b03350')
      box(x + 1 - j, y - 14 + j * 2, j, 2, '#ff6258')
    }
    box(x - 1, y - 15, 3, 2, '#ffce48')
  }
  oval(284, 143, 22, 6, '#599941')
  box(267, 110, 33, 31, '#3d3448')
  box(268, 111, 32, 28, '#999abd')
  box(268, 113, 32, 3, '#74799b')
  for (let i = 0; i < 6; i++) box(268 + i * 6, 108, 4, 5, '#e5e2d6')
  oval(282, 126, 9, 9, '#ece8d4')
  box(273, 126, 19, 13, '#ece8d4')
  oval(282, 126, 7, 7, '#392c43')
  box(275, 126, 15, 13, '#392c43')
  for (let x = 277; x <= 287; x += 3) box(x, 121, 1, 4, '#916144')
  box(282, 89, 1, 22, '#51303d')
  box(283, 90, 12, 6, '#cc354a')
  box(283, 90, 8, 4, '#ff6258')
  turret(267, 119)
  turret(296, 119)
  return map
}

function paintSky(canvas) {
  const c = canvas.getContext('2d')
  const w = canvas.width = Math.ceil(innerWidth / 3)
  const h = canvas.height = Math.ceil(innerHeight / 3)
  const sky = c.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#101535')
  sky.addColorStop(0.65, '#2c3571')
  sky.addColorStop(1, '#59539a')
  c.fillStyle = sky
  c.fillRect(0, 0, w, h)
  for (let i = 1; i < w; i++) {
    const x = i * 733 % w, y = Math.floor((Math.sin(i * 97) + 1) * h * 0.48)
    c.fillStyle = i % 3 ? '#6573a2' : '#becafa'
    c.fillRect(x, y, 1, 1)
    if (i % 13 === 0) {
      c.fillRect(x - 1, y, 3, 1)
      c.fillRect(x, y - 1, 1, 3)
    }
  }
  for (const [base, color] of [[0.72,'#2c3266'],[0.82,'#202853'],[0.94,'#141b40']]) {
    c.fillStyle = color
    for (let x = 0; x < w; x++) {
      const t = x + base * 2000
      const y = Math.floor(h * base + 10 * Math.cos(t / 22) + 4 * Math.sin(t / 8))
      c.fillRect(x,y,1,h)
      if (x % 6) continue
      const size = 3 + Math.round(2 * (Math.cos(t) + 1))
      for (let j = 0; j < size; j++) c.fillRect(x - j, y - (size - j) * 3, j * 2 + 1, j + 4)
    }
  }
}
