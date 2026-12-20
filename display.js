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

function battlefield(canvas) {
  const c = canvas.getContext('2d')
  let ground
  const pad = buildPad(false), litPad = buildPad(true)
  const platforms = {}
  const ranks = {}
  for (const [type,color] of Object.entries(beams)) {
    platforms[type] = towerPlatform(color)
    ranks[type] = [1,2,3,4,5].map(level => rankBadge(color,level))
  }
  const effects = []
  const aim = []
  let time = 0

  function setMap(key) {
    if (ground?.dataset.sector === key) return
    ground?.remove()
    ground = landscape(key)
    ground.id = 'terrain'
    ground.dataset.sector = key
    ground.setAttribute('aria-hidden', 'true')
    canvas.parentNode.prepend(ground)
  }

  function resize() {
    const scale = canvas.getBoundingClientRect().width / 900
    const width = Math.min(1800, Math.ceil(900 * scale * Math.max(1.25, devicePixelRatio)))
    if (!width || canvas.width === width && canvas.height === Math.round(width*.64)) return
    canvas.width = width
    canvas.height = Math.round(width*.64)
    c.setTransform(canvas.width/900,0,0,canvas.height/576,0,0)
    c.lineJoin = c.lineCap = 'round'
  }

  function stamp(image,x,y,size) {
    c.drawImage(image,x-size/2,y-size/2,size,size)
  }

  function animate(events,s) {
    for (const event of events) {
      if (event.kind === 'shot') {
        const type = s.towers[event.pad].type
        const [x,y] = Game.sector(s).pads[event.pad]
        const angle = Math.atan2(event.y-y+6,event.x-x)
        const length = guns[type] ? towerSize * towerScale[s.sector] * .4 : 0
        const start = event.from || { x:x+Math.cos(angle)*length, y:y-6+Math.sin(angle)*length }
        aim[event.pad] = {angle, time}
        effects.push({...event, age:0, type, start, duration:.18})
      } else {
        const finale = event.kind === 'pop' && RULES.enemies[event.type].barrier
        effects.push({...event, age:0, duration:finale ? 1.35 : event.kind === 'combo' ? 1.05 : .51})
      }
    }
  }

  function effect(e) {
    const {x,y,start,kind,type} = e
    const t = e.age/e.duration
    c.save()
    c.globalAlpha = 1-t*t
    if (kind === 'combo') {
      const text = e.count + ' IN ONE!'
      const left = Math.min(810,Math.max(90,x))
      const top = Math.max(28,y-75-t*30)
      const color = e.count >= RULES.swarm.target ? '#b6ff5c' : '#fff'
      c.font = '800 24px Oxanium, sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      const badge = new Path2D()
      badge.roundRect(left-77,top-20,154,40,18)
      shape(c,badge,ink,color,2)
      c.fillStyle = color
      c.fillText(text,left,top+1)
    } else if (kind === 'strike') {
      const r = e.radius * Math.min(1, t*2.3)
      const laser = new Path2D()
      laser.moveTo(x+48,-20)
      laser.lineTo(x,y)
      shape(c,laser,null,'#ea48ff77',50*(1-t))
      shape(c,laser,null,'#fc9aff',23*(1-t))
      shape(c,laser,null,'#fff',10*(1-t))
      glow(c,x,y,Math.max(1,r*1.25),'#ff87ffdb')
      oval(c,x,y,r,r,'#ff8aff32','#ff9eef',8*(1-t))
      oval(c,x,y,r*.87,r*.87,null,'#fff',3*(1-t))
    } else if (kind === 'shot') {
      const beam = new Path2D()
      beam.moveTo(start.x,start.y)
      if (type === 'storm') {
        for (let i=1;i<8;i++) {
          beam.lineTo(start.x + (x-start.x)*i/8 + Math.sin(i*9+t*40)*6,
                      start.y + (y-start.y)*i/8 + Math.cos(i*9+t*40)*6)
        }
      }
      beam.lineTo(x,y)
      shape(c,beam,null,beams[type]+'75',8*(1-t)+2)
      shape(c,beam,null,beams[type],4*(1-t)+1)
      shape(c,beam,null,'#ffffff',1.4)
      glow(c,start.x,start.y,16,beams[type]+'b0')
      if (type === 'cannon' || type === 'frost') {
        const r = (e.radius || 30)*t
        oval(c,x,y,r,r,beams[type]+'33',beams[type],2)
      }
      glow(c,x,y,21,beams[type])
    } else if (kind === 'barrier' || kind === 'break') {
      const r = kind === 'barrier' ? 120-73*t : 48+95*t
      c.globalAlpha = 1-t
      oval(c,x,y,r,r,'#76efff12','#6af8ff',5)
      for (let i=0;i<14;i++) {
        const angle = i * Math.PI / 7
        c.save()
        c.translate(x+r*Math.cos(angle),y+r*Math.sin(angle))
        c.rotate(angle+t*5)
        shape(c,'M-5 -8L7 0L0 8Z','#9efaff')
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
    } else if (kind === 'pop' && RULES.enemies[type].barrier && !reducedMotion.matches) {
      glow(c,x,y,160*(1-t)+2,'#ffd7ffb0')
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
    } else {
      const color = kind==='leak' ? '#ff507d' : kind==='build' ? '#abff75' : '#ffdc72'
      const r = 12+34*t
      c.globalAlpha = 1-t
      oval(c,x,y,r,r,null,color,3*(1-t))
      for (let i=0;i<10;i++) {
        const a = i*Math.PI/5, d=r*(1+i%3*.16)
        oval(c,x+d*Math.cos(a),y+d*Math.sin(a),2.2,2.2,color)
      }
      if (kind !== 'build') {
        const label = kind === 'pop' ? '+'+RULES.enemies[type].gold : '−'+RULES.enemies[type].lives
        c.font = '800 18px Oxanium, sans-serif'
        c.textAlign = 'center'
        c.lineWidth = 4
        c.strokeStyle = ink
        c.fillStyle = color
        c.strokeText(label,x,y-18-31*t)
        c.fillText(label,x,y-18-31*t)
      }
    }
    c.restore()
  }

  function ship(type,x,y,scale=1) {
    const size = (shipSizes[type] ?? 49)*scale
    oval(c,x,y+size*.29,size*.37,size*.105,'#080e2599')
    stamp(Art[type],x,y-5+Math.sin(time*3+x*.04)*2,size)
  }

  function draw(s,focus,choice,dt,aiming,aimPoint) {
    time += dt
    c.clearRect(0,0,900,576)
    const map = Game.sector(s)
    if (s.phase === 'running' && s.sector !== 'vega' && !reducedMotion.matches) {
      const ember = s.sector === 'ember'
      const color = ember ? '#ffc463' : '#cdffaf'
      for (let i=0; i<21; i++) {
        const x = i*139%900 + 12*Math.sin(i+time)
        const y = 586 - (i*247 + time*(ember ? 45 : 16))%600
        c.globalAlpha = .4+.32*Math.sin(time*3+i)
        oval(c,x,y,1.6,ember ? 3 : 1.6,color)
      }
      c.globalAlpha = 1
    }
    if (s.swarm && s.phase === 'running') {
      for (const path of map.paths) {
        const y = path[0][1]
        glow(c,8,y,72,'#ff489bcf')
        oval(c,6,y,20+Math.sin(time*8)*4,47,null,'#ffaeed',3)
      }
    }
    const selected = s.towers[focus] || (choice && {type:choice,level:1})
    if (focus != null && selected) {
      const [x,y] = map.pads[focus]
      const r = Game.stats(selected,s).range
      const color = beams[selected.type]
      oval(c,x,y,r,r,color+'20',color,2)
    }
    map.pads.forEach(([x,y],i)=>{
      const tower = s.towers[i]
      if (!tower) {
        stamp(i===focus || choice ? litPad : pad,x,y,i===focus ? 104 : 90)
        if (choice && i===focus) {
          c.globalAlpha=.72
          stamp(Art[choice],x,y-8,towerSize*towerScale[s.sector])
          c.globalAlpha=1
        }
        return
      }
      const scale = towerScale[s.sector]
      c.save()
      c.translate(x*(1-scale),y*(1-scale))
      c.scale(scale,scale)
      const art = tower.path || tower.type
      if (tower.path) prepareTurret(tower.type,tower.path)
      if (s.boost>0) {
        glow(c,x,y,74,'#ffe06798')
        oval(c,x,y,57,54,null,'#ffcb54',3)
      }
      if (i===focus) oval(c,x,y,55,55,'#172645',beams[tower.type],3)
      stamp(platforms[tower.type],x,y,128)
      if (tower.level === 5) oval(c,x,y+2,52,44,null,'#ffe375',2.6)
      const gun = guns[art]
      if (gun) {
        stamp(gun.base,x,y-9,towerSize)
        const lastShot = aim[i]?.time
        c.save()
        c.translate(x,y-5)
        c.rotate((aim[i]?.angle ?? -.65)+.65)
        const kick = lastShot == null ? 0 : Math.max(0,1-(time-lastShot)*7)
        stamp(gun.head,-6*kick,-3+5*kick,towerSize)
        c.restore()
      } else {
        stamp(Art[art],x,y-9,towerSize)
        glow(c,x,y-22,23,beams[tower.type]+'55')
      }
      c.drawImage(ranks[tower.type][tower.level-1],x-36,y+19,72,30)
      c.restore()
    })
    const target = aiming && Game.strikeTarget(s,aimPoint)
    if (target) {
      const {x,y} = target
      const r = s.weapon.radius
      if (aimPoint) {
        const shade = new Path2D()
        shade.rect(0,0,900,576)
        shade.moveTo(x+r,y)
        shade.arc(x,y,r,0,Math.PI*2)
        c.fillStyle = '#090c2385'
        c.fill(shade,'evenodd')
      }
      oval(c,x,y,r,r,'#ff57ee2e','#ffa0f6',2)
      c.save()
      c.translate(x,y)
      for (let i=0;i<4;i++) {
        shape(c,'M0 -28V-51',null,'#ffafff',3)
        c.rotate(Math.PI/2)
      }
      c.restore()
    }
    for (const enemy of s.enemies) {
      const {type,x,y,hp,maxHp,chill} = enemy
      const boss = RULES.enemies[type].barrier
      if (enemy.warp > 0) {
        const r = 46 - enemy.warp * 19
        oval(c,x,y-5,r*.76,r,'#f36eff32','#ffaeff',3)
      }
      if (RULES.enemies[type].rush && hp <= maxHp / 2) {
        glow(c,x,y,42,'#ff414ebb')
        oval(c,x,y,31,28,null,'#ffb557',2)
      }
      if (boss) {
        const halo = 61 + Math.sin(time*4)*4
        glow(c,x,y,halo,'#f05bff80')
        oval(c,x,y+8,43,14,null,'#f39cfdab',3)
      }
      if (chill>0) oval(c,x,y,boss ? 44 : 26,boss ? 39 : 23,'#70f5ff40',beams.frost,2)
      ship(type,x,y)
      if (enemy.barrier) {
        c.save()
        c.translate(x,y-4)
        c.scale(shipSizes[type]/83,shipSizes[type]/83)
        c.rotate(reducedMotion.matches ? 0 : time*.65)
        oval(c,0,0,48,48,'#68faff35','#5ceeff',3)
        for (let i=0;i<6;i++) {
          shape(c,'M-18 -48L0 -53L18 -48',null,'#d7ffff',4)
          c.rotate(Math.PI/3)
        }
        c.restore()
      }
      if (hp < maxHp || boss) {
        const w=boss ? 72 : 32, top=y-(boss ? shipSizes[type]*.56+10 : (shipSizes[type] || 49)*.5+11)
        c.fillStyle=ink
        c.fillRect(x-w/2-2,top-2,w+4,8)
        c.fillStyle=chill>0 ? beams.frost : boss ? '#fe6ed3' : '#c4ff62'
        c.fillRect(x-w/2,top,w*hp/maxHp,4)
      }
    }
    for(let i=effects.length-1;i>=0;i--) {
      const e = effects[i]
      e.age+=dt
      if (e.age >= e.duration) effects.splice(i,1)
      else if (e.kind !== 'combo') effect(e)
    }
    for (const e of effects) if (e.kind === 'combo') effect(e)
  }
  return { draw, animate, resize, setMap, busy: () => effects.length > 0,
    reset() { effects.length=0; aim.length=0 } }
}
