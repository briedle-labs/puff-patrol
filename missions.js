(() => {
  const missions = {
    mothership: {
      name: 'Bonus mothership', page: 'mothership.html', script: 'mothership.js',
      tactics: {
        ignore: 'Guard the road. Let the UFO go.',
        intercept: 'Switch back and forth. Earn tech.',
        greedy: 'Chase the UFO until it falls.'
      },
      module: () => typeof Mothership === 'undefined' ? null : Mothership
    },
    command: {
      name: 'Field command', page: 'command.html', script: 'command.js',
      tactics: {
        idle: 'Leave the Private at the base.',
        local: 'Rally the Tesla and Cannon.',
        global: 'Save air strikes for wave five.',
        hunter: 'Follow the lead ship.'
      },
      module: () => typeof Command === 'undefined' ? null : Command
    }
  }
  const engine = ['rules.js', 'blitz.js', 'game.js', 'hero.js', 'lab/runner.js']
  const scripts = new Map()
  const byId = id => document.getElementById(id)
  const dialog = byId('tactics')
  const play = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>'
  const frame = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve)))

  function load(src) {
    if (!scripts.has(src)) {
      scripts.set(src, new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = src
        script.onload = resolve
        script.onerror = () => {
          scripts.delete(src)
          script.remove()
          reject(new Error('Missing ' + src))
        }
        document.head.append(script)
      }))
    }
    return scripts.get(src)
  }

  function tactic(mission, api, key, plan) {
    const item = document.createElement('li')
    item.innerHTML = '<b class="tactic"></b><span class="meter" aria-hidden="true"><i></i></span><span class="shields">…</span><small></small>'
    const label = key[0].toUpperCase() + key.slice(1)
    item.firstChild.textContent = label
    item.querySelector('small').textContent = mission.tactics[key]
    let hash
    try { hash = api.encode(plan) } catch {}
    if (typeof hash === 'string' && hash.startsWith('#')) {
      const watch = document.createElement('a')
      watch.className = 'watch'
      watch.href = mission.page + hash
      watch.innerHTML = play + 'Watch'
      watch.setAttribute('aria-label', 'Watch ' + label)
      item.append(watch)
    }
    return item
  }

  function score(item, result) {
    const shields = result && result.shields
    if (!Number.isFinite(shields)) throw new Error('No shields in result')
    item.querySelector('.shields').textContent = shields + '/20'
    if (shields === 20) item.classList.add('perfect')
    if (shields === 0) item.classList.add('lost')
    item.querySelector('.meter i').style.width = Math.max(0, Math.min(20, shields)) * 5 + '%'
    item.classList.add('done')
  }

  async function run(mission, list, note) {
    try {
      for (const src of engine) await load(src)
      await load(mission.script)
      const api = mission.module()
      const plans = api.examples()
      const keys = Object.keys(mission.tactics).filter(key => plans && key in plans)
      if (!keys.length) throw new Error('No examples')
      const items = keys.map(key => tactic(mission, api, key, plans[key]))
      list.append(...items)
      note.textContent = 'Running examples…'
      list.setAttribute('aria-busy', 'true')
      for (const [i, key] of keys.entries()) {
        await frame()
        try {
          score(items[i], api.simulate(plans[key]))
        } catch {
          items[i].querySelector('.shields').textContent = '—'
        }
      }
      list.removeAttribute('aria-busy')
      note.textContent = ''
    } catch {
      mission.panel = null
      list.replaceChildren()
      note.textContent = 'Examples are not ready yet. Play the mission instead.'
    }
  }

  function show(id) {
    const mission = missions[id]
    if (!mission.panel) {
      mission.panel = document.createElement('div')
      mission.panel.innerHTML = '<ol class="rows"></ol><p class="status" role="status">Loading examples…</p>'
      run(mission, mission.panel.firstChild, mission.panel.lastChild)
    }
    byId('tacticsTitle').textContent = mission.name
    byId('tacticSlot').replaceChildren(mission.panel)
    if (dialog.showModal) dialog.showModal()
    else dialog.setAttribute('open', '')
  }

  function hide() {
    if (dialog.close) dialog.close()
    else dialog.removeAttribute('open')
  }

  for (const button of document.querySelectorAll('[data-tactics]')) {
    button.addEventListener('click', () => show(button.dataset.tactics))
  }
  byId('tacticsClose').addEventListener('click', hide)
  dialog.addEventListener('click', event => {
    if (event.target === dialog) hide()
  })

  const picks = [...document.querySelectorAll('.pick')]
  document.addEventListener('keydown', event => {
    const at = picks.indexOf(document.activeElement)
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (at < 0 || !step || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    picks[(at + step + picks.length) % picks.length].focus()
  })

  const sprites = new Map()
  for (const image of document.querySelectorAll('[data-sprite]')) {
    const type = image.dataset.sprite
    if (!sprites.has(type)) sprites.set(type, Art[type].toDataURL())
    image.setAttribute('href', sprites.get(type))
  }
  const logo = Art.blue.cloneNode()
  logo.getContext('2d').drawImage(Art.blue, 0, 0)
  byId('logo').append(logo)
  byId('rangeIcon').append(Art.cannon)
  document.querySelector('link[rel=icon]').href = Art.red.toDataURL()
  const sky = byId('sky')
  paintSky(sky)
  addEventListener('resize', () => paintSky(sky))
})()
