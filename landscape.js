// A fixed seed keeps the same stars, outcrops and terrain on every redraw.
function randomSequence(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647
}

function stars(c, w, h, count) {
  const random = randomSequence(530)
  for (let i = 0; i < count; i++) {
    const x = random()*w, y = random()*h
    const r = i % 21 === 0 ? 1.35 : random()*.8 + .2
    c.globalAlpha = .25 + random()*.7
    if (r > 1) {
      softGlow(c, x, y, 9, '#61cafa80')
      c.fillStyle = '#b9eeff'
      c.fillRect(x-.35, y-3, .7, 6)
      c.fillRect(x-3, y-.35, 6, .7)
    }
    oval(c, x, y, r, r, '#e0f8ff')
  }
  c.globalAlpha = 1
}

function paintSky(canvas, key = 'vega') {
  const w = innerWidth, h = innerHeight
  const scale = Math.min(2, devicePixelRatio)
  const width = Math.round(w * scale), height = Math.round(h * scale)
  if (canvas.width === width && canvas.height === height && canvas.dataset.sector === key) return
  canvas.width = width
  canvas.height = height
  canvas.dataset.sector = key
  const c = canvas.getContext('2d', { alpha: false })
  c.scale(scale,scale)
  c.fillStyle = '#070b1b'
  c.fillRect(0,0,w,h)
  const colors = {
    vega: ['#1c3056ac','#32165689'], bloom: ['#074451ac','#123c4589'], ember: ['#5b2536ab','#451f2b89']
  }[key]
  glow(c, .1*w, .1*h, .58*w, colors[0])
  glow(c, .9*w, .9*h, .66*w, colors[1])
  stars(c, w, h, Math.floor(w*h/3900))
}

function planet(c, x, y) {
  c.save()
  c.translate(x, y)
  c.rotate(-.31)
  glow(c, 0, 0, 144, '#bd63fbbb')
  oval(c, 0, 0, 115, 18, null, '#c5afff93', 3)
  oval(c, 0, 0, 105, 15, null, '#ffcda6bb', 7)
  const globe = new Path2D()
  globe.arc(0,0,66,0,Math.PI*2)
  shape(c,globe,gradient(c,-64,67,'#fff5ad','#ff9794','#c65dc6','#5a37af'),'#f8bfff',2)
  c.save()
  c.clip(globe)
  for (let i=0; i<13; i++) {
    const y = -54+i*10
    shape(c,'M-75 '+y+'q75 18 150 -3',null,i%3 ? '#692aaa42' : '#ffd9a947',i%3+2)
  }
  const shade = c.createRadialGradient(47,-12,12,40,-22,111)
  shade.addColorStop(0,'#fff1b521')
  shade.addColorStop(.65,'#56299a66')
  shade.addColorStop(1,'#150f54e8')
  shape(c,globe,shade)
  c.restore()
  for (const [rx,ry,color,width] of [[107,15,'#ffd5b2',6],[115,19,'#f3cfff',2],[94,12,'#ff88c7',2]]) {
    const ring = new Path2D()
    ring.ellipse(0,0,rx,ry,0,0,Math.PI)
    shape(c,ring,null,color,width)
  }
  c.restore()
}

function boulder(c,x,y,r) {
  c.save()
  c.translate(x,y)
  c.scale(r/30,r/30)
  oval(c, 0, 9, 34, 17, '#080e205e')
  shape(c,'M-29 7L-21 -12L-6 -20L12 -17L27 -3L29 10L15 19L-10 20Z','#10142e')
  shape(c,'M-29 5L-21 -12L-6 -20L12 -17L26 -3L8 3L-14 3Z','#4a4676')
  shape(c,'M-29 5L-12 -4L-2 -2L-10 16L-24 12Z','#35325c')
  shape(c,'M-12 -4L-6 -20L12 -17L20 -7L0 -2Z','#625989')
  shape(c,'M-29 5L-21 -12L-6 -20L12 -17L-3 -16L-17 -9Z','#8473a9')
  shape(c,'M-2 -2L20 -7L26 -3L12 9L-10 16Z','#252445')
  c.restore()
}

