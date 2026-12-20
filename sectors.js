const sectorKeys = Object.keys(RULES.sectors)

function objectives(s) {
  const goal = Game.sector(s).goal
  const progress = { swarms:s.swarms, shot:s.bestShot, strikes:s.strikes }[goal.type]
  const target = {
    swarms: 'Earn ' + goal.count + ' Swarm bonuses',
    shot: 'Destroy ' + goal.count + ' ships in one shot',
    strikes: 'Land ' + goal.count + ' orbital strikes'
  }
  return [
    { label: 'Clear all ' + RULES.waves.length + ' waves', done:s.phase === 'won' },
    { label: 'Keep every shield intact', done:s.totalDamage === 0 },
    { label: target[goal.type], done:progress >= goal.count, progress:progress + '/' + goal.count }
  ]
}

function starRating(count) {
  const rating = document.createElement('span')
  rating.className = 'stars'
  rating.setAttribute('aria-label', count + ' of 3 stars')
  for (let i=0; i<3; i++) {
    const star = document.createElement('span')
    star.textContent = '★'
    if (i<count) star.className = 'earned'
    rating.append(star)
  }
  return rating
}

function showGoals(s, scored) {
  const goals = objectives(s)
  const section = document.createElement('section')
  section.className = 'goals'
  if (scored) {
    const count = goals.filter(g => g.done).length
    byId('content').querySelector('.badge').replaceChildren(starRating(count))
  }
  for (const goal of goals) {
    const row = document.createElement('div')
    row.classList.toggle('earned',goal.done)
    row.textContent = (goal.done ? '★  ' : '☆  ') + goal.label
    if (!goal.done && goal.progress) row.textContent += ' · ' + goal.progress
    section.append(row)
  }
  byId('content').append(section)
}

function chooseSector() {
  popup('Choose a map', '', [['Back to game', resume]])
  modal.classList.add('atlas')
  for (const key of sectorKeys) {
    const map = RULES.sectors[key]
    const card = document.createElement('button')
    card.dataset.sector = key
    card.className = 'sectorCard'
    const current = key === state.sector
    card.setAttribute('aria-pressed',current)
    const info = document.createElement('span')
    info.innerHTML = '<em></em><b></b><span></span>'
    info.querySelector('em').textContent = map.rank + (current ? ' · Current' : '')
    info.querySelector('b').textContent = map.name
    info.querySelector('span').textContent = map.brief
    const best = progress.record(key)
    if (best.stars) info.append(starRating(best.stars))
    if (best.cleared > RULES.waves.length) info.querySelector('em').textContent += ' · ∞ ' + best.cleared
    const thumb = landscape(key,.5)
    thumb.setAttribute('aria-hidden','true')
    card.append(thumb,info)
    card.onclick = () => {
      if (current) return resume()
      if (state.wave || state.towers.some(Boolean)) {
        popup('Start ' + map.name + '?', '<p>Switching sectors ends this run and resets your towers, tech and credits.</p>',
          [['Start new run', () => newSector(key)], ['Keep playing', resume]])
      } else newSector(key)
    }
    byId('content').append(card)
  }
  modal.scrollTop = 0
}

function showSector() {
  const map = Game.sector(state)
  setBlitzMode(!!state.blitz)
  field.setMap(state.sector)
  byId('mapName').textContent = map.name
  byId('mapLabel').textContent = state.blitz ? 'Blitz' : 'Maps'
  byId('map').title = state.blitz ? 'Blitz rules' : 'Choose a map (M)'
  byId('map').setAttribute('aria-label', (state.blitz ? 'Blitz rules' : 'Maps') + ' · ' + map.name)
  for (const button of byId('quickMaps').children) {
    button.setAttribute('aria-current',button.dataset.map === state.sector)
  }
  byId('board').setAttribute('aria-label', map.name + ' battlefield')
  paintSky(byId('sky'), state.sector)
  byId('pads').replaceChildren()
  map.pads.forEach(([x, y], i) => {
    const button = document.createElement('button')
    button.id = 'pad' + i
    button.style.left = x / 900 * 100 + '%'
    button.style.top = y / 576 * 100 + '%'
    button.onclick = () => selectPad(i)
    button.onpointerenter = e => { if (e.pointerType === 'mouse') hoverPad(i) }
    button.onpointerleave = () => hoverPad(null)
    button.onfocus = () => { if (button.matches(':focus-visible')) hoverPad(i) }
    button.onblur = () => hoverPad(null)
    byId('pads').append(button)
  })
}

function newSector(key) {
  progress.clear()
  saved = false
  loadDefense(Game.newGame(key))
}

function loadDefense(defense) {
  resume()
  state = defense
  changes.length = 0
  selected = choice = hover = null
  elapsed = 0
  field.reset()
  showSector()
  toast('')
  refresh()
}
