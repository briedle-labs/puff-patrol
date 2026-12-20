function quickMaps() {
  const list = byId('quickMaps')
  for (const key of sectorKeys) {
    const button = document.createElement('button')
    button.dataset.map = key
    button.title = RULES.sectors[key].brief
    const thumb = landscape(key,.22)
    thumb.setAttribute('aria-hidden','true')
    button.append(thumb,RULES.sectors[key].name)
    button.onclick = () => {
      if (key !== state.sector) newSector(key)
      toast(Game.sector(state).brief)
      note(392,.13)
    }
    list.append(button)
  }
}

function openingHint(hint,ready,tower) {
  const intro = ready && !state.blitz && state.wave === 0
  const built = state.towers.some(Boolean)
  const untouched = intro && !built && !choice && selected === null
  byId('quickMaps').hidden = !untouched
  byId('tip').hidden = untouched || !byId('tech').hidden
  byId('start').classList.toggle('suggest',intro && built && !choice && selected === null)
  if (intro && !tower) {
    if (untouched) byId('shopTitle').textContent = 'Pick a tower'
    if (choice) byId('shopTitle').textContent = 'Tap a +'
    if (built && selected === null && !choice) {
      hint = 'Start wave to defend the base. Or try Swarm · ' + RULES.swarm.target + ' in one shot.'
    }
  }
  if (!state.blitz && ready && state.wave === 1 && selected === null && !choice) {
    hint += ' · Tap a tower to upgrade it.'
  }
  if (untouched && Remix.read(location.hash)?.radius) {
    byId('quickMaps').hidden = true
    byId('tip').hidden = false
    hint = 'Pick Cannon · ' + RULES.towers.cannon.splash + ' px blast. Try Swarm!'
  } else if (choice === 'cannon' && Remix.read(location.hash)?.radius) {
    hint = 'Cannon · ' + RULES.towers.cannon.splash + ' px blast. Tap a +, then try Swarm.'
  }
  byId('tip').textContent = hint
}

function howToPlay() {
  popup('How to play',
    '<p>Protect the shield on the right. Stop ships before they reach it. Each map has <b>' +
    RULES.waves.length + ' waves</b>.</p>' +
    '<div id="steps"></div>' +
    '<details><summary>Swarm, tech and bosses</summary>' +
    '<p><b>Swarm</b> packs ships closer together. Catch ' + RULES.swarm.target + ' in one shot and finish the wave without leaks for <b>' + RULES.swarm.bonus + ' extra credits</b>.</p>' +
    '<p>Pick free tech after waves ' + RULES.drafts.map(d => d.wave).join(', ') + '. Pause to check your upgrades and the three star goals.</p>' +
    '<p>Tap the incoming ships to see fleet tactics and boss rewards. Time slows when a boss raises a barrier. Tap its health bar or <b>Break barrier</b> to fire a free strike.</p>' +
    '<p>Defeat the Mothership on wave ' + RULES.upgrades.evolveAfter + ' to evolve level 3 towers. Beat the Regent on wave ' + RULES.upgrades.masterAfter + ' to unlock level 5. Defeat the Rift Titan to win or play on in endless mode.</p></details>' +
    '<details><summary>Shortcuts and saving</summary>' +
    '<p><b>1–4</b> pick towers. <b>Esc</b> cancels. <b>Z</b> undoes a tower change between waves. <b>Space</b> starts or pauses. <b>S</b> sends a Swarm. <b>Q</b> calls a strike. <b>M</b> opens Maps. <b>F</b> scouts the fleet. <b>B</b> opens Blitz.</p>' +
    '<p>Reload in the same browser to plan your current wave again. Pause to check if saving is available.</p></details>',
    [['Got it',resume]])
  modal.classList.add('guide')
  const steps = [
    [landscape(state.sector,.18),'Choose a map','Maps beside Wave opens three sectors. Try Vega Rift first. Blitz is a separate one-wave challenge.'],
    [icon('cannon'),'Pick a tower, then tap a +','Drag to preview its range. A Cannon near a bend can hit several ships at once.'],
    [icon('coin'),'Start wave','Towers fire on their own. Tap a built tower to spend credits on upgrades.'],
    [icon('boss'),'Use your orbital strike','After ' + state.weapon.charge + ' kills, tap for the leader or drag onto a group to aim.']
  ]
  for (const [picture,title,tip] of steps) {
    const item = document.createElement('div')
    item.className = 'step'
    picture.setAttribute('aria-hidden','true')
    const copy = document.createElement('span')
    const heading = document.createElement('b')
    heading.textContent = title
    copy.append(heading,tip)
    item.append(picture,copy)
    byId('steps').append(item)
  }
}
