function setBlitzMode(active) {
  document.querySelector('main').classList.toggle('blitz',active)
  byId('blitz').hidden = active
  const invite = byId('invite')
  invite.title = active ? 'Challenge a friend' : 'Invite a friend'
  invite.setAttribute('aria-label',invite.title)
  byId('remix').hidden = active
  byId('waveLabel').textContent = active ? 'Score' : 'Wave'
  byId('kitIcon').hidden = !active
}

function blitzHint() {
  const b = state.blitz
  const target = b.target || progress.bestBlitz(b.id)
  const goal = target ? 'Beat ' + target : 'Blitz ' + b.id
  return goal + (state.phase === 'ready' ? ' · Build now, upgrade during battle.' : ' · Chain kills within ' + Blitz.windowSeconds + 's for up to 5×.')
}

function prepareBlitzControls(ready) {
  const b = state.blitz
  const kit = Blitz.kits[b.kit]
  if (ready) {
    byId('swarmText').textContent = kit.name
    byId('startText').textContent = 'Start Blitz'
    const icon = byId('kitIcon')
    if (icon.dataset.kit !== b.kit) {
      icon.dataset.kit = b.kit
      icon.replaceChildren(techIcon(kit.icon))
    }
  }
  byId('swarm').title = ready ? 'Change your kit (S)' : 'Chain kills to multiply your score'
}

function drawChain() {
  const b = state.blitz
  const meter = byId('swarm')
  const text = 'Chain ×' + b.multiplier
  if (byId('swarmText').textContent !== text) byId('swarmText').textContent = text
  const width = Math.ceil(100 * b.timeLeft / Blitz.windowSeconds) + '%'
  if (meter.style.getPropertyValue('--streak') !== width) meter.style.setProperty('--streak',width)
}

function blitzLobby(current, id = Blitz.daily()) {
  const b = current || Blitz.mission(id)
  const title = current ? 'Pick a Blitz kit' : id === Blitz.daily() ? 'Daily Blitz' : 'Blitz ' + id
  const best = Progress.create(undefined,'xeno-watch:blitz').bestBlitz(b.id)
  const target = b.target ? ' · Beat ' + b.target : best ? ' · Best ' + best : ''
  const actions = [['Back to game',resume]]
  if (!current) actions.unshift(['Shuffle fleet',() => blitzLobby(null,100000+(id-100000+137)%900000)])
  popup(title, '<p><b>' + RULES.sectors[b.sector].name + ' · ' + b.budget + ' credits' + target +
    '</b><br>One wave. Chain kills within ' + Blitz.windowSeconds + 's to score up to 5×.</p>',actions)
  modal.classList.add('draft','briefing')
  const cards = document.createElement('div')
  cards.id = 'research'
  for (const [key,kit] of Object.entries(Blitz.kits)) {
    const card = document.createElement('button')
    card.className = 'techCard'
    card.dataset.kit = key
    card.innerHTML = '<span><b></b><span></span></span>'
    card.querySelector('b').textContent = kit.name
    card.querySelector('span span').textContent = kit.brief
    card.style.setProperty('--tint',techColors[kit.icon])
    card.prepend(techIcon(kit.icon))
    if (current) card.setAttribute('aria-pressed',current.kit === key)
    card.onclick = () => {
      if (current) {
        if (!Game.kit(state,key)) return
        resume()
        clearSelection()
      } else {
        const start = () => switchGame(Blitz.hash(id),true,key)
        if (!saved && (state.wave || state.towers.some(Boolean))) {
          return popup('Leave this unsaved run?','<p>Storage is unavailable. Starting Blitz will clear this defense.</p>',
            [['Start Blitz',start],['Keep playing',resume]])
        }
        start()
      }
      chime([523,784,1047])
    }
    cards.append(card)
  }
  byId('content').append(cards)
  cards.firstChild.focus({preventScroll:true})
}

function replayBlitz() {
  const {id,target,kit} = state.blitz
  const next = Game.blitz(id,target)
  Game.kit(next,kit)
  loadDefense(next)
}

function pauseBlitz() {
  const b = state.blitz
  const kit = Blitz.kits[b.kit]
  const goal = b.target ? ' · Beat ' + b.target : ''
  popup('Game paused',
    '<p><b>Blitz ' + b.id + goal + '</b> · ' + Game.sector(state).name + '</p>' +
    '<p>Build and upgrade while defending one wave. Every kill earns 10 points. Keep kills within ' +
    Blitz.windowSeconds + ' seconds to reach 5×. A leak breaks the chain.</p>' +
    '<p>Every extra kill in one orbital strike earns ' + Blitz.perExtraKill + ' points. Win for ' + Blitz.perShield + ' points per shield.</p>' +
    '<p><b>' + kit.name + '</b> · ' + kit.brief + '</p>' +
    '<p>Reloading restarts this challenge. Your campaign stays separate.</p>',
    [['Resume',resume],['Replay Blitz',replayBlitz],['Back to campaign',() => switchGame('')]])
  modal.classList.add('paused')
}

function challengeLink(target) {
  const box = byId('lab').content.querySelector('#shareBox').cloneNode(true)
  byId('content').append(box)
  const message = document.createElement('p')
  message.setAttribute('role','status')
  message.textContent = target ? 'Send a friend the same fleet and your score to beat.' :
    'Send a friend the same fleet. Each of you can choose any kit.'
  byId('content').append(message)
  revealLink(Blitz.hash(state.blitz.id,target), text => message.textContent=text)
  byId('shareUrl').focus()
  byId('shareUrl').select()
}

function inviteFriend() {
  popup('Challenge a friend','',[['Back to game',resume]])
  challengeLink(state.blitz.target)
}

function blitzResults(won) {
  const b = state.blitz
  const best = progress.bestBlitz(b.id)
  const target = b.target ? ' · Target ' + b.target : ''
  const title = !won ? 'Fleet broke through' : b.target && b.score > b.target ? 'Target beaten!' : 'Blitz cleared!'
  const invite = () => {
    byId('actions').children[1].hidden = true
    challengeLink(won ? b.score : b.target)
  }
  popup(title,
    '<p><b>' + state.pops + ' ships down</b> · Best chain ' + b.bestChain + ' · Best shot ' + state.bestShot + '</p>' +
    '<p>' + (won ? state.lives + ' shields earned ' + state.lives * Blitz.perShield + ' bonus points.' :
      'Try upgrading your Pulse towers as the credits come in.') + '</p>' +
    '<p>Blitz ' + b.id + target + (best ? ' · Best ' + best : '') + (b.strikePoints ? ' · Strike bonus +' + b.strikePoints : '') + '</p>',
    [['Replay Blitz',replayBlitz],['Challenge a friend',invite],['Back to campaign',() => switchGame('')]])
  const badge = byId('content').querySelector('.badge')
  badge.classList.add('blitzScore')
  badge.replaceChildren(techIcon(Blitz.kits[b.kit].icon), b.score + ' pts')
}