function crystals(c,x,y,size,aqua=false) {
  const colors = aqua ? ['#9fbefa','#5595d7','#4057a2','#273365'] : ['#e0b5ff','#c079ef','#8042bf','#4d2884']
  const [shine,light,mid,dark] = colors
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  glow(c,0,-12,68,light+'38')
  boulder(c,0,0,28)
  for (const [dx,dy,h,lean] of [[-10,0,38,-.65],[7,-4,53,.4],[-3,2,66,-.12],[10,6,29,.9],[-12,7,23,-.5]]) {
    c.save()
    c.translate(dx,dy)
    c.rotate(lean)
    c.scale(h/50,h/50)
    shape(c, 'M-8 -8L-10 -36L0 -50L10 -36L8 -7L0 0Z',gradient(c,-50,0,light,mid,dark),'#1a123e',1.5)
    shape(c, 'M0 -50L-10 -36L-3 -32L10 -36Z',shine)
    shape(c, 'M0 -50L-3 -32L10 -36Z',light)
    shape(c, 'M-10 -36L-3 -32L0 -1L-8 -8Z',gradient(c,-36,0,light,mid))
    shape(c, 'M-3 -32L10 -36L7 -9L4 -23Z',mid)
    shape(c, 'M-10 -36L-3 -32L0 -3',null,shine,1.1)
    c.restore()
  }
  glow(c,1,-36,36,light+'21')
  for (const [px,py] of [[14,-65],[-22,-37]]) {
    shape(c,'M'+px+' '+py+'l1 4 3 1 -3 1 -1 4 -1 -4 -3 -1 3 -1Z',shine)
  }
  c.restore()
}

function crater(c,x,y,r) {
  c.save()
  c.translate(x,y)
  c.scale(1,.57)
  oval(c,0,0,r,r,'#414169','#171c3c',2)
  oval(c,0,-3,r*.93,r*.93,gradient(c,-r,r,'#13162e','#36315a'))
  oval(c,0,-2,r*.75,r*.75,gradient(c,-r,r,'#12152a','#272344'))
  c.restore()
}

function track(c, lanes, key, ahead = 0) {
  const path = new Path2D()
  const [light,rail,road,edge] = {
    vega: ['#b0eaff','#49d2f5','#354974','#64749f'],
    bloom: ['#abffe6','#39e7b8','#214a58','#519289'],
    ember: ['#ffe8bf','#ffaf44','#44445f','#91716c']
  }[key]
  for (const points of lanes) {
    const [[x,y],[nx,ny]] = points
    const angle = Math.atan2(ny-y,nx-x)
    path.moveTo(x-ahead*Math.cos(angle),y-ahead*Math.sin(angle))
    for (let i=1; i<points.length-1; i++) {
      path.arcTo(...points[i], ...points[i+1], 37)
    }
    path.lineTo(...points.at(-1))
  }
  c.save()
  c.translate(0,6)
  shape(c,path,null,'#0d102de0',82)
  c.translate(0,-6)
  c.shadowColor = rail
  c.shadowBlur = c.getTransform().a * 11
  shape(c,path,null,'#111933',76)
  c.shadowBlur = 0
  shape(c,path,null,edge,70)
  shape(c,path,null,'#17203e',66)
  shape(c,path,null,rail,60)
  shape(c,path,null,'#203359',56)
  shape(c,path,null,road,48)
  c.lineCap = 'butt'
  c.setLineDash([2,32])
  shape(c,path,null,'#192b4a80',53)
  c.setLineDash([11,57])
  shape(c,path,null,light,61)
  shape(c,path,null,road,54)
  c.setLineDash([7,11])
  shape(c,path,null,'#a9c8f358',2.5)
  c.restore()
  for (const points of lanes) arrows(c,points,light)
}

function arrows(c,points,light) {
  for (let i=1; i<points.length; i++) {
    const [x,y] = points[i-1]
    const dx = points[i][0]-x, dy = points[i][1]-y
    const length = Math.hypot(dx,dy)
    const first = i === 1 ? 151 : 62
    const last = length - (i === points.length-1 ? 80 : 47)
    if (first > last) continue
    const count = 1 + Math.floor((last-first)/115)
    for (let j=0; j<count; j++) {
      const position = (first+(last-first)*(j+.5)/count)/length
      c.save()
      c.translate(x + dx*position,y + dy*position)
      c.rotate(Math.atan2(dy,dx))
      shape(c,'M-8 -9L0 0L-8 9M2 -9L10 0L2 9',null,light,4)
      c.restore()
    }
  }
}

