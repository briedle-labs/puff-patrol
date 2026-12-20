let drag = null
let aiming = false

function hoverPad(index) {
  hover = index
  requestDraw()
}

function stopDrag() {
  if (!drag) return
  drag.ghost?.remove()
  drag = null
  hoverPad(null)
}

function moveDrag(e) {
  const rect = byId('board').getBoundingClientRect()
  const scale = rect.width / 900
  const x = (e.clientX - rect.left) / scale
  const y = (e.clientY - rect.top) / scale
  if (drag.type === 'strike') {
    drag.aim = {x, y}
  } else {
    const pad = Game.sector(state).pads.findIndex(([px, py], i) => !state.towers[i] &&
      Math.hypot(px - x, py - y) <= Math.max(23 / scale, 47))
    drag.pad = pad < 0 ? null : pad
    drag.ghost.hidden = drag.pad !== null
    drag.ghost.style.width = Math.max(50, towerSize*towerScale[state.sector]*scale) + 'px'
    drag.ghost.style.left = e.clientX + 'px'
    drag.ghost.style.top = e.clientY + 'px'
  }
  requestDraw()
}

function dragFrom(button, type, tap) {
  let press, moved
  button.onclick = e => {
    if (!e.detail || !moved) tap()
  }
  button.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || button.disabled) return
    moved = false
    if (type !== 'strike' && RULES.towers[type].cost > state.gold) return
    press = e
    button.setPointerCapture(e.pointerId)
  }
  button.onpointermove = e => {
    if (press?.pointerId !== e.pointerId) return
    if (!moved) {
      if (Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) < 7) return
      moved = true
      toast('')
      drag = { type, pad: null }
      if (type !== 'strike') {
        drag.ghost = icon(type)
        drag.ghost.id = 'ghost'
        document.body.append(drag.ghost)
      }
    }
    if (drag) moveDrag(e)
  }
  button.onpointerup = e => {
    if (press?.pointerId !== e.pointerId) return
    press = null
    if (!drag || modal.open) return
    moveDrag(e)
    const { pad, aim } = drag
    stopDrag()
    if (pad !== null) build(pad, type)
    if (aim) fireStrike(aim)
  }
  button.onlostpointercapture = button.onpointercancel = () => {
    press = null
    stopDrag()
  }
}

function fireStrike(aim) {
  const events = Game.strike(state, aim)
  if (!events.length) return toast(aim ? 'No ships hit · Charge saved' : 'Waiting for a target')
  reactionTime = 0
  barrierCue(events)
  field.animate(events, state)
  note(900, .48, .06)
  note(185, .62, .2)
  const hits = events.filter(e => e.kind === 'pop').length
  const bonus = events[0].bonus
  if (hits > 1) toast('Direct hit! ' + hits + ' ships down' + (bonus ? ' · +' + bonus + ' pts' : ''))
  updateHud()
}

function enableStrike() {
  const strike = byId('strike')
  byId('bossMeter').onclick = () => fireStrike()
  strike.onpointerenter = e => { aiming = e.pointerType === 'mouse' }
  strike.onpointerleave = () => aiming = false
  dragFrom(strike, 'strike', () => fireStrike())
}

function updateBattleLabels() {
  const target = byId('targetCount')
  const meter = byId('bossMeter')
  const boss = state.enemies.find(e => RULES.enemies[e.type].barrier)
  target.toggleAttribute('hidden', !drag?.aim)
  if (drag?.aim) {
    const n = Game.strikeTargets(state, drag.aim).length
    const label = n ? 'Release to hit ' + n + (n === 1 ? ' ship' : ' ships') : 'Aim at a group'
    if (target.textContent !== label) target.textContent = label
  }
  const show = !!boss && !drag?.aim
  meter.toggleAttribute('hidden', !show)
  const protectedBoss = !!boss?.barrier
  if (!protectedBoss) reactionTime = 0
  const actionable = protectedBoss && state.charge >= state.weapon.charge
  meter.toggleAttribute('disabled', !actionable)
  if (meter.classList.contains('barrier') !== protectedBoss) {
    meter.classList.toggle('barrier', protectedBoss)
    byId('weaponName').textContent = protectedBoss ? 'Break barrier' : 'Orbital strike'
    byId('strike').classList.toggle('breaker', protectedBoss)
  }
  if (show) {
    const name = actionable ? 'Tap to break' : protectedBoss ? 'Barrier' : shipNames[boss.type]
    if (byId('bossName').textContent !== name) byId('bossName').textContent = name
    if (meter.dataset.ship !== boss.type) {
      meter.dataset.ship = boss.type
      meter.querySelector('i').replaceChildren(icon(boss.type))
    }
    const hp = boss.barrier || boss.hp
    const maximum = boss.barrier ? RULES.enemies[boss.type].barrier : boss.maxHp
    if (byId('bossHealth').textContent !== String(hp) || meter.dataset.maximum !== String(maximum)) {
      meter.dataset.maximum = maximum
      byId('bossHealth').textContent = hp
      meter.style.setProperty('--health', hp / maximum * 100 + '%')
    }
  }
  const drive = byId('drive')
  const seconds = Math.ceil(state.boost)
  const text = seconds ? 'Overdrive · ' + seconds + 's' : ''
  if (drive.textContent !== text) drive.textContent = text
}
