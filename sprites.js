// Artwork and map thumbnails share one set of drawing coordinates.
function surface(width, height, paint, scale = 2, alpha = true) {
  const canvas = document.createElement('canvas')
  canvas.width = width * scale
  canvas.height = height * scale
  const c = canvas.getContext('2d', alpha ? undefined : { alpha: false })
  c.scale(scale, scale)
  c.lineJoin = c.lineCap = 'round'
  paint(c)
  return canvas
}

// A canvas can sit in only one place on a page, so each icon there is a copy.
function copyArt(source) {
  const copy = source.cloneNode()
  copy.getContext('2d').drawImage(source, 0, 0)
  copy.setAttribute('aria-hidden', 'true')
  return copy
}

function gradient(c, y, end, ...colors) {
  const g = c.createLinearGradient(0, y, 0, end)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

function shape(c, path, fill, edge, width = 2) {
  if (typeof path === 'string') path = new Path2D(path)
  if (fill) {
    c.fillStyle = fill
    c.fill(path)
  }
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = width
    c.stroke(path)
  }
}

function oval(c, x, y, rx, ry, fill, edge, width = 2) {
  if (rx <= 0 || ry <= 0) return
  c.beginPath()
  if (rx === ry) c.arc(x, y, rx, 0, Math.PI * 2)
  else c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = width
    c.stroke()
  }
}

function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

const glowSprites = new Map()

function softGlow(c, x, y, r, color) {
  if (r <= 0) return
  let sprite = glowSprites.get(color)
  if (!sprite) {
    sprite = surface(64, 64, g => glow(g, 32, 32, 32, color))
    glowSprites.set(color, sprite)
  }
  c.drawImage(sprite, x - r, y - r, r * 2, r * 2)
}

function mirrored(c, draw) {
  c.save()
  draw()
  c.scale(-1, 1)
  draw()
  c.restore()
}

const beams = { dart:'#9dff55', cannon:'#ff9148', frost:'#54eeff', storm:'#c68aff' }
const shipSizes = { boss:83, green:59, carrier:65, drone:33, bulwark:63, mender:57, blink:50,
  reaver:63, regent:96, titan:105 }
const ink = '#080e23'
const steel = c => gradient(c, -24, 28, '#f2faff', '#91aacf', '#334973', '#17203e')

function invader(skin, trim, boss = false) {
  return surface(100, 100, c => {
    c.translate(50, 51)
    glow(c, 0, 13, 37, trim + 'a0')
    if (boss) {
      mirrored(c, () => {
        shape(c, 'M15 0L30 -30L44 -38L41 -12L48 1L42 22L18 20Z', steel(c), ink, 3)
        shape(c, 'M33 -22L41 -33L37 -10L25 6Z', trim)
      })
    }
    oval(c, 0, 24, 22, 12, ink)
    oval(c, 0, 28, 16, 6, trim)
    oval(c, 0, 26, 10, 5, '#fff')
    oval(c, 0, 14, 40, 16, gradient(c, 11, 31, '#50659d', '#182249'), ink, 3)
    oval(c, 0, 10, 43, 15, gradient(c, -5, 24, '#ecf6ff', '#6681be', '#192952'), ink, 3)
    oval(c, 0, 5, 30, 12, '#1e2b4a', trim, 2)
    oval(c, 0, -9, 29, 30, gradient(c, -42, 10, '#b8faff', '#5285be', '#1c3155'), ink, 3)
    oval(c, 0, -9, 26, 27, '#112141')
    mirrored(c, () => {
      shape(c, 'M10 -20L17 -31', null, skin, 2.8)
      oval(c, 17, -30, 3, 3, skin)
    })
    shape(c, 'M-22 -9C-22 -33 22 -33 22 -9C22 1 8 13 0 13S-22 1 -22 -9Z',
      gradient(c, -27, 13, '#fcffb9', skin, skin, '#19848f'), ink, 2)
    mirrored(c, () => {
      shape(c, 'M4 2Q3 -11 17 -12Q19 2 4 2Z', '#090d28')
      oval(c, 12, -8, 2.2, 1.7, '#fff')
    })
    shape(c, 'M-3 5 Q0 8 3 5', null, '#152440', 1.7)
    shape(c, 'M-24 -19 Q-21 -30 -10 -33', null, '#fff', 3)
    shape(c, 'M23 -6 L21 0', null, '#aff4ff', 2)
    shape(c, 'M-40 12Q0 33 40 12', null, trim, 3)
    for (const x of [-30, -15, 0, 15, 30]) {
      const y = 22 - x*x/121
      oval(c, x, y, 4.5, 3.8, ink)
      oval(c, x, y, 3, 2.5, '#fff')
    }
  })
}

