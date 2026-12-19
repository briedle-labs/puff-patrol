function battlefield(canvas) {
  const c = canvas.getContext('2d')
  c.imageSmoothingEnabled = false
  const map = landscape()
  const effects = []
  const facing = RULES.pads.map(() => 1)
  const colors = { dart: '#ffe680', cannon: '#ff9552', frost: '#75f5ff', storm: '#e191ff' }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const shadow = '#192039'
  let time = 0

  function rect(x, y, width, height, color) {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), width, height)
  }
  function oval(x, y, w, h, color) {
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  function sprite(name, x, y, size) {
    c.drawImage(Art[name], Math.round(x), Math.round(y), Art[name].width * size, Art[name].height * size)
  }

  function platform(x, y, active) {
    const edge = active ? '#684120' : '#467846'
    oval(x, y + 9, 34, 27, '#34522355')
    oval(x, y + 4, 32, 27, edge)
    oval(x, y + 3, 29, 25, active ? '#e99530' : '#919865')
    oval(x, y, 31, 27, edge)
    oval(x, y, 28, 24, active ? '#fff9a2' : '#f7eaa8')
    oval(x, y + 1, 23, 19, active ? '#ffd047' : '#c9cc80')
    oval(x, y + 3, 23, 17, active ? '#ffdc54' : '#dadd87')
  }

  function drawPad(tower, pad, active, preview) {
    const [x, y] = RULES.pads[pad]
    platform(x, y, active)
    if (!tower && !preview) {
      const plus = active ? '#87522c' : '#69884c'
      rect(x - 4, y - 11, 8, 24, plus)
      rect(x - 12, y - 3, 24, 8, plus)
      return
    }
    const { type, level } = tower || preview
    if (!tower) c.globalAlpha = 0.65
    const recoil = effects.some(e => e.pad === pad && e.age < 0.065) ? 4 : 0
    c.save()
    c.translate(x, y)
    if (tower) c.scale(facing[pad], 1)
    sprite(type, -33, -54 + recoil, 3)
    c.restore()
    if (level > 1) {
      for (let i = 0; i < level; i++) {
        const dot = x + 12 * (i - (level - 1) / 2)
        rect(dot - 6, y + 10, 12, 12, shadow)
        rect(dot - 3, y + 13, 6, 6, '#ffe251')
      }
    }
    c.globalAlpha = 1
  }

  function balloon(type, x, y, hp, maxHp, chilled) {
    const boss = type === 'boss'
    const scale = boss ? 6 : type === 'green' ? 4 : 3
    const w = scale * 13
    const top = y - scale * 11 + (reduced.matches ? 0 : Math.sin(time * 4 + x / 47 + y / 83) * 3)
    oval(x, y + scale * 7, w * 0.42, scale * 1.6, '#59392745')
    rect(x - 1, top + 15 * scale, 3, 3 * scale, '#674058')
    if (chilled) oval(x, y - 9, w * 0.65, w * 0.76, '#99faffaa')
    sprite(type, x - w / 2, top, scale)
    if (boss) {
      rect(x - 24, top - 7, 48, 16, shadow)
      rect(x - 21, top - 4, 42, 10, '#ffb428')
      for (const dx of [-17,0,17]) rect(x + dx - 4, top - 13, 8, 15, '#ffe761')
    }
    if (hp < maxHp || boss) {
      const bar = top - (boss ? 28 : 10)
      rect(x - w / 2, bar, w, 7, shadow)
      rect(x - w / 2 + 2, bar + 2, Math.ceil((w - 4) * hp / maxHp), 3, '#95ff5c')
    }
  }

  function burst(e) {
    if (e.kind === 'shot') {
      c.beginPath()
      c.moveTo(e.fromX, e.fromY)
      if (e.type === 'storm') {
        for (let i = 1; i <= 5; i++) {
          c.lineTo(e.fromX + (e.x - e.fromX) * i / 6 + (i % 2 ? 9 : -9),
            e.fromY + (e.y - 10 - e.fromY) * i / 6 + (i % 2 ? -9 : 9))
        }
      }
      c.lineTo(e.x,e.y - 10)
      c.strokeStyle = colors[e.type]
      c.lineWidth = 7
      c.stroke()
      c.strokeStyle = '#fffddf'
      c.lineWidth = 3
      c.stroke()
      if (e.type === 'cannon') oval(e.x, e.y, 14 + e.age * 390, 14 + e.age * 390, '#ffb34966')
      return
    }
    if (e.kind === 'reward') {
      const x = Math.max(24, e.x)
      const y = e.y - 37 - (reduced.matches ? 0 : e.age * 60)
      c.font = '28px Jersey, monospace'
      c.textAlign = 'center'
      c.lineWidth = 5
      c.strokeStyle = shadow
      c.strokeText(e.label, x, y)
      c.fillStyle = e.loss ? '#ff8982' : '#ffe471'
      c.fillText(e.label, x, y)
      return
    }
    const radius = 9 + e.age * 105
    for (let j = 0; j < 10; j++) {
      const angle = j * 2 * Math.PI / 10
      rect(e.x - 3 + Math.cos(angle) * radius, e.y - 16 + Math.sin(angle) * radius,
        6, 6, j % 2 ? '#fff' : e.kind === 'leak' ? '#ef3d53' : '#ffdf44')
    }
  }

  function animate(events, s) {
    for (const event of events) {
      const effect = { ...event, age: 0, duration: 0.29 }
      if (event.kind === 'shot') {
        effect.type = s.towers[event.pad].type
        const [x, y] = RULES.pads[event.pad]
        if (effect.type === 'dart' || effect.type === 'cannon') {
          facing[event.pad] = event.x < x ? -1 : 1
          effect.fromX = x + 15 * facing[event.pad]
          effect.fromY = y - 38
        } else {
          effect.fromX = event.from?.x ?? x
          effect.fromY = event.from ? event.from.y - 10 : y - 39
        }
        effect.duration = 0.13
      } else if (event.kind === 'pop' || event.kind === 'leak') {
        const loss = event.kind === 'leak'
        const stats = RULES.enemies[event.type]
        const label = loss ? '-' + stats.lives : '+' + stats.gold
        effects.push({ ...event, kind: 'reward', age: 0, duration: 0.6, label, loss })
      }
      effects.push(effect)
    }
  }

  function draw(s, focus, choice, dt) {
    time += dt
    c.drawImage(map, 0, 0, 900, 576)
    if (focus !== null) {
      const [x,y] = RULES.pads[focus]
      const tower = s.towers[focus] || (choice && {type: choice, level: 1})
      if (tower) {
        const { range } = Game.stats(tower)
        oval(x, y, range, range, '#ffffff33')
        c.strokeStyle = '#fffeeb'
        c.lineWidth = 3
        c.setLineDash([9, 6])
        c.stroke()
        c.setLineDash([])
      }
    }
    s.towers.forEach((tower, pad) => drawPad(tower, pad, focus === pad,
      focus === pad && choice ? {type: choice, level: 1} : null))
    if (s.phase === 'ready') {
      const queue = RULES.waves[s.wave]
      const types = [...new Set(queue.map(group => group.type))]
      for (let i = 2; i >= 0; i--) {
        balloon(types[i % types.length], 88 - i * 35, 136 + (i % 2 ? -6 : 2))
      }
      const x = 119 + (reduced.matches ? 0 : Math.sin(time * 4) * 4)
      for (let j = 0; j < 5; j++) {
        rect(x + j * 3, 120 + j * 3, 10, 27 - j * 6, '#a56128')
        rect(x + j * 3, 120 + j * 3, 7, 24 - j * 6, '#fffbd7')
      }
    }
    for (const e of s.enemies) balloon(e.type, e.x, e.y, e.hp, e.maxHp, e.chill > 0)
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i]
      e.age += dt
      if (e.age > e.duration) effects.splice(i, 1)
      else {
        c.globalAlpha = 1 - e.age / e.duration
        burst(e)
      }
    }
    c.globalAlpha = 1
  }
  return { draw, animate, reset() { effects.length = 0; facing.fill(1) } }
}
