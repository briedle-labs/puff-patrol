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

window.addEventListener('scroll', () => {
  if (drag) drag.rect = null
}, {passive:true})

function moveDrag(e) {
  const rect = drag.rect ??= byId('board').getBoundingClientRect()
  const scale = rect.width / 900
  const x = (e.clientX - rect.left) / scale
  const y = (e.clientY - rect.top) / scale
  if (drag.type === 'strike') {
    drag.aim = {x, y}
  } else {
    const pad = Game.sector(state).pads.findIndex(([px, py], i) => !state.towers[i] &&
      Math.hypot(px - x, py - y) <= Math.max(23 / scale, 47))
    drag.pad = pad < 0 ? null : pad
    const hide = drag.pad !== null
    if (drag.ghost.hidden !== hide) drag.ghost.hidden = hide
    drag.ghost.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0)'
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
      const rect = byId('board').getBoundingClientRect()
      drag = { type, pad: null, rect }
      if (type !== 'strike') {
        drag.ghost = icon(type)
        drag.ghost.id = 'ghost'
        drag.ghost.style.width = Math.max(50, towerSize * towerScale[state.sector] * rect.width / 900) + 'px'
        document.body.append(drag.ghost)
      }
    }
    if (drag) moveDrag(e)
  }
  button.onpointerup = e => {
    if (press?.pointerId !== e.pointerId) return
    press = null
    if (!drag || modal.open) return
    drag.rect = null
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

function updateBattleLabels(refreshNumbers = true) {
  const charged = state.phase === 'running' && state.charge >= state.weapon.charge
  const target = byId('targetCount')
  const meter = byId('bossMeter')
  const boss = state.enemies.find(e => RULES.enemies[e.type].barrier)
  const hasAim = !!drag?.aim
  const protectedBoss = !!boss?.barrier
  const showBoss = !!boss && !hasAim
  const actionable = protectedBoss && charged
  const bannerUnchanged = target.hidden && meter.hidden === !showBoss &&
    meter.classList.contains('barrier') === protectedBoss && meter.disabled === !actionable
  if (bannerUnchanged && !refreshNumbers && !hasAim) return
  const count = charged ? Game.strikeCount(state, drag?.aim) : 0
  if (charged) textWhenChanged(byId('charge'), count ? '×' + count : 'Ready')
  target.toggleAttribute('hidden', !hasAim)
  if (hasAim) {
    const label = count ? 'Release to hit ' + count + (count === 1 ? ' ship' : ' ships') : 'Aim at a group'
    textWhenChanged(target,label)
  }
  meter.toggleAttribute('hidden', !showBoss)
  if (!protectedBoss) reactionTime = 0
  meter.toggleAttribute('disabled', !actionable)
  if (meter.classList.contains('barrier') !== protectedBoss) {
    meter.classList.toggle('barrier', protectedBoss)
    byId('weaponName').textContent = protectedBoss ? 'Break barrier' : 'Orbital strike'
    byId('strike').classList.toggle('breaker', protectedBoss)
  }
  if (showBoss) {
    const name = actionable ? 'Tap to break' : protectedBoss ? 'Barrier' : shipNames[boss.type]
    if (byId('bossName').textContent !== name) byId('bossName').textContent = name
    if (meter.dataset.ship !== boss.type) {
      meter.dataset.ship = boss.type
      meter.querySelector('i').replaceChildren(icon(boss.type))
    }
    const hp = boss.barrier || boss.hp
    const maximum = boss.barrier ? RULES.enemies[boss.type].barrier : boss.maxHp
    const health = byId('bossHealth')
    if (health.textContent !== String(hp) || meter.dataset.maximum !== String(maximum)) {
      if (meter.dataset.maximum !== String(maximum)) meter.dataset.maximum = maximum
      textWhenChanged(health,hp)
      setMeter(meter,hp / maximum)
    }
  }
  const drive = byId('drive')
  const seconds = Math.ceil(state.boost)
  const text = seconds ? 'Overdrive · ' + seconds + 's' : ''
  if (drive.textContent !== text) drive.textContent = text
}
