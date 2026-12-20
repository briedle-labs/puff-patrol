const shipNames = {
  red:'Scout', blue:'Fighter', yellow:'Speeder', green:'Gunship', carrier:'Carrier', drone:'Drone',
  bulwark:'Bulwark', mender:'Mender', blink:'Blink', reaver:'Reaver',
  boss:'Mothership', regent:'Regent', titan:'Rift Titan'
}
const fleetTips = {
  red:'Fragile in a crowd. Try Cannon at a bend.',
  blue:'Tougher than a Scout. Place towers where they can fire twice.',
  yellow:'Fast and fragile. Use Cryo to slow the pack.',
  green:'Heavy hull. Keep a Pulse tower firing as it turns.',
  carrier:'Releases drones when destroyed. Guard the next bend.',
  drone:'A tiny escape ship. Hit several with one blast.',
  bulwark:'Blocks ' + RULES.enemies.bulwark.armor + ' damage per hit. Railgun and Siege pierce armor.',
  mender:'Repairs nearby ships. Aim your strike at the green cross.',
  blink:'Jumps ahead once. Save a tower for the exit.',
  reaver:'Rushes at half health. Slow it or finish it with a heavy hit.',
  boss:'Raises a barrier at half health. Tap Break barrier for a free hit.',
  regent:'Calls in Blinks when shielded. Cover the exit.',
  titan:'Launches Reavers. Strike each of its two barriers.'
}

function bossRoute() {
  const row = document.createElement('div')
  row.className = 'bossRoute'
  const rewards = { boss:'Evolve', regent:'Level 5', titan:'Victory' }
  for (let n=1; n<=RULES.waves.length; n++) {
    const group = Game.wavePlan(n,state.sector).find(g => RULES.enemies[g.type].barrier)
    if (!group) continue
    const done = Game.unlocked(state,n)
    const stop = document.createElement('div')
    stop.classList.toggle('cleared',done)
    const label = document.createElement('b')
    label.textContent = (done ? '✓ ' : '') + 'Wave ' + n
    stop.append(icon(group.type),label,rewards[group.type])
    stop.title = shipNames[group.type]
    row.append(stop)
  }
  return row
}

function shipCounts(s) {
  const counts = new Map()
  function add(ship) {
    counts.set(ship.type, (counts.get(ship.type) || 0) + (ship.count ?? 1))
  }
  if (s.phase === 'ready') Game.fleet(s,s.wave+1).forEach(add)
  else {
    s.enemies.forEach(add)
    s.queue.forEach(add)
  }
  return counts
}

function inspectFleet() {
  const planning = state.phase === 'ready'
  const n = state.wave + Number(planning)
  const title = state.blitz ? 'Blitz' : 'Wave ' + n
  popup(title + (planning ? ' · Incoming' : ' · Remaining'),'',[[planning ? 'Back to defense' : 'Resume',resume]])
  modal.classList.add('scout')
  const content = byId('content')
  if (!state.blitz) content.append(bossRoute())
  for (const [type,count] of shipCounts(state)) {
    const item = document.createElement('div')
    item.className = 'scoutRow'
    const copy = document.createElement('span')
    const name = document.createElement('b')
    name.textContent = shipNames[type] + ' × ' + count
    copy.append(name,fleetTips[type])
    item.append(icon(type),copy)
    content.append(item)
  }
}

function celebrateUnlock() {
  const first = state.wave === RULES.upgrades.evolveAfter
  const reward = first ? 'Evolution unlocked' : 'Level 5 unlocked'
  const copy = first
    ? 'The Mothership is down! You earned <b>' + RULES.upgrades.evolveCost + ' bonus credits</b> for your first evolution. Tap a level 3 tower and choose <b>Evolve</b> to pick one of two paths.'
    : 'The Regent is down. Upgrade an evolved tower to <b>level 5</b> for ' + RULES.upgrades.masterCost + ' credits. Keep a heavy hitter ready for the Rift Titan.'
  popup(reward,'<p>' + copy + '</p><p>Orbital strike now deals <b>' + Game.strikePower(state) + ' damage</b>.</p>',[['Plan wave ' + (state.wave+1),resume]])
  modal.classList.add('unlock')
  byId('content').prepend(bossRoute())
  chime([392,523,659,784,1047])
}

function pathTip(path, stats) {
  switch (path) {
    case 'volley': return 'Hits ' + stats.targets + ' ships at a time. Good against fast packs.'
    case 'rail': return 'Long range. Punches through armor.'
    case 'quake': return 'Wide blast. Hits crowds around bends.'
    case 'siege': return 'Small blast. Pierces armor and hits bosses hard.'
    case 'glacier': return 'Slows nearby ships by ' + Math.round(stats.slow*100) + '%.'
    case 'prism': return 'Chilled targets take ' + Math.round(stats.brittle*100) + '% more damage.'
    case 'arc': return 'Arcs through up to ' + stats.chain + ' ships per shot.'
    case 'surge': return 'Heavy lightning hits up to ' + stats.chain + ' ships in quick bursts.'
  }
}

function evolutionMenu() {
  const pad = selected
  const tower = state.towers[pad]
  const cost = RULES.upgrades.evolveCost
  const shortage = cost - state.gold
  const copy = shortage > 0 ? 'Earn ' + shortage + ' more credits to choose a path.' : 'Pick one path for this tower.'
  popup('Evolve ' + RULES.towers[tower.type].name,'<p>' + copy + '</p>',[['Back',resume]])
  modal.classList.add('evolution')
  const cards = document.createElement('div')
  cards.id = 'paths'
  for (const path of Object.keys(RULES.evolutions[tower.type])) {
    prepareTurret(tower.type,path)
    const stats = Game.stats({ ...tower,level:4,path },state)
    const card = document.createElement('button')
    card.className = 'pathCard'
    card.dataset.path = path
    card.disabled = shortage > 0
    const text = document.createElement('span')
    const label = document.createElement('b')
    label.textContent = stats.name
    const numbers = document.createElement('small')
    numbers.textContent = stats.damage + ' damage · ' + stats.range + ' range · ' + stats.interval + 's per shot'
    text.append(label,pathTip(path,stats),numbers)
    card.append(icon(path),text,price(cost))
    card.onclick = () => {
      if (!changeTower(pad,() => Game.evolve(state,pad,path))) return
      resume()
      refresh()
      const [x,y] = Game.sector(state).pads[pad]
      field.animate([{kind:'build',x,y}],state)
      chime([440,659,880])
      toast(stats.name + ' online!')
    }
    cards.append(card)
  }
  byId('content').append(cards)
  cards.firstChild.focus({preventScroll:true})
}

function advice() {
  const n = state.wave + 1
  if (n === RULES.upgrades.evolveAfter+1) return 'Tap a level 3 tower to evolve it.'
  if (n === RULES.upgrades.masterAfter+1) return 'Level 5 unlocked · Reavers rush at half health.'
  const groups = Game.fleet(state,n)
  const boss = groups.find(g => RULES.enemies[g.type].barrier)
  if (boss) return shipNames[boss.type] + ' incoming · Tap the fleet for tactics.'
  if (n === 3) return 'Clear this wave to choose a free tech upgrade.'
  if (n === 14) return 'Menders repair nearby ships. Aim for the green cross.'
  if (n === 17) return 'Blinks jump ahead. Cover the exit.'
  if (n >= 4 && n%5 === 0) return 'Tap the ship icons to scout the next wave.'
}
