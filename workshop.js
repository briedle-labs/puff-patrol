function openGame(fresh = false) {
  const settings = Remix.read(location.hash)
  const challenge = Blitz.read(location.hash)
  Remix.apply(settings || Remix.defaults)
  if (challenge) {
    saved = false
    progress = Progress.create(undefined,'xeno-watch:blitz')
    return Game.blitz(challenge.id,challenge.target)
  }
  progress = Progress.create(undefined, settings ? 'xeno-watch:remix' : 'xeno-watch')
  if (fresh) progress.clear()
  const previous = progress.load()
  saved = !!previous
  byId('remix').classList.toggle('active',!!settings)
  return previous || Game.newGame()
}

function switchGame(hash, fresh = false, kit) {
  const url = new URL(location.href)
  const from = url.searchParams.get('campaign')
  // Leaving a challenge returns to the campaign, which also carries on games from before there was a hero.
  // The campaign's own Blitz link says so, because a downloaded remix otherwise returns to its tower game.
  if (!hash && (from === 'blitz' || !document.documentElement.dataset.campaign && from !== 'classic')) return location.assign(campaignAddress())
  url.hash = hash
  // The bare address opens the hero campaign, so a reload needs to know this game was the one on screen.
  if (!hash) url.searchParams.set('campaign','classic')
  history.pushState(null,'',url)
  changeGame(fresh,kit)
}

function changeGame(fresh = false,kit) {
  document.querySelector('main').inert = false
  const next = openGame(fresh)
  if (kit) Game.kit(next,kit)
  loadDefense(next)
  if (state.blitz && !kit) return blitzLobby(state.blitz)
  if (state.blitz) return toast(Blitz.kits[state.blitz.kit].name + ' · Kit ready')
  if (saved) toast('Defense restored · Wave ' + (state.wave+1))
  else toast((Remix.read(location.hash) ? 'Remix · ' : '') + Game.sector(state).name)
}
if (!siegeMode) window.addEventListener('hashchange', () => changeGame())

function sourceLesson(settings) {
  const prompt = 'Add a tech upgrade that makes Pulse shots freeze aliens. Let me change the freeze duration in RULES.'
  const file = canDownload ? 'your downloaded HTML file' : 'rules.js'
  const next = settings.gold === 500 ? 800 : 500
  popup('Edit the game',
    '<p>Open ' + file + ' in a text editor. Find <b>const RULES</b>. Replace the starting credits line with</p>' +
    '<pre>gold: ' + next + ',</pre>' +
    '<p>Save, then refresh your local copy. You’ll start with ' + next + ' credits.</p>' +
    '<p>Or open the file or extracted source folder in Codex or Claude Code. Try this prompt.</p>' +
    '<blockquote>“' + prompt + '”</blockquote>',
    [['Back to editor', () => workshop(settings)], ['Try the Cannon lab',Invite.lab(settings.radius)],
      ['Download source ZIP', repo + '/archive/refs/heads/main.zip'],
      ['View code on GitHub',repo]])
  modal.classList.add('lesson')
}

function workshop(initial) {
  const linked = Remix.read(location.hash)
  let radius = (initial || linked)?.radius
  const buttons = [['Play remix', play]]
  if (canDownload) buttons.push(['Download game', download])
  buttons.push(['Share link', share])
  if (linked) buttons.push(['Back to campaign', () => switchGame('')])
  popup('Make it yours','',buttons)
  modal.classList.add('workshop')
  byId('content').append(byId('lab').content.cloneNode(true))
  const fields = {gold:byId('credits'), lives:byId('shields'), charge:byId('kills')}
  const select = byId('sectorPicker')
  for (const key of sectorKeys) select.add(new Option(RULES.sectors[key].name,key))
  select.value = initial?.sector ?? state.sector
  select.onchange = refreshSettings
  for (const input of Object.values(fields)) input.oninput = refreshSettings
  for (const [name, preset] of Object.entries(presets)) {
    const button = document.createElement('button')
    button.textContent = name
    button.onclick = () => setControls(preset)
    byId('presets').append(button)
  }
  const save = canDownload && byId('actions').children[1]
  if (save) save.id = 'saveRemix'
  byId('actions').children[save ? 2 : 1].id = 'shareSetup'
  byId('sourceLesson').onclick = () => sourceLesson(values())
  setControls(initial || linked || Remix.defaults)

  function values() {
    const settings = {sector:select.value}
    if (radius !== undefined) settings.radius = radius
    for (const [name,field] of Object.entries(fields)) settings[name] = field.valueAsNumber
    return settings
  }

  function notice(message) {
    const status = byId('labMessage')
    if (status) status.textContent = message
  }

  function setControls(settings) {
    radius = settings.radius
    for (const [name,field] of Object.entries(fields)) field.value = settings[name]
    refreshSettings()
  }

  function refreshSettings() {
    const settings = values()
    byId('shareBox').hidden = true
    const preview = byId('labPreview')
    if (preview.dataset.sector !== settings.sector) {
      preview.dataset.sector = settings.sector
      preview.replaceChildren(landscape(settings.sector,.5))
    }
    for (const [key,field] of Object.entries(fields)) {
      const fraction = (settings[key] - field.min) / (field.max - field.min)
      field.style.setProperty('--fill', fraction * 100 + '%')
      field.parentNode.querySelector('output').value = settings[key]
    }
    for (const button of byId('presets').children) {
      const preset = presets[button.textContent]
      const exact = preset.radius === radius && Object.keys(fields).every(k => preset[k] === settings[k])
      button.setAttribute('aria-pressed',exact)
    }
    if (save) save.textContent = original(settings) ? 'Download game' : 'Save remix'
    const affordable = Object.values(RULES.towers).reduce((n,t) => n+t.cost,0)
    if (radius) notice('Cannon blast radius · ' + radius + ' px. Try Swarm to catch the whole fleet.')
    else if (settings.lives === 1) notice('One ship gets through and it’s over. Make every shot count.')
    else if (settings.charge <= 5) notice('Frequent strikes! Drag one onto a cluster to slow time and aim.')
    else if (settings.gold >= affordable) notice('You can build all four towers before the first wave.')
    else notice('Try a preset or tune the numbers. Your campaign has its own save.')
  }

  function original(settings) {
    return Object.keys(settings).every(key => settings[key] === Remix.defaults[key])
  }

  function play() {
    const settings = values()
    const start = () => switchGame(Remix.hash(settings),true)
    if ((linked || !saved) && (state.wave || state.towers.some(Boolean))) {
      popup('Start a fresh remix?','<p>This will replace your current ' + (linked ? 'remix' : 'unsaved run') + '.</p>',
        [['Play remix',start],['Back to editor',() => workshop(settings)]])
    } else start()
  }

  function download() {
    const settings = values()
    downloadGame(save, original(settings) ? null : settings, notice)
  }

  function share() {
    revealLink(Remix.hash(values()),notice)
    notice(radius ? 'Includes your ' + radius + ' px Cannon blast.' : 'The link shares these four settings. Save the file to share your own code edits.')
    byId('shareUrl').focus()
    byId('shareUrl').select()
  }
}

function revealLink(hash,notice) {
  byId('shareBox').hidden = false
  byId('shareUrl').value = Invite.home + hash
  byId('copyLink').onclick = async () => {
    const link = byId('shareUrl')
    try {
      await navigator.clipboard.writeText(link.value)
      notice('Link copied. Send it to a friend to play this setup.')
    } catch {
      link.focus()
      link.select()
      notice('Select and copy the link.')
    }
  }
  byId('shareUrl').onclick = event => event.target.select()
}
