const byId = id => document.getElementById(id)
const range = byId('range')
const pen = range.getContext('2d')
const terrain = landscape()
const team = presets['Big bang']
const standard = RULES.towers.cannon.splash
const slider = byId('radius')
const pad = 4
const [gunX,gunY] = RULES.sectors.vega.pads[pad]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let shot
let animation

function firstShot(radius) {
  const setup = { ...team, sector:'vega', radius }
  Remix.apply(setup)
  const game = Game.newGame()
  Game.build(game,pad,'cannon')
  Game.start(game,true)
  for (let i=0; i<900; i++) {
    const events = Game.tick(game,1/60)
    const blast = events.find(event => event.kind === 'shot')
    if (blast) return {
      blast, hit:events.filter(e => e.kind === 'pop'), escaped:game.enemies,
      total:game.waveTotal, link:Remix.hash(setup)
    }
  }
  return null
}

function draw(t = -1) {
  const c = pen
  const { blast,hit,escaped } = shot
  const { x,y,radius } = blast
  const elapsed = t - .2
  c.setTransform(2,0,0,2,0,-296)
  c.drawImage(terrain,0,0,900,576)
  const warm = t < 0 || elapsed < 0
  if (warm) {
    oval(c,x,y,radius,radius,'#ff90332e','#ffbd6a',2)
    c.setLineDash([6,5])
    shape(c,'M'+gunX+' '+gunY+'L'+x+' '+y,null,'#ffe89f',2)
    c.setLineDash([])
  } else if (elapsed < .52) {
    const size = radius * Math.min(1,elapsed*3.5)
    c.globalAlpha = 1 - elapsed/.52
    glow(c,x,y,radius,'#ffb628')
    oval(c,x,y,size,size,'#ff822646','#fff4c9',5)
    c.globalAlpha = 1
  }
  for (const alien of escaped) drawShip(alien,false)
  for (const alien of hit) {
    const delay = Math.hypot(alien.x-x,alien.y-y)/radius*.28
    const age = elapsed-delay
    if (age < 0) drawShip(alien,true)
    else if (age < .42) {
      c.globalAlpha = 1-age/.42
      for (let i=0;i<7;i++) {
        const angle=i*2*Math.PI/7
        const r=8+age*66
        oval(c,alien.x+Math.sin(angle)*r,alien.y+Math.cos(angle)*r,3,3,i%2 ? '#fff6b0' : '#ffad5b')
      }
      c.globalAlpha = 1
    }
  }
  if (t >= 0 && elapsed < 0) {
    const f = t/.2
    const a = gunX+(x-gunX)*f, b = gunY+(y-gunY)*f-31*Math.sin(f*Math.PI)
    glow(c,a,b,36,'#ff9e27')
    oval(c,a,b,8,8,'#ffffde','#ffc04a',2)
  }
  c.save()
  c.translate(gunX,gunY-7)
  glow(c,0,0,80,'#ffa32580')
  c.drawImage(guns.cannon.base,-65,-65,130,130)
  c.rotate(Math.atan2(y-gunY,x-gunX)+.65)
  c.drawImage(guns.cannon.head,-65-(t>=0 && t<.16 ? 10*(1-t/.16) : 0),-65,130,130)
  c.restore()

  function drawShip(ship,targeted) {
    const size = 44
    if (targeted) glow(c,ship.x,ship.y,32,'#fff284bf')
    c.drawImage(Art[ship.type],ship.x-size/2,ship.y-size/2,size,size)
  }
}

function fire() {
  cancelAnimationFrame(animation)
  const start = performance.now()
  byId('score').textContent = 'Firing…'
  function frame(now) {
    const t = reduced.matches ? 1 : Math.max(0,(now-start)/1000)
    draw(t)
    if (t < .96) animation = requestAnimationFrame(frame)
    else {
      const n = shot.hit.length
      byId('score').textContent = n === shot.total ? n + ' / ' + n + ' · Perfect!' : n + ' down · ' + (shot.total-n) + ' left'
      byId('fire').lastChild.textContent = 'Fire again'
    }
  }
  animation = requestAnimationFrame(frame)
}

function tune() {
  cancelAnimationFrame(animation)
  const radius = slider.valueAsNumber
  byId('labLink').hidden = true
  byId('labLink').value = Invite.lab(radius)
  byId('feedback').textContent = ''
  byId('actionStatus').textContent = ''
  byId('radiusValue').textContent = radius + ' px'
  byId('fire').lastChild.textContent = 'Fire Cannon'
  byId('editValue').textContent = radius
  const change = radius !== team.radius
  byId('assignment').textContent = change
    ? 'First edit · Change the Big bang preset from ' + team.radius + ' to ' + radius + ' px.'
    : 'This is already the Big bang setting. Try a different radius above to make your first edit.'
  const task = change
    ? 'In presets.js, change only the Big bang radius from ' + team.radius + ' to ' + radius + '. Stop if it has changed since I tried it.'
    : 'Help me choose a new blast radius for Big bang in presets.js, then change just that number.'
  byId('firstPrompt').value = 'I’m new to coding. Help me edit Saucer Siege. If this is an empty folder, clone https://github.com/briedle-labs/saucer-siege.git here. If it’s already this repo, keep my work and start from the latest main when clean. Otherwise stop and ask. ' + task +
    ' Leave the regular campaign alone. Run node --test if available. Open index.html locally and show me how to test Make it yours → Big bang. Explain the change in plain English. Don’t commit or push yet.'
  shot = firstShot(radius)
  byId('fire').disabled = !shot
  if (!shot) {
    byId('score').textContent = 'Try this in the full game'
    byId('play').href = 'index.html'
    return
  }
  byId('play').href = 'index.html' + shot.link
  byId('score').textContent = shot.hit.length + ' / ' + shot.total + ' in range'
  draw()
}

function readLink() {
  const value = Number(/^#splash=(\d{2,3})$/.exec(location.hash)?.[1])
  slider.value = value >= 40 && value <= 250 ? value : standard
  tune()
}

function showMode(agent) {
  byId('usingWeb').hidden = agent
  byId('usingAgent').hidden = !agent
  byId('agent').setAttribute('aria-pressed',agent)
  byId('web').setAttribute('aria-pressed',!agent)
}

byId('logo').append(Art.blue)
document.querySelector('link[rel=icon]').href = Art.red.toDataURL()
byId('fire').onclick = fire
byId('standard').textContent = 'Standard · ' + standard
byId('preset').textContent = 'Big bang · ' + team.radius
byId('standard').onclick = () => { slider.value = standard; tune() }
byId('preset').onclick = () => { slider.value = team.radius; tune() }
slider.oninput = tune
byId('agent').onclick = () => showMode(true)
byId('web').onclick = () => showMode(false)
byId('copyLab').onclick = () => Invite.copy(byId('labLink'),byId('feedback'),'Link copied!')
for (const button of document.querySelectorAll('[data-copy]')) {
  button.onclick = () => {
    const field = byId(button.dataset.copy)
    Invite.copy(field,byId('actionStatus'),'Prompt copied. Paste it into your coding chat.').then(ok => {
      if (!ok || button.hasAttribute('data-done')) return
      const original = button.textContent
      button.textContent = '✓ Copied'
      button.setAttribute('data-done','')
      setTimeout(() => {
        button.textContent = original
        button.removeAttribute('data-done')
      },2600)
    })
  }
}
window.addEventListener('resize',() => paintSky(byId('sky')))
window.addEventListener('hashchange',() => { if (location.hash.startsWith('#splash=')) readLink() })
paintSky(byId('sky'))
readLink()