function broodShip(carrier) {
  return surface(100,100,c => {
    c.translate(50,49)
    glow(c,0,8,49,'#ff919b9d')
    if (carrier) {
      mirrored(c,() => {
        shape(c,'M9 -13L35 -29L47 -12L43 17L20 29L3 0Z',steel(c),ink,3)
        shape(c,'M28 -15L39 -18L42 1L31 12Z','#ff986b',ink,2)
        shape(c,'M32 -10L36 -9L38 0L32 6Z','#fff9b3')
      })
      oval(c,0,9,40,27,gradient(c,-15,38,'#ffbe83','#fa6d79','#602e6f'),ink,3)
      oval(c,0,-9,29,30,steel(c),ink,3)
    } else {
      mirrored(c,() => {
        shape(c,'M12 -10Q46 -44 47 -16L38 19L18 6Z','#ffad78',ink,4)
        shape(c,'M20 5Q47 7 36 31L18 21Z','#ff6e92',ink,4)
      })
      c.scale(1.28,1.28)
    }
    oval(c,0,-8,23,23,'#151939','#ffdf9d',2)
    shape(c,'M-17 -7Q-18 -30 0 -22Q18 -30 17 -7Q17 2 0 9Q-17 2 -17 -7Z',
      gradient(c,-22,9,'#fff6ad','#ff9974','#f45093'))
    mirrored(c,() => {
      shape(c,'M2 -3L4 -12Q17 -14 13 -5L5 0Z',ink)
      oval(c,8,-10,2,1.6,'white')
    })
    if (carrier) {
      for (const x of [-21,0,21]) {
        const y = x ? 20 : 27
        oval(c,x,y,11,14,ink)
        oval(c,x,y,8,11,gradient(c,y-10,y+9,'#fff9b9','#ff9260','#ff4577'))
        oval(c,x-3,y-5,2,3,'white')
      }
      shape(c,'M-13 -32L0 -44L13 -32L0 -36Z','#ffce6c',ink,2)
    }
  })
}

function drawBase(c, light, armor) {
  oval(c, 0, 23, 41, 17, '#040820a0')
  shape(c, 'M-39 12L-27 0H27L39 12V24L24 34H-24L-39 24Z', armor, ink, 4)
  shape(c, 'M-38 15L-24 24H24L38 15V22L24 32H-24L-38 22Z', '#101d38')
  shape(c, 'M-32 20L-21 27H21L32 20', null, light, 3)
  oval(c, 0, 10, 34, 14, '#283456', ink, 3)
  oval(c, 0, 9, 28, 11, light)
  shape(c, 'M-23 -8H23V10Q0 25 -23 10Z', armor, ink, 3)
}

