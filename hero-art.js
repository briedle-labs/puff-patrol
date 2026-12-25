// The soldier with his labels, shots and Blink warp, as the hero drill, Field command and the Lab draw them.
// `look` returns the page's current { sway, zoom, unitsPerPixel }.
function heroArt(c, look) {
  const gold = '#ffd35c'
  const pink = '#f48cff'
  const smallestText = 12
  const pose = { stride: 0, facing: -1, aim: 0, hold: 0, flash: 0 }

  function rest(facing = -1) {
    Object.assign(pose, { stride: 0, facing, aim: 0, hold: 0, flash: 0 })
  }

  function textSize(size) {
    return Math.max(size, smallestText * look().unitsPerPixel)
  }

  function label(text, x, y, color, size) {
    c.font = '800 ' + textSize(size) + 'px Oxanium, sans-serif'
    c.textAlign = 'center'
    c.lineWidth = 4 * look().zoom
    c.strokeStyle = ink
    c.strokeText(text, x, y)
    c.fillStyle = color
    c.fillText(text, x, y)
  }

  function animate(hero, dt) {
    pose.hold = Math.max(0, pose.hold - dt)
    pose.flash = Math.max(0, pose.flash - dt)
    if (hero.target) {
      pose.stride += dt * 13
      if (!pose.hold && Math.abs(hero.target[0] - hero.x) > 2) pose.facing = Math.sign(hero.target[0] - hero.x)
    } else pose.stride = 0
    if (!pose.hold) pose.aim *= Math.max(0, 1 - dt * 6)
  }

  // Turns the soldier to a target and returns the shot as a spark.
  function shoot(hero, { x, y }, reach = 30) {
    const { zoom } = look()
    pose.facing = x < hero.x ? -1 : 1
    pose.aim = Math.max(-1.1, Math.min(1.1, Math.atan2(y - (hero.y - 33 * zoom), Math.abs(x - hero.x))))
    pose.hold = .5
    pose.flash = .08
    return {
      kind: 'bolt', x, y, age: 0, duration: .16,
      from: { x: hero.x + pose.facing * (3 + Math.cos(pose.aim) * reach) * zoom, y: hero.y + (Math.sin(pose.aim) * reach - 33) * zoom }
    }
  }

  function drawShot({ from, x, y }, t) {
    const { zoom } = look()
    const path = 'M' + from.x + ' ' + from.y + 'L' + x + ' ' + y
    shape(c, path, null, '#ffd35c99', (6 * (1 - t) + 1) * zoom)
    shape(c, path, null, '#fff', 1.6 * zoom)
    softGlow(c, x, y, 14, '#ffe58ccc')
  }

  function drawWarp() {
    const { sway, zoom } = look()
    const [x1, y1] = Drill.warp.from, [x2, y2] = Drill.warp.to
    const mid = (y1 + y2) / 2
    c.save()
    c.globalAlpha = .72 + .18 * Math.sin(sway * 3)
    const arc = new Path2D()
    arc.moveTo(x1, y1)
    arc.quadraticCurveTo(x1 + 74, mid, x2, y2 + 10)
    c.setLineDash([8, 7])
    c.lineDashOffset = -sway * 26
    shape(c, arc, null, pink, 3 * zoom)
    c.setLineDash([])
    shape(c, 'M' + (x2 - 9) + ' ' + (y2 + 20) + 'L' + x2 + ' ' + (y2 + 8) + 'L' + (x2 + 10) + ' ' + (y2 + 18), null, pink, 3 * zoom)
    oval(c, x1, y1, 11, 6, '#f48cff30', pink, 2)
    oval(c, x2, y2, 15, 8, '#f48cff30', pink, 2)
    label('BLINK WARP', x1 + 44 + 3 * textSize(14), mid + 6, '#ffc9ff', 14)
    c.restore()
  }

  function drawLeg(hip, stride) {
    const path = 'M' + hip + ' -22L' + (hip + stride) + ' -3'
    shape(c, path, null, ink, 7.5)
    shape(c, path, null, '#4b6490', 4)
    oval(c, hip + stride + 2, -2.5, 5, 3, '#1a2440', ink, 2)
  }

  // The drill's soldier, a Private or a Sergeant. Field command draws its own seven ranks.
  function drawSoldier(hero) {
    const { sway, zoom } = look()
    const walking = !!hero.target
    const swing = walking ? Math.sin(pose.stride) : 0
    const bob = walking ? Math.abs(Math.cos(pose.stride)) * 2.4 : Math.sin(sway * 2.2) * .7
    const sergeant = hero.rank > 0
    const trim = sergeant ? gold : '#b6ff5c'
    c.save()
    c.translate(hero.x, hero.y)
    c.scale(zoom, zoom)
    softGlow(c, 0, -28, 38, '#ffd35c38')
    oval(c, 0, 0, 20, 7, '#060a1ca8', gold, 2)
    c.scale(pose.facing, 1)
    drawLeg(-4, -swing * 6)
    drawLeg(5, swing * 6)
    c.translate(0, -bob)
    shape(c, 'M-18 -39H-7V-21H-18Z', gradient(c, -39, -21, '#41598a', '#1b2747'), ink, 2.5)
    shape(c, 'M-14 -39L-17 -52', null, ink, 2.5)
    oval(c, -17, -53, 2.6, 2.6, Math.sin(sway * 5) >= 0 ? '#ff6b8b' : '#5a2440')
    shape(c, 'M-11 -41Q0 -45 11 -41L13 -22Q0 -16 -13 -22Z', gradient(c, -45, -16, '#f2faff', '#91aacf', '#334973'), ink, 2.6)
    shape(c, 'M-8 -32H9', null, trim, 3)
    shape(c, 'M-12 -22Q0 -17 12 -22', null, ink, 3)
    if (sergeant) for (const y of [-38, -34]) shape(c, 'M-11 ' + y + 'l4 3l4 -3', null, gold, 2.2)
    oval(c, 1, -51, 10.5, 10, gradient(c, -61, -41, '#e9f4ff', '#7790bd', '#26365e'), ink, 2.6)
    shape(c, 'M1 -54H11Q13 -50 10 -47H1Z', gradient(c, -54, -47, '#effeff', '#4cefff'), ink, 1.8)
    if (sergeant) shape(c, 'M-7 -61L1 -65L9 -61', null, gold, 3)
    c.save()
    c.translate(3, -33)
    c.rotate(pose.aim)
    const rifle = new Path2D()
    rifle.roundRect(-5, -3.5, 30, 7, 2.5)
    shape(c, rifle, gradient(c, -4, 4, '#e8f4ff', '#5d7299', '#1d2a4a'), ink, 2.2)
    shape(c, 'M1 0H19', null, trim, 2)
    shape(c, 'M5 3L3 9', null, ink, 3.5)
    if (pose.flash > 0) {
      softGlow(c, 30, 0, 14, '#fff3a8')
      shape(c, 'M26 0L37 -5L34 0L37 5Z', '#fff8c8')
    }
    c.restore()
    c.restore()
  }

  return { pose, rest, textSize, label, animate, shoot, drawShot, drawWarp, drawLeg, drawSoldier }
}
