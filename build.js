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
  byId('radiusValue').textContent = radius + ' px'
  byId('fire').lastChild.textContent = 'Fire Cannon'
  byId('currentValue').textContent = team.radius
  byId('editValue').textContent = radius
  byId('webSteps').hidden = radius === team.radius
  byId('webChange').textContent = radius === team.radius
    ? 'Big bang already has this radius. Move the slider above to try another value.'
    : 'Publish your Cannon setting in one line. The regular campaign stays the same.'
  byId('useCannon').textContent = 'My Cannon · ' + radius + ' px'
  if (project.value !== 'idea') project.value = 'cannon'
  updatePrompt()
  shot = firstShot(radius)
  byId('fire').disabled = !shot
  if (!shot) {
    byId('score').textContent = 'Try this in the full game'
    byId('play').href = 'index.html?campaign=classic'
    return
  }
  byId('play').href = 'index.html?campaign=classic' + shot.link
  byId('score').textContent = shot.hit.length + ' / ' + shot.total + ' in range'
  draw()
}

function readLink() {
  const value = Number(/^#splash=(\d{2,3})$/.exec(location.hash)?.[1])
  const linked = value >= 40 && value <= 250
  slider.value = linked ? value : standard
  tune()
  if (!linked) {
    project.value = 'trail'
    updatePrompt()
  }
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
const project = byId('project')
const idea = byId('idea')
const copyPrompt = byId('copyPrompt')
const firstPrompt = byId('firstPrompt')
const actionStatus = byId('actionStatus')
let copyTimer

function updatePrompt() {
  const radius = slider.valueAsNumber
  const cannon = project.value === 'cannon'
  const custom = project.value === 'idea'
  const unchanged = cannon && radius === team.radius
  idea.hidden = !custom
  let task
  if (cannon) {
    task = 'In presets.js, change only the Big bang radius from ' + team.radius + ' to ' + radius + '. If that value has changed, stop and ask me. Leave the normal campaign alone. Show me how to try Big bang under Make it yours in Classic.'
  } else if (custom) {
    task = 'Here’s my idea for the game. ' + idea.value.trim()
  } else {
    task = 'Give the first wave of Scouts short, glowing comet trails in the color of their engines. Keep the path easy to see, respect reduced motion and leave combat rules alone. Show me the difference in wave 1.'
  }
  byId('assignment').textContent = unchanged
    ? 'Big bang already has this radius. Move the slider above to try another value.'
    : cannon ? 'Change Big bang from ' + team.radius + ' to ' + radius + ' px. The regular campaign stays the same.'
    : custom ? 'Describe what you want to see or do. You can refine it as you play.'
    : 'See the effect on the first wave. No changes to the game balance.'
  clearTimeout(copyTimer)
  actionStatus.textContent = ''
  copyPrompt.textContent = 'Copy prompt'
  copyPrompt.disabled = unchanged || (custom && !idea.value.trim())
  firstPrompt.closest('details').hidden = copyPrompt.disabled
  firstPrompt.value = copyPrompt.disabled ? '' : starterPrompt(task)
}

project.onchange = updatePrompt
idea.oninput = updatePrompt
copyPrompt.onclick = async () => {
  const value = firstPrompt.value
  const ok = await Invite.copy(firstPrompt,actionStatus,'Paste into your coding chat to start.')
  if (!ok || value !== firstPrompt.value) return
  copyPrompt.textContent = '✓ Copied'
  copyTimer = setTimeout(() => copyPrompt.textContent = 'Copy prompt',2600)
}
window.addEventListener('resize',() => paintSky(byId('sky')))
window.addEventListener('hashchange',() => { if (location.hash.startsWith('#splash=')) readLink() })
paintSky(byId('sky'))
readLink()
