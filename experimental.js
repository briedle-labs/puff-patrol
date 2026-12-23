const lastPlayed = 'xeno-watch:last:1'
const opening = openingCampaign(location.search,location.hash)
const experimentalMode = opening === 'classic' ? null : opening
if (experimentalMode) document.documentElement.classList.add('experimental')
document.addEventListener('DOMContentLoaded', experimentalMode ? startExperimental : offerExperimental)

function deviceStorage() {
  try { return localStorage }
  catch { return null }
}

function stored(key) {
  try { return localStorage.getItem(key) }
  catch { return null }
}

function openingCampaign(search, hash) {
  const campaigns = ['standard','veteran','classic']
  const asked = new URLSearchParams(search).get('campaign')
  if (campaigns.includes(asked)) return asked
  // A downloaded remix carries its settings in the code, so its page says which campaign they belong to.
  if (/^#(remix|blitz)=/.test(hash) || document.documentElement.dataset.campaign === 'classic') return 'classic'
  const last = stored(lastPlayed)
  if (campaigns.includes(last)) return last
  if (stored('xeno-watch:run:1')) return 'classic'
  return stored('xeno-watch:siege-veteran:1') && !stored('xeno-watch:siege-standard:1') ? 'veteran' : 'standard'
}

function rememberCampaign(mode) {
  try { localStorage.setItem(lastPlayed,mode) } catch {}
}

function startExperimental() {
  const root = document.createElement('div')
  root.id = 'siege'
  document.querySelector('main').after(root)
  document.body.classList.add('expedition')
  document.querySelector('link[rel=icon]').href = SiegeArt.icon('hero').toDataURL()
  const sky = () => paintSky(byId('sky'))
  window.addEventListener('resize', () => requestAnimationFrame(sky))
  sky()
  window.addEventListener('hashchange', () => location.reload())
  const { storage, ...arrival } = SiegeShare.arrive(experimentalMode,location.hash,deviceStorage())
  arrival.home = '?campaign=' + openingCampaign('','')
  SiegeScreen(root,experimentalMode,storage,arrival)
  if (arrival.visiting || arrival.unreadable) welcome(root,arrival)
  if (!arrival.visiting) root.addEventListener('click', ({ target }) => {
    if (target.closest('.siege-stage') && !target.closest('a,.siege-tools')) rememberCampaign(experimentalMode)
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

function siegeIcon(id) {
  const image = SiegeArt.icon(id)
  image.setAttribute('aria-hidden','true')
  return image
}

function offerExperimental() {
  const button = byId('experimental')
  button.querySelector('i').append(siegeIcon('hero'))
  button.append(siegeIcon('ufo'))
  button.onclick = chooseCampaign
  document.querySelector('.game').addEventListener('click', () => {
    if (!state.blitz && !Remix.read(location.hash)) rememberCampaign('classic')
  },true)
}

function chooseCampaign() {
  const played = state.wave || state.towers.some(Boolean)
  const linked = state.blitz || Remix.read(location.hash)
  const newTab = played && (linked || !saved)
  popup('Experimental campaign',
    '<p class="pitch">Rise from Private to General, train your squads and face the Rift Titan on wave 10.</p>' +
    '<div id="campaigns"></div><p id="classicNote"></p>',
    [[linked ? 'Back to game' : 'Keep playing Classic',resume]])
  modal.classList.add('campaigns')
  byId('content').prepend(riftScene())
  const storage = deviceStorage()
  for (const [mode, {name, text}] of Object.entries(Forces.modes)) {
    const run = SiegeSave.summary(mode,storage)
    const card = document.createElement('a')
    card.className = 'button campaignCard'
    card.dataset.mode = mode
    card.href = '?campaign=' + mode
    if (newTab) card.target = '_blank'
    card.innerHTML = '<span><b></b><em></em><span></span></span>'
    card.querySelector('b').textContent = name
    card.querySelector('em').textContent = !run ? 'Start wave 1' : run.won ? 'Cleared ★' : 'Resume wave ' + run.wave
    card.querySelector('span span').textContent = text
    const best = SiegeSave.record(mode,storage)
    if (best.shields) card.querySelector('span').append(SiegeScreen.medals(id => best.medals.includes(id) ? 'earned' : 'open'))
    card.prepend(siegeIcon(mode === 'veteran' ? 'railgun' : 'infantry'))
    byId('campaigns').append(card)
  }
  if (newTab) byId('classicNote').textContent = 'Opens in a new tab. Your current run stays here.'
  else if (played) {
    byId('classicNote').textContent = state.phase === 'ready'
      ? 'Classic saved at wave ' + (state.wave+1) + '.'
      : 'Classic resumes at the start of wave ' + state.wave + '. Changes this wave will reset.'
  }
  byId('campaigns').firstChild.focus({preventScroll:true})
}

function riftScene() {
  const scene = surface(800,380,c => {
    c.fillStyle = gradient(c,0,290,'#140f35','#3a1d63','#8f3f74','#ffb45e')
    c.fillRect(0,0,800,380)
    stars(c,800,190,130)
    c.save()
    c.translate(20,44)
    planet(c)
    c.restore()
    glow(c,560,118,215,'#ff5fd07a')
    shape(c,'M-10 266L70 232L130 246L205 214L290 250L380 226L470 248L560 218L650 244L720 222L810 242V390H-10Z','#4a2a5e')
    shape(c,'M-10 292Q190 258 400 272T810 268V390H-10Z',gradient(c,262,380,'#3d2a5c','#1a1738'),'#8a5b9a',3)
    for (const args of [[60,318,.95],[742,322,1.05],[676,300,.5,true],[118,338,.5,true]]) crystals(c,...args)
    for (const args of [[205,350,15],[590,346,20],[470,362,13]]) boulder(c,...args)

    const crew = [['tesla',182,288,100,'#c68aff'],['marksman',244,346,104,'#70f2ff'],['rocket',462,330,106,'#ff755c']]
    oval(c,330,322,205,48,'#ffd35c2b','#ffd35c',4)
    for (const [,x,y,,color] of crew) beam(c,x+20,y-30,color,3)
    beam(c,378,262,'#ffe9a6',4)
    c.drawImage(Art.titan,570-100,124-100,200,200)
    oval(c,570,122,124,116,'#68faff1f','#7ff2ff',4)
    c.drawImage(SiegeArt.icon('ufo'),296,14,104,104)
    for (const [id,x,y,size] of crew) c.drawImage(SiegeArt.icon(id),x-size/2,y-size*.72,size,size)
    glow(c,350,276,84,'#ffd35c80')
    c.drawImage(SiegeArt.icon('hero'),350-70,276-84,140,140)
  })
  scene.setAttribute('aria-hidden','true')
  return scene
}

function beam(c, x, y, color, width) {
  const path = 'M' + x + ' ' + y + 'L520 172'
  shape(c,path,null,color+'55',width*4)
  shape(c,path,null,color,width)
}
