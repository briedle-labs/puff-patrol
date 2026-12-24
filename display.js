const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

function buildPad(active) {
  return surface(90,90,c=>{
    c.translate(45,45)
    const color = active ? '#b6ff59' : '#89d9f4'
    if (active) glow(c,0,0,45,'#a0fc7a83')
    oval(c,0,4,30,30,'#090e25')
    oval(c,0,0,29,29,gradient(c,-30,30,'#7384ad','#263452'),'#0b1227',2)
    oval(c,0,0,25,25,'#101a34','#bacff7',1)
    oval(c,0,0,20,20,active ? '#284d3d' : '#1c3052')
    for (let i=0;i<4;i++) {
      const p = new Path2D()
      p.arc(0,0,24,-.51,.51)
      shape(c,p,null,color,2.5)
      c.rotate(Math.PI/2)
    }
    shape(c,'M-9 0H9M0 -9V9',null,color,5)
  })
}

const towerSize = 108
const towerScale = { vega:1, bloom:.84, ember:.94 }

function towerPlatform(color) {
  return surface(128,128,c => {
    c.translate(64,64)
    glow(c,0,2,63,color+'65')
    oval(c,0,14,52,37,'#040819c0')
    const rim = 'M-48 -4L-34 -23H34L48 -4V19L29 36H-29L-48 19Z'
    shape(c,rim,gradient(c,-25,36,'#6784aa','#243457','#0a1228'),ink,6)
    shape(c,rim,null,color,2.6)
    shape(c,'M-43 -4L-30 -19H30L43 -4V15L26 30H-26L-43 15Z',ink)
    mirrored(c,() => {
      shape(c,'M44 4V16L32 27',null,color,4)
      shape(c,'M44 7V15',null,'white',2)
    })
  })
}

function rankBadge(color,level) {
  return surface(72,30,c => {
    c.translate(36,15)
    const trim = level === 5 ? '#ffe67a' : color
    shape(c,'M-33 -5H33L23 5H-23Z',trim,ink,3)
    shape(c,'M-16 -10H16L12 11H-12Z',ink,ink,3)
    shape(c,'M-14 -10H14L11 11H-11Z',ink,trim,2)
    c.fillStyle='white'
    c.textAlign='center'
    c.font='900 19px Arial,sans-serif'
    c.fillText(level,0,7)
  })
}

const sparkDirs = Array.from({ length: 10 }, (_, i) => {
  const a = i * Math.PI / 5, s = 1 + i % 3 * .16
  return [Math.cos(a) * s, Math.sin(a) * s]
})