function turret(type, part = "whole", path) {
  return surface(100, 100, c => {
    c.translate(50, 55)
    const light = beams[type]
    const armor = steel(c)
    const neon = gradient(c, -34, 18, '#fff', light, light, '#263054')
    if (part !== 'head') {
      if (path) {
        mirrored(c, () => {
          shape(c,'M10 1L42 -14L47 5L38 21L15 23Z',armor,ink,3)
          shape(c,'M31 4L40 -6L41 4L34 14Z',light)
        })
      }
      drawBase(c,light,armor)
      if (path) shape(c,'M-23 24L0 32L23 24',null,'#fff4a4',3.5)
    }
    if (part === 'base') return
    if (type === 'dart' || type === 'cannon') {
      const heavy = type === 'cannon'
      shape(c, 'M-28 -12L-16 -26L7 -29L27 -14L25 3L11 13H-14L-28 2Z', armor, ink, 3)
      shape(c, 'M-28 -10L-13 -7L-6 11H-14L-28 2Z', '#101934')
      shape(c, 'M-24 -12L-15 -22L2 -24L-10 -12Z', light)
      for (const x of [-21,-17,-13]) shape(c, 'M'+x+' -3l2 5', null, light, 2)
      c.rotate(-0.65)
      const barrels = { volley:[-14,0,14], rail:[0], quake:[0], siege:[-10,10] }
      for (const y of barrels[path] || (heavy ? [0] : [-8, 8])) {
        c.save()
        c.translate(0, y)
        const r = path === 'siege' ? 10 : path === 'quake' ? 21 : path === 'rail' ? 12 : heavy ? 17 : 7
        if (path === 'rail') {
          c.scale(1.12,1)
          mirrored(c, () => shape(c,'M0 -13L19 -19L24 -12L13 0Z',light,ink,2))
        }
        const barrel = new Path2D()
        barrel.roundRect(0, -r, 40, 2*r, 4)
        shape(c, barrel, gradient(c,-r,r,'#efffff','#788cba','#2f4268','#111b36'),ink,3)
        shape(c,'M6 0H32',null,light,4)
        if (path) {
          shape(c,'M21 -'+r+'v'+(2*r),null,ink,5)
          shape(c,'M21 -'+r+'v'+(2*r),null,'#fff3a5',2)
        }
        oval(c, 33, 0, r*.58, r*1.1, light, ink, 2)
        oval(c, 39, 0, r*.6, r*1.1, '#4d6287', ink, 2)
        oval(c, 40, 0, r*.4, r*.8, ink, '#bed4ee', 1.8)
        oval(c, 40, 0, r*.28, r*.6, light)
        c.restore()
      }
      oval(c, -1, -2, 11, 12, armor, ink, 2.5)
      oval(c, -1, -2, 6, 7, light, ink, 2)
    } else {
      mirrored(c, () => {
        shape(c,'M12 11L11 -10L24 -32L33 -10L26 4Z',armor,ink,3)
        shape(c,'M18 -7L24 -24L27 -9L19 2Z',light)
      })
      if (type === 'frost') {
        if (path === 'glacier') {
          mirrored(c, () => {
            shape(c,'M12 1L12 -32L29 -47L34 -23L25 -3Z',neon,ink,2.8)
            shape(c,'M14 -31L29 -44L19 -21L21 -4Z','#e1ffff')
          })
        }
        if (path === 'prism') {
          shape(c,'M-24 -25L0 -50L24 -25L0 6Z',gradient(c,-50,6,'#fff','#53fcff','#af5ef5'),ink,3)
          shape(c,'M-20 -25H20L0 -39L0 0Z','#1c8ff1')
          shape(c,'M-8 -26L0 -36L8 -26L0 -11Z','#fff')
        } else {
          shape(c, 'M0 -49L18 -22L10 0L0 10L-10 0L-18 -22Z',neon,ink,3)
          shape(c, 'M0 -46L-5 -17L-16 -22Z', '#fff')
          shape(c, 'M0 -46L16 -22L-5 -17L0 7L9 0L16 -22Z', '#0095da')
          shape(c, 'M-5 -17L0 -46L16 -22Z','#9ffffb')
        }
      } else {
        if (path === 'arc') {
          mirrored(c, () => {
            shape(c,'M26 -6L33 -26L21 -17',null,'#fff7ff',3)
            oval(c,33,-25,10,10,neon,ink,2.8)
          })
        }
        oval(c, 0, -4, 20, 8, armor, ink, 3)
        oval(c, 0, -12, 20, 8, armor, ink, 3)
        if (path === 'surge') oval(c,0,-26,29,26,neon,ink,3)
        oval(c, 0, -26, 21, 21, gradient(c,-47,-6,'#ffd1ff','#af55fb','#492490'), ink, 3)
        shape(c,'M4 -44L-11 -23H-2L-6 -9L12 -31H3Z','#fff')
        shape(c, 'M-16 -30Q-14 -38 -9 -39', null, '#fff', 2.4)
      }
      glow(c, 0, -20, 30, light + '44')
    }
  })
}

const Art = {
  red: invader('#a1ff52','#fd6488'), blue: invader('#4cedff','#55a2ff'),
  yellow: invader('#ffe754','#ff9d45'), green: invader('#55ffb2','#29f99b'),
  boss: invader('#fa88ff','#da59ff',true),
  carrier: broodShip(true), drone: broodShip(false),
  heart: surface(32,32,c => {
    shape(c,'M16 2L29 7V15Q29 24 16 30Q3 24 3 15V7Z',gradient(c,2,28,'#94ffec','#13cbea','#2373e6'),'#b9faff',1.5)
    shape(c,'M16 7L24 10V15Q24 20 16 25Z','#2466c2')
  }),
  coin: surface(32,32,c => {
    shape(c,'M16 1L29 8V24L16 31L3 24V8Z', gradient(c,1,31,'#fff695','#ffc531','#f28a13'),'#fff2a6',1.5)
    shape(c,'M16 6L25 11V21L16 26L7 21V11Z','#e68a15')
    shape(c,'M20 12H13V20H20',null,'#fff9a3',3.5)
  }),
  flag: surface(32,32,c => {
    shape(c,'M2 8L16 16L30 8M2 17L16 25L30 17',null,'#c39aff',4.5)
  })
}
for (const type of Object.keys(beams)) Art[type] = turret(type)
const guns = {}
for (const type of ['dart', 'cannon']) {
  guns[type] = { base: turret(type, 'base'), head: turret(type, 'head') }
}

function prepareTurret(type,path) {
  if (Art[path]) return
  Art[path] = turret(type,'whole',path)
  if (guns[type]) guns[path] = { base:turret(type,'base',path), head:turret(type,'head',path) }
}