function reactor(c,x,y) {
  c.save()
  c.translate(x,y)
  glow(c,0,0,80,'#26e5ff8a')
  const armor = steel(c)
  shape(c,'M-42 -22L-21 -44H21L42 -22V24L21 46H-21L-42 24Z',armor,ink,4)
  shape(c,'M-38 -18L-19 -38H19L38 -18V18L19 38H-19L-38 18Z','#101c39','#6488ac',2)
  oval(c,0,0,30,30,'#0c234c','#52eeff',3)
  glow(c,0,0,39,'#36eeffdf')
  shape(c,'M0 -21L18 -13V2Q17 14 0 23Q-17 14 -18 2V-13Z',gradient(c,-20,21,'#abffff','#11cdea','#306ffc'),'#f1ffff',2.6)
  shape(c,'M0 -16L13 -10V1Q12 10 0 17Z','#1369dcd1')
  for (const dy of [-36,36]) {
    c.save()
    c.translate(0,dy)
    shape(c,'M-25 -7H25L19 7H-19Z',armor,ink,2)
    shape(c,'M-13 0H13',null,ink,6)
    shape(c,'M-13 0H13',null,'#50fffa',3)
    c.restore()
  }
  c.restore()
}

// Vega Rift laid out for each way of holding it. The tower game and the Lab share the wide one.
const vegaWide = {
  planet: [112,14], haze: [690,5],
  island: ({ x,w }) => {
    const left = x-10, right = x+w+20
    return 'M'+left+' 95L40 73L94 89L135 71L209 66L255 24L315 16L384 47L467 31L501 45L574 30L660 51L700 43L737 66L835 28L'+right+' 64V530L843 521L816 563L738 568L695 605H249L193 564L78 549L46 516L'+(left-2)+' 502Z'
  },
  light: [40,550],
  craters: [[70,350,30],[228,514,23],[300,214,30],[315,244,9],[531,322,23],[614,216,12],[476,394,13],[570,485,37],[616,514,13],[836,214,23],[832,480,14],[216,105,11]],
  boulders: [[9,463,52],[36,500,35],[70,532,32],[170,547,44],[320,554,37],[753,545,43],[809,531,53],[873,516,41],[880,84,41],[839,62,28],[216,76,23],[338,49,34],[590,55,26],[715,69,34],[597,303,24],[273,362,25],[24,291,28],[474,485,26],[853,273,27]],
  crystals: [
    [30,430,.78],[126,534,.57,true],[261,536,.66],[332,374,.53,true],
    [350,70,.56],[482,69,.43,true],[585,300,.62],[518,537,.47,true],
    [808,520,.8],[871,306,.53,true],[856,110,.73],[26,222,.45,true],[637,553,.4]
  ]
}
const vegaUpright = {
  planet: [556,112], haze: [560,420],
  island: ({ y }) => {
    const top = Math.min(-60,y-30)
    return 'M34 '+top+'L20 -40L42 30L16 108L48 176L26 246L54 306L8 344L-14 398L0 462L42 502L24 566L50 622L22 690L44 742L20 806L54 858L96 912L156 930L236 948L326 930L404 942L476 908L512 856L494 806L536 744L514 692L542 624L520 562L546 498L522 436L552 372L574 306L550 240L518 214L500 158L512 92L498 28L514 -40L506 '+top+'Z'
  },
  light: [0,880],
  craters: [[232,60,22],[70,225,24],[86,300,10],[372,246,16],[392,336,10],[92,505,17],[268,580,24],[300,612,9],[400,560,12],[500,740,16],[86,838,20],[378,826,14],[120,-46,26],[300,-30,18]],
  boulders: [[30,64,24],[24,150,34],[30,322,26],[528,214,24],[562,322,38],[16,500,28],[34,612,36],[536,560,24],[540,650,34],[24,742,34],[510,806,28],[64,882,38],[136,912,26],[330,918,34],[420,922,40],[500,884,36],[240,930,24],[238,326,17],[226,520,15],[28,-30,34],[506,8,18],[200,-64,24]],
  crystals: [
    [226,104,.58],[52,272,.7],[28,300,.42,true],[372,312,.52,true],[234,342,.36],
    [542,374,.74],[522,506,.42,true],[62,532,.72],[30,566,.42,true],[258,524,.48],
    [368,606,.4,true],[540,702,.62],[70,812,.7],[362,874,.5,true],[504,872,.78],
    [110,912,.5,true],[84,6,.44,true],[346,-22,.55],[210,-52,.66],[282,936,.5]
  ]
}