// `sector` gives the roads and pads to draw. Without setFrame the canvas holds exactly the wide 900 by 576 map.
function battlefield(canvas, { emptyPads = true, rules, beamColor, drawTower, beforePads, afterEnemies, sector = Game.sector } = {}) {
  const c = canvas.getContext('2d',{alpha:false})
  const enemySpec = type => (typeof rules === 'function' ? rules() : rules || RULES).enemies[type] || RULES.enemies[type]
  let ground, backdrop, sectorKey
  let sx = 1, sy = 1, ox = 0, oy = 0
  let frame = null
  let span = { x:0, y:0, w:900, h:576 }
  const pad = buildPad(false), litPad = buildPad(true)
  const platforms = {}
  const ranks = {}
  for (const [type,color] of Object.entries(beams)) {
    platforms[type] = towerPlatform(color)
    ranks[type] = [1,2,3,4,5].map(level => rankBadge(color,level))
  }
  const boostHalo = surface(152,152,g => {
    g.translate(76,76)
    glow(g,0,0,74,'#ffe06798')
    oval(g,0,0,57,54,null,'#ffcb54',3)
  })
  const shard = new Path2D('M-5 -8L7 0L0 8Z')
  const reticle = new Path2D('M0 -28V-51M28 0H51M0 28V51M-28 0H-51')
  const shadowSprite = surface(80,26,g => oval(g,40,13,37,10.5,'#080e2599'))
  const chillSprite = surface(58,52,g => oval(g,29,26,26,23,'#70f5ff40',beams.frost,2))
  const bossChillSprite = surface(94,84,g => oval(g,47,42,44,39,'#70f5ff40',beams.frost,2))
  const rushSprite = surface(88,88,g => {
    g.translate(44,44)
    glow(g,0,0,42,'#ff414ebb')
    oval(g,0,0,31,28,null,'#ffb557',2)
  })
  const barrierSprite = surface(116,116,g => {
    g.translate(58,58)
    oval(g,0,0,48,48,'#68faff35','#5ceeff',3)
    const chevron = new Path2D('M-18 -48L0 -53L18 -48')
    for (let i=0;i<6;i++) {
      shape(g,chevron,null,'#d7ffff',4)
      g.rotate(Math.PI/3)
    }
  })
  const ambientMotes = {
    bloom: surface(6,6,g => oval(g,3,3,1.6,1.6,'#cdffaf')),
    ember: surface(6,10,g => oval(g,3,5,1.6,3,'#ffc463'))
  }
  const towerSprites = new Map()
  const labels = new Map()
  const combos = new Map()
  document.fonts.ready.then(() => {
    labels.clear()
    combos.clear()
  })
  const effects = []
  const frameBatches = new Map()
  const aim = []
  let time = 0

  function towerSprite(tower) {
    const art = tower.path || tower.type
    const key = art + ':' + tower.level
    let sprite = towerSprites.get(key)
    if (!sprite) {
      if (tower.path) prepareTurret(tower.type,tower.path)
      const gun = guns[art]
      sprite = surface(128,128,g => {
        g.drawImage(platforms[tower.type],0,0,128,128)
        if (tower.level === 5) oval(g,64,66,52,44,null,'#ffe375',2.6)
        if (gun) {
          g.drawImage(gun.base,64-towerSize/2,55-towerSize/2,towerSize,towerSize)
        } else {
          g.drawImage(Art[art],64-towerSize/2,55-towerSize/2,towerSize,towerSize)
          glow(g,64,42,23,beams[tower.type]+'55')
          g.drawImage(ranks[tower.type][tower.level-1],28,83,72,30)
        }
      })
      towerSprites.set(key,sprite)
    }
    return sprite
  }

  function labelSprite(text,color) {
    const key = color + text
    let sprite = labels.get(key)
    if (!sprite) {
      sprite = surface(76,34,g => {
        g.font = '800 18px Oxanium, sans-serif'
        g.textAlign = 'center'
        g.lineWidth = 4
        g.strokeStyle = ink
        g.fillStyle = color
        g.strokeText(text,38,24)
        g.fillText(text,38,24)
      })
      labels.set(key,sprite)
    }
    return sprite
  }

  function comboSprite(count) {
    let sprite = combos.get(count)
    if (!sprite) {
      const color = count >= RULES.swarm.target ? '#b6ff5c' : '#fff'
      sprite = surface(162,48,g => {
        g.font = '800 24px Oxanium, sans-serif'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.beginPath()
        g.roundRect(4,4,154,40,18)
        g.fillStyle = ink
        g.fill()
        g.strokeStyle = color
        g.lineWidth = 2
        g.stroke()
        g.fillStyle = color
        g.fillText(count + ' IN ONE!',81,25)
      })
      combos.set(count,sprite)
    }
    return sprite
  }

  function setMap(key) {
    if (sectorKey === key) return
    sectorKey = key
    if (!frame) ground = landscape(key)
    scaled.clear()
    backdrop = null
  }

  // The map at `scale` CSS pixels a unit, `left` and `top` pixels into a canvas of `room` that the terrain fills.
  function setFrame(next, density) {
    const { room, scale, left, top, view } = frame = next
    canvas.width = Math.round(room.width*density)
    canvas.height = Math.round(room.height*density)
    sx = sy = scale*density
    ox = Math.round(left*density)
    oy = Math.round(top*density)
    span = { x:-ox/sx, y:-oy/sy, w:canvas.width/sx, h:canvas.height/sy }
    scaled.clear()
    backdrop = landscape(sectorKey,sx,{ upright:view.upright, area:span, paths:sector({ sector:sectorKey }).paths })
    c.setTransform(sx,0,0,sy,ox,oy)
    c.lineJoin = c.lineCap = 'round'
  }

  function resize() {
    const width = Math.min(1800, Math.round(canvas.getBoundingClientRect().width * devicePixelRatio))
    if (!width || canvas.width === width && canvas.height === Math.round(width*.64)) return
    backdrop = null
    scaled.clear()
    canvas.width = width
    canvas.height = Math.round(width*.64)
    sx = canvas.width / 900
    sy = canvas.height / 576
    c.setTransform(sx,0,0,sy,0,0)
    c.lineJoin = c.lineCap = 'round'
  }

  function resample(source,width,height,alpha = true) {
    return surface(width,height,g => {
      g.imageSmoothingQuality = 'high'
      g.drawImage(source,0,0,width,height)
    },1,alpha)
  }

  const scaled = new Map()

  function stamp(image,x,y,w,h=w) {
    let sizes = scaled.get(image)
    if (!sizes) {
      sizes = new Map()
      scaled.set(image,sizes)
    }
    let picture = sizes.get(w)
    const height = Math.max(1,Math.round(h*sy))
    if (picture?.height !== height) {
      const width = Math.max(1,Math.round(w*sx))
      picture = resample(image,width,height)
      sizes.set(w,picture)
    }
    const left = Math.round(x*sx-picture.width/2), top = Math.round(y*sy-picture.height/2)
    c.drawImage(picture,left/sx,top/sy,picture.width/sx,picture.height/sy)
  }

  function drawRotated(image,cx,cy,angle,dx,dy,size,scale = 1) {
    const cos = Math.cos(angle) * scale, sin = Math.sin(angle) * scale
    c.setTransform(cos*sx,sin*sy,-sin*sx,cos*sy,cx*sx+ox,cy*sy+oy)
    c.drawImage(image,dx-size/2,dy-size/2,size,size)
    c.setTransform(sx,0,0,sy,ox,oy)
  }

  function batch(kind,type,duration) {
    const key = kind + ':' + type
    if (!frameBatches.has(key)) {
      const group = {kind, type, duration, age:0, items:[]}
      frameBatches.set(key,group)
      effects.push(group)
    }
    return frameBatches.get(key).items
  }

  function animate(events,s) {
    const pads = sector(s).pads
    for (const event of events) {
      const {kind,x,y} = event
      if (kind === 'shot') {
        const tower = s.towers[event.pad]
        if (!tower) continue
        const type = tower.type
        const [px,py] = pads[event.pad]
        const angle = Math.atan2(y-py+6,x-px)
        const length = drawTower && tower.unit ? 24 * towerScale[s.sector] : guns[type] ? towerSize * towerScale[s.sector] * .4 : 0
        const start = event.from || {x:px+Math.cos(angle)*length, y:py-6+Math.sin(angle)*length}
        aim[event.pad] = {angle, time}
        const tint = beamColor && beamColor(tower)
        batch('shots',tint ? type + '|' + tint : type,.18).push({start,x,y,radius:event.radius})
      } else if (kind === 'pop' && enemySpec(event.type).barrier && !reducedMotion.matches) {
        effects.push({...event, age:0, duration:1.35})
      } else if (kind === 'pop' || kind === 'leak' || kind === 'build') {
        batch('bursts',kind,.51).push(event)
      } else {
        effects.push({...event, age:0, duration:kind === 'combo' ? 1.05 : .51})
      }
    }
  }

  function shots(key,items,t) {
    const sep = key.indexOf('|')
    const type = sep < 0 ? key : key.slice(0,sep)
    const color = sep < 0 ? beams[type] : key.slice(sep+1)
    c.beginPath()
    for (const {start,x,y} of items) {
      c.moveTo(start.x,start.y)
      if (type === 'storm') {
        for (let i=1;i<8;i++) {
          c.lineTo(start.x + (x-start.x)*i/8 + Math.sin(i*9+t*40)*6,
                   start.y + (y-start.y)*i/8 + Math.cos(i*9+t*40)*6)
        }
      }
      c.lineTo(x,y)
    }
    c.strokeStyle = color+'75'
    c.lineWidth = 8*(1-t)+2
    c.stroke()
    c.strokeStyle = color
    c.lineWidth = 4*(1-t)+1
    c.stroke()
    c.strokeStyle = '#fff'
    c.lineWidth = 1.4
    c.stroke()
    for (const {start,x,y,radius} of items) {
      softGlow(c,start.x,start.y,16,color+'b0')
      if (radius || type === 'cannon' || type === 'frost') {
        const r = (radius || 30)*t
        oval(c,x,y,r,r,color+'33',color,2)
      }
      softGlow(c,x,y,21,color)
    }
  }

  function bursts(kind,items,t) {
    const color = kind==='leak' ? '#ff507d' : kind==='build' ? '#abff75' : '#ffdc72'
    const r = 12+34*t
    c.globalAlpha = 1-t
    c.beginPath()
    for (const {x,y} of items) {
      c.moveTo(x+r,y)
      c.arc(x,y,r,0,Math.PI*2)
    }
    c.strokeStyle = color
    c.lineWidth = 3*(1-t)
    c.stroke()
    c.fillStyle = color
    for (const {x,y} of items) {
      for (const [dx,dy] of sparkDirs) {
        c.fillRect(x+r*dx-2,y+r*dy-2,4,4)
      }
    }
    if (kind === 'build') return
    for (const {x,y,type} of items) {
      const spec = enemySpec(type)
      const label = kind === 'pop' ? '+'+spec.gold : '−'+spec.lives
      c.drawImage(labelSprite(label,color),x-38,y-42-31*t,76,34)
    }
  }

  function effect(e) {
    const {x,y,kind,type} = e
    const t = e.age/e.duration
    c.globalAlpha = 1-t*t
    if (kind === 'shots') return shots(type,e.items,t)
    if (kind === 'bursts') return bursts(type,e.items,t)
    if (kind === 'combo') {
      const left = Math.min(810,Math.max(90,x))
      const top = Math.max(28,y-75-t*30)
      c.drawImage(comboSprite(e.count),left-81,top-24,162,48)
    } else if (kind === 'strike') {
      const r = e.radius * Math.min(1, t*2.3)
      const laser = new Path2D()
      laser.moveTo(x+48,-20)
      laser.lineTo(x,y)
      shape(c,laser,null,'#ea48ff77',50*(1-t))
      shape(c,laser,null,'#fc9aff',23*(1-t))
      shape(c,laser,null,'#fff',10*(1-t))
      softGlow(c,x,y,Math.max(1,r*1.25),'#ff87ffdb')
      oval(c,x,y,r,r,'#ff8aff32','#ff9eef',8*(1-t))
      oval(c,x,y,r*.87,r*.87,null,'#fff',3*(1-t))
    } else if (kind === 'barrier' || kind === 'break') {
      const r = kind === 'barrier' ? 120-73*t : 48+95*t
      c.globalAlpha = 1-t
      oval(c,x,y,r,r,'#76efff12','#6af8ff',5)
      for (let i=0;i<14;i++) {
        const angle = i * Math.PI / 7
        c.save()
        c.translate(x+r*Math.cos(angle),y+r*Math.sin(angle))
        c.rotate(angle+t*5)
        shape(c,shard,'#9efaff')
        c.restore()
      }
    } else if (kind === 'warp') {
      c.globalAlpha = 1-t
      for (let i=0; i<3; i++) {
        const r = (27+i*11)*(1-t)
        oval(c,x,y,r*.65,r,null,i===1 ? '#fff' : '#fc89fa',3)
      }
    } else if (kind === 'heal') {
      c.globalAlpha = 1-t
      const r = e.radius * Math.sqrt(t)
      oval(c,x,y,r,r,'#52ff9425','#77ffb1',3)
      for (let i=0; i<6; i++) {
        const xx=x+r*.72*Math.cos(i*Math.PI/3), yy=y+r*.72*Math.sin(i*Math.PI/3)
        c.fillStyle='#a8ffba'
        c.fillRect(xx-2,yy-8,4,16)
        c.fillRect(xx-8,yy-2,16,4)
      }
    } else if (kind === 'pop') {
      softGlow(c,x,y,160*(1-t)+2,'#ffd7ffb0')
      for (let i=0;i<3;i++) {
        const r = (140 + i*42) * Math.sqrt(t)
        oval(c,x,y,r,r*.65,null,['#fff','#f08eff','#77edff'][i],6*(1-t))
      }
      for (let i=0;i<48;i++) {
        const angle=i*2.4, d=(100+i%7*47)*t
        c.save()
        c.translate(x+d*Math.cos(angle),y+d*Math.sin(angle)+94*t*t)
        c.rotate(angle+8*t)
        c.fillStyle = ['#f08eff','#fff5a3','#b7ff62','#61dafa'][i%4]
        c.fillRect(-4,-2,11,5)
        c.restore()
      }
    }
  }

  function draw(s,focus,choice,dt,aiming,aimPoint) {
    frameBatches.clear()
    time += dt
    backdrop ??= ground.width === canvas.width && ground.height === canvas.height
      ? ground : resample(ground,canvas.width,canvas.height,false)
    c.drawImage(backdrop,span.x,span.y,span.w,span.h)
    const map = sector(s)
    if (s.phase === 'running' && s.sector !== 'vega' && !reducedMotion.matches) {
      const ember = s.sector === 'ember'
      const mote = ambientMotes[s.sector]
      const hh = ember ? 5 : 3, mh = ember ? 10 : 6
      const drift = time * (ember ? 45 : 16)
      for (let i=0; i<21; i++) {
        const x = i*139%900 + 12*Math.sin(i+time)
        const y = 586 - (i*247 + drift)%600
        c.globalAlpha = .4+.32*Math.sin(time*3+i)
        c.drawImage(mote,x-3,y-hh,6,mh)
      }
      c.globalAlpha = 1
    }
    if (s.swarm && s.phase === 'running') {
      for (const path of map.paths) {
        const y = path[0][1]
        softGlow(c,8,y,72,'#ff489bcf')
        oval(c,6,y,20+Math.sin(time*8)*4,47,null,'#ffaeed',3)
      }
    }
    const scale = towerScale[s.sector]
    if (beforePads) beforePads(c, { state: s, focus, time, scale, sx, sy, stamp })
    const selected = !drawTower && (s.towers[focus] || (choice && {type:choice,level:1}))
    if (focus != null && selected) {
      const [x,y] = map.pads[focus]
      const r = Game.stats(selected,s).range
      const color = beams[selected.type]
      oval(c,x,y,r,r,color+'20',color,2)
    }
    const pads = map.pads
    for (let i=0; i<pads.length; i++) {
      const [x,y] = pads[i]
      const tower = s.towers[i]
      if (!tower) {
        if (!emptyPads) continue
        stamp(i===focus || choice ? litPad : pad,x,y,i===focus ? 104 : 90)
        if (choice && i===focus) {
          c.globalAlpha=.72
          stamp(Art[choice],x,y-8,towerSize*scale)
          c.globalAlpha=1
        }
        continue
      }
      const plain = () => {
        if (s.boost > 0) stamp(boostHalo,x,y,152*scale)
        if (i===focus) oval(c,x,y,55*scale,55*scale,'#172645',beams[tower.type],3*scale)
        stamp(towerSprite(tower),x,y,128*scale)
        const gun = guns[tower.path || tower.type]
        if (!gun) return
        const slot = aim[i]
        const kick = slot == null ? 0 : Math.max(0,1-(time-slot.time)*7)
        drawRotated(gun.head,x,y-5*scale,(slot?.angle ?? -.65)+.65,-6*kick,-3+5*kick,towerSize,scale)
        c.drawImage(ranks[tower.type][tower.level-1],x-36*scale,y+19*scale,72*scale,30*scale)
      }
      if (drawTower) drawTower(c, { tower, pad: i, x, y, scale, aim: aim[i], time, focus: i === focus, stamp, plain })
      else plain()
    }
    const target = aiming && Game.strikeTarget(s,aimPoint)
    if (target) {
      const {x,y} = target
      const r = s.weapon.radius
      if (aimPoint) {
        c.beginPath()
        c.rect(0,0,900,576)
        c.moveTo(x+r,y)
        c.arc(x,y,r,0,Math.PI*2)
        c.fillStyle = '#090c2385'
        c.fill('evenodd')
      }
      oval(c,x,y,r,r,'#ff57ee2e','#ffa0f6',2)
      c.save()
      c.translate(x,y)
      shape(c,reticle,null,'#ffafff',3)
      c.restore()
    }
    const enemies = s.enemies
    for (const enemy of enemies) {
      const size = shipSizes[enemy.type] ?? 49
      stamp(shadowSprite,enemy.x,enemy.y+size*.29,size*.8,size*.26)
    }
    for (const enemy of enemies) {
      const {type,x,y,hp,maxHp,chill} = enemy
      const spec = enemySpec(type)
      const boss = spec.barrier
      const size = shipSizes[type] ?? 49
      if (enemy.warp > 0) {
        const r = 46 - enemy.warp * 19
        oval(c,x,y-5,r*.76,r,'#f36eff32','#ffaeff',3)
      }
      if (spec.rush && hp <= maxHp / 2) stamp(rushSprite,x,y,88)
      if (boss) {
        softGlow(c,x,y,61 + Math.sin(time*4)*4,'#f05bff80')
        oval(c,x,y+8,43,14,null,'#f39cfdab',3)
      }
      if (chill > 0) {
        if (boss) stamp(bossChillSprite,x,y,94,84)
        else stamp(chillSprite,x,y,58,52)
      }
      stamp(Art[type],x,y-5+Math.sin(time*3+x*.04)*2,size)
      if (enemy.barrier) {
        drawRotated(barrierSprite,x,y-4,reducedMotion.matches ? 0 : time*.65,0,0,116*size/83)
      }
    }
    for (const enemy of enemies) {
      const {type,x,y,hp,maxHp,chill} = enemy
      const boss = enemySpec(type).barrier
      if (hp < maxHp || boss) {
        const w=boss ? 72 : 32, top=y-(boss ? shipSizes[type]*.56+10 : (shipSizes[type] || 49)*.5+11)
        c.fillStyle=ink
        c.fillRect(x-w/2-2,top-2,w+4,8)
        c.fillStyle=chill>0 ? beams.frost : boss ? '#fe6ed3' : '#c4ff62'
        c.fillRect(x-w/2,top,w*hp/maxHp,4)
      }
    }
    if (afterEnemies) afterEnemies(c, { state: s, focus, time, scale, sx, sy, stamp })
    let keep = 0
    for (const e of effects) {
      e.age += dt
      if (e.age >= e.duration) continue
      effects[keep++] = e
      if (e.kind !== 'combo') effect(e)
    }
    effects.length = keep
    for (const e of effects) if (e.kind === 'combo') effect(e)
    c.globalAlpha = 1
  }
  return { draw, animate, resize, setFrame, setMap, busy: () => effects.length > 0,
    reset() { effects.length=0; frameBatches.clear(); aim.length=0 } }
}
