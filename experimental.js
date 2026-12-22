// The address picks the campaign. This loads first so Classic never appears or starts behind an Experimental run.
const experimentalMode = ['standard','veteran']
  .find(mode => mode === new URLSearchParams(location.search).get('campaign'))
if (experimentalMode) document.documentElement.classList.add('experimental')
document.addEventListener('DOMContentLoaded', experimentalMode ? startExperimental : offerExperimental)

function deviceStorage() {
  try { return localStorage }
  catch { return null }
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
  SiegeScreen(root,experimentalMode,deviceStorage())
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
}

function chooseCampaign() {
  const played = state.wave || state.towers.some(Boolean)
  const linked = state.blitz || Remix.read(location.hash)
  // Leaving would lose a run the browser cannot save or the link that opens it.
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