function vegaTerrain(c, plan = vegaWide, area = { x:0, y:0, w:900, h:576 }) {
  const { x:left, y:top, w, h } = area
  const share = w*h/(900*576)
  const rand = randomSequence(3307)
  c.fillStyle = gradient(c,top,top+h,'#161440','#38246a','#071832')
  c.fillRect(left,top,w,h)
  glow(c,...plan.haze,250,'#405af5a6')
  c.save()
  c.translate(left,top)
  stars(c,w,h,Math.round(760*share))
  c.restore()
  planet(c,...plan.planet)
  const island = new Path2D(plan.island(area))
  c.save()
  c.translate(0,28)
  shape(c,island,'#0b0c20','#141336',7)
  c.translate(0,-28)
  shape(c,island,gradient(c,...plan.light,'#35305d','#24274c','#272449','#39305b'),'#615689',6)
  c.clip(island)
  for(let i=0;i<260*share;i++) {
    const x=left+rand()*w, y=top+rand()*h
    c.fillStyle = i%2 ? '#6c528514' : '#0a1c3c17'
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(x+rand()*110,y+rand()*26)
    c.lineTo(x+rand()*80,y+rand()*90)
    c.fill()
  }
  for(let i=0;i<2200*share;i++) {
    const x=left+rand()*w, y=top+rand()*h, r=rand()**3*2+.4
    oval(c,x,y,r,r*.64,i%2 ? '#baaff52b' : '#15102b66')
  }
  for(const args of plan.craters) crater(c,...args)
  for (let i=0; i<85*share; i++) boulder(c,left+rand()*w,top+rand()*h,rand()*9+3)
  c.restore()
  for(const [x,y,r] of plan.boulders) {
    boulder(c,x,y,r)
    boulder(c,x+r*.74,y+r*.33,r*.55)
  }
}

function gate(c,x,y,angle = 0) {
  c.save()
  if (angle) {
    c.translate(x,y)
    c.rotate(angle)
    x = y = 0
  }
  glow(c,x+6,y,68,'#ff188caa')
  oval(c,x,y,20,48,'#8c2cb2','#ff57d0',5)
  oval(c,x,y,15,42,'#ff77f9','#ffecff',3)
  c.restore()
}

// The painter for each map, then its wide and upright campaign layouts.
const terrains = {
  vega: () => [vegaTerrain,vegaWide,vegaUpright],
  bloom: () => [bloomTerrain,bloomField,bloomUpright],
  ember: () => [emberTerrain,emberField,emberUpright]
}

// A map on any canvas around it. `area` is the part to paint in map units, which may reach past the map's edges.
function campaignGround(key, { upright, area, paths }, scale) {
  const [terrain,wide,tall] = terrains[key]()
  const plan = upright ? tall : wide
  const spare = upright ? -area.y : -area.x
  // The gates move back to where ships appear when there is ground behind them to stand on.
  const step = 30-Math.min(30,spare)
  return surface(area.w+.01,area.h+.01,c => {
    c.translate(-area.x,-area.y)
    terrain(c,plan,area)
    track(c,paths,key,spare+40)
    for (const args of plan.crystals || []) crystals(c,...args)
    for (const [[x,y]] of paths) {
      if (upright) gate(c,x,y+step,Math.PI/2)
      else gate(c,x+step,y)
    }
    reactor(c,...paths[0].at(-1))
  },scale,false)
}

const thumbCache = new Map()

function renderLandscape(key, scale) {
  const map = RULES.sectors[key]
  return surface(900,576,c => {
    if (key === 'bloom') bloomTerrain(c)
    else if (key === 'ember') emberTerrain(c)
    else vegaTerrain(c)
    track(c,map.paths,key)
    if (key === 'vega') for (const args of vegaWide.crystals) crystals(c,...args)
    for (const path of map.paths) gate(c,6,path[0][1])
    reactor(c,...map.paths[0].at(-1))
  },scale,false)
}

function landscape(key = 'vega', scale = 2, ground) {
  if (ground) return campaignGround(key,ground,scale)
  if (scale === 2) return renderLandscape(key,scale)
  let master = thumbCache.get(key)
  if (!master) {
    master = renderLandscape(key,.5)
    thumbCache.set(key,master)
  }
  return surface(900,576,c => c.drawImage(master,0,0,900,576),scale,false)
}
