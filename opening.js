const lastPlayed = { mode:'xeno-watch:last:1', map:'xeno-watch:last-map:1', origin:'xeno-watch:last-game:1' }
const opening = openingGame(location.search,location.hash)
const siegeMode = opening?.mode
if (siegeMode) document.documentElement.classList.add('campaign')
document.addEventListener('DOMContentLoaded', siegeMode ? startCampaign : offerCampaign)

function deviceStorage() {
  try { return localStorage }
  catch { return null }
}

function stored(key) {
  try { return localStorage.getItem(key) }
  catch { return null }
}

// Where a game saved before the hero campaign stands.
function earlierMap() {
  try { return JSON.parse(stored('xeno-watch:run:1')).planned.sector }
  catch { return null }
}

// The difficulty, map and game to open, or null for the tower game behind Blitz and remixes.
function openingGame(search, hash) {
  const modes = ['standard','veteran'], maps = ['vega','bloom','ember']
  const query = new URLSearchParams(search)
  const asked = query.get('campaign'), place = query.get('map')
  if (asked === 'classic') return null
  const named = modes.includes(asked)
  // A downloaded remix carries its settings in the code, so its page says which game they belong to.
  if (!named && (/^#(remix|blitz)=/.test(hash) || document.documentElement.dataset.campaign === 'classic')) return null
  const [mode, map] = [stored(lastPlayed.mode),stored(lastPlayed.map)]
  const heroic = modes.filter(id => stored('xeno-watch:siege-' + id + ':1'))
  const only = heroic.length === 1 ? heroic[0] : 'standard'
  const before = earlierMap()
  // Someone who last played before there was a hero carries on with that game.
  if (!named && !place && !hash && maps.includes(before) && !modes.includes(mode) && (mode === 'classic' || !heroic.length)) {
    return { mode:'standard', map:before, origin:'classic' }
  }
  const earlier = named ? query.get('game') === 'earlier' : !place && !hash && stored(lastPlayed.origin) === 'classic'
  return {
    mode:named ? asked : modes.includes(mode) ? mode : only,
    // Runs shared before there were other maps were all on Vega Rift.
    map:maps.includes(place) ? place : maps.includes(map) && !hash.startsWith('#run=') ? map : 'vega',
    origin:earlier ? 'classic' : 'campaign'
  }
}

// The hero campaign in this same file, whatever a downloaded copy is called. A remix opens its tower game at the bare
// address, so there the difficulty has to be named.
function campaignAddress() {
  if (!document.documentElement.dataset.campaign) return location.pathname
  return location.pathname + '?campaign=' + (stored(lastPlayed.mode) === 'veteran' ? 'veteran' : 'standard')
}

function rememberGame({ mode, map, origin }) {
  try {
    localStorage.setItem(lastPlayed.mode,mode)
    localStorage.setItem(lastPlayed.map,map)
    localStorage.setItem(lastPlayed.origin,origin)
  } catch {}
}

function startCampaign() {
  const root = document.createElement('div')
  root.id = 'siege'
  document.querySelector('main').after(root)
  document.body.classList.add('expedition')
  document.querySelector('link[rel=icon]').href = SiegeArt.icon('hero').toDataURL()
  window.addEventListener('hashchange', () => location.reload())
  const { mode, map } = opening
  const { storage, ...arrival } = SiegeShare.arrive(mode,location.hash,deviceStorage(),map)
  const own = openingGame('','') || opening
  arrival.home = SiegeMaps.address(own.mode,own.map,own.origin)
  const waiting = !arrival.visiting && SiegeSave.games(mode,storage,map).some(({ game }) => game === opening.origin)
  // A game that was reset or never existed leaves nothing to return to.
  if (!waiting) opening.origin = 'campaign'
  SiegeScreen(root,mode,storage,{ ...arrival, map, origin:opening.origin })
  if (arrival.visiting || arrival.unreadable) welcome(root,arrival)
  if (!arrival.visiting) root.addEventListener('click', ({ target }) => {
    if (target.closest('.siege-stage') && !target.closest('a,.siege-tools')) rememberGame(opening)
  },true)
}
function welcome(root, { visiting, unreadable, home }) {
  if (unreadable) {
    try { history.replaceState(null,'',location.pathname + location.search) } catch {}
  }
  const dialog = document.createElement('dialog')
  dialog.className = 'siege-menu siege-arrival'
  dialog.setAttribute('aria-labelledby','arrivalTitle')
  dialog.innerHTML = '<h2 id="arrivalTitle"></h2><p></p><form method="dialog" class="siege-list"><button class="siege-go" autofocus></button></form>'
  const [title, text, choices] = dialog.children
  title.textContent = unreadable ? 'That run didn’t open' : 'You’re playing a shared run'
  text.textContent = unreadable ? 'It came from an older version of the game. Your own campaign is ready instead.'
    : (visiting.won ? 'All ' + visiting.wave + ' waves are cleared.' : 'It picks up at wave ' + visiting.wave + '.') +
      ' Nothing here is saved, so your own campaign stays as you left it.'
  choices.firstChild.textContent = unreadable ? 'Play' : 'Play this run'
  if (visiting) {
    const back = document.createElement('a')
    back.className = 'button'
    back.href = home
    back.textContent = 'Back to my campaign'
    choices.append(back)
  }
  // The campaign listens for keys on the document and would start a wave behind this.
  dialog.addEventListener('keydown', event => event.stopPropagation())
  dialog.onclose = () => dialog.remove()
  root.append(dialog)
  dialog.showModal()
}

function offerCampaign() {
  const button = byId('campaign')
  button.href = campaignAddress()
  const hero = SiegeArt.icon('hero')
  button.querySelector('i').append(hero)
}
