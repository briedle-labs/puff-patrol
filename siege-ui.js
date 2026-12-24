const SiegeScreen = (() => {
  const frameTime = 1 / 60
  const recruit = 'infantry'
  const inbound = .5

  const glyphs = {
    play: '<path d="M7 4v16l13-8Z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M5 4h5v16H5zm9 0h5v16h-5z" fill="currentColor" stroke="none"/>',
    retry: '<path d="M4 3v6h6M4.5 9A8.5 8.5 0 1 1 4 15"/>',
    undo: '<path d="m9 3-6 6 6 6M3 9h11a6 6 0 0 1 0 12H9"/>',
    barrage: '<path d="M12 2v10m-4-4 4 4 4-4M5 13l3 8m11-8-3 8m-4-5v5"/>',
    aim: '<circle cx="12" cy="12" r="7"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>',
    help: '<path d="M8 8a4 4 0 1 1 6 3.5c-1.5.9-2 1.6-2 3.5m0 4v.5"/>',
    sound: '<path d="M2 9h4l6-5v16l-6-5H2Z" fill="currentColor" stroke="none"/><path class="siege-on" d="M15 9q3 3 0 6m3-9q6 6 0 12"/><path class="siege-off" d="m15 9 6 6m-6 0 6-6"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="17.5" cy="16" r="2.5" fill="currentColor"/><path class="siege-off" d="M3 3l18 18"/>',
    plus: '<path d="M12 4v16M4 12h16"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    star: '<path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8Z"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    open: '<path d="m5 15 7-7 7 7"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    nuke: '<circle cx="12" cy="12" r="10"/><path d="M12 9.6 8.2 4.4a8.5 8.5 0 0 1 7.6 0ZM14.1 13.2l6.4.8a8.5 8.5 0 0 1-3.8 6.4ZM9.9 13.2l-6.4.8a8.5 8.5 0 0 0 3.8 6.4Z" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    walk: '<path d="M8.6 2.5c2.3 0 3.2 2.2 2.9 4.7-.2 1.8-.6 2.7-.6 4H6.5c0-1.5-1.2-2.6-1.2-5C5.3 4 6.6 2.5 8.6 2.5ZM6.7 12.9h4.2c0 1.9-.7 2.9-2 2.9s-2.2-1-2.2-2.9ZM15.5 7c2 0 3.3 1.5 3.3 3.7 0 2.4-1.2 3.5-1.2 5h-4.4c0-1.3-.4-2.2-.6-4-.3-2.5.6-4.7 2.9-4.7ZM13.2 17.4h4.2c0 1.9-.9 2.9-2.2 2.9s-2-1-2-2.9Z" fill="currentColor" stroke="none"/>',
    rift: '<path d="M12 1.5 8.5 8l5 3-4 4.5 3 7M12 1.5l3.5 5.5-3 3.5 4 4.5-4 7.5"/>'
  }

  const awards = {
    flawless: '<path d="M12 3 20 6v6c0 5-3.5 7.7-8 9.5C7.5 19.7 4 17 4 12V6Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    first: '<path d="M9 7.5 13 4v16M8.5 20h9"/>',
    lean: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
    book: '<path d="M12 6.5C9.5 4.5 6.5 4 3.5 4.5v13.5c3-.5 6 0 8.5 2 2.5-2 5.5-2.5 8.5-2V4.5c-3-.5-6 0-8.5 2ZM12 6.5V20"/>',
    volunteer: '<path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8Z"/>'
  }

  const aims = {
    first: ['First', 'the ship closest to your base'],
    last: ['Last', 'the ship at the back'],
    weakest: ['Weakest', 'the ship with the least health']
  }

  const percent = part => Math.round(part * 100) + '%'
  const rounded = value => String(+value.toFixed(2))
  const faster = value => String(+value.toFixed(1))
  const times = value => '×' + faster(value)
  const perSecond = (shot, boost) => +(boost / shot.interval).toFixed(1)
  const plural = (count, word) => count + ' ' + word + (count === 1 ? '' : 's')

  const perks = [
    ['targets', s => 'Hits ' + s.targets + ' ships'],
    ['chain', s => 'Chains to ' + s.chain],
    ['splash', () => 'Blasts groups'],
    ['burn', s => 'Burns ' + s.burn * s.ticks],
    ['slow', s => 'Slows ' + percent(s.slow)],
    ['brittle', s => 'Weakens by ' + percent(s.brittle)],
    ['pierces', () => 'Pierces armor']
  ]

  const quirks = [
    ['barrier', s => 'Raises ' + (s.barriers > 1 ? s.barriers + ' barriers' : 'a barrier') + ' as its hull drops.'],
    ['armor', s => 'Armor blocks ' + s.armor + ' damage from every hit.'],
    ['heal', () => 'Repairs the ships around it.'],
    ['jump', () => 'Jumps ahead once.'],
    ['rush', () => 'Speeds up at half health.'],
    ['hatch', s => 'Splits into ' + s.hatch + ' drones.']
  ]

  const gains = [['ring', 'Ring', String], ['damage', 'Rifle', String], ['local', 'Ring fire', times], ['global', 'Outside it', times]]

  function el(tag, name, ...content) {
    const node = document.createElement(tag)
    if (name) node.className = name
    node.append(...content)
    return node
  }

  function button(name, action, ...content) {
    const node = el('button', name, ...content)
    node.type = 'button'
    node.onclick = action
    return node
  }

  function glyph(name, set = glyphs) {
    const holder = document.createElement('span')
    holder.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + set[name] + '</svg>'
    return holder.firstChild
  }

  // Every medal of a difficulty. `state` says whether this one is earned, new or still open.
  function medals(state) {
    return el('ul', 'siege-medals', ...Object.entries(Forces.medals).map(([id, { name, text }]) => {
      const item = el('li', '', glyph(id, awards), el('span', '', name))
      item.dataset.state = state(id)
      item.title = text
      return item
    }))
  }

  function picture(source) {
    const copy = source.cloneNode()
    copy.getContext('2d').drawImage(source, 0, 0)
    copy.setAttribute('aria-hidden', 'true')
    return copy
  }

  function write(node, value) {
    const text = String(value)
    if (node.textContent !== text) node.textContent = text
  }

  function mark(node, name, value) {
    if (value === null) node.removeAttribute(name)
    else if (node.getAttribute(name) !== String(value)) node.setAttribute(name, value)
  }

  function fill(node, part) {
    node.style.width = Math.round(Math.min(1, Math.max(0, part)) * 1000) / 10 + '%'
  }

  function price(cost) {
    return el('span', 'siege-price', picture(Art.coin), String(cost))
  }

  const facts = (...items) => el('span', 'siege-facts', ...items)
  const traits = shot => perks.filter(([key]) => shot[key]).map(([, text]) => el('span', '', text(shot)))
  const change = (label, from, to) => el('span', '', label + ' ', el('span', 'siege-was', from + ' → '), el('strong', '', String(to)))

  const skeleton = `
    <div class="siege-stage">
      <section class="siege-front" aria-label="Battlefield">
        <div class="siege-hud">
          <h1 class="siege-sr">Saucer Siege</h1>
          <span class="siege-stat siege-shields" title="Base shields"><span class="siege-sr">Shields</span><b></b></span>
          <span class="siege-stat siege-gold" title="Credits"><span class="siege-sr">Credits</span><b></b></span>
          <button type="button" class="siege-stat siege-wave" title="Choose a map (O)"><span><b></b><span class="siege-mode"></span></span><span class="siege-where"></span></button>
          <span class="siege-tools"></span>
        </div>
        <div class="siege-board">
          <div class="siege-world">
            <canvas class="siege-field" aria-hidden="true"></canvas>
            <div class="siege-map">
              <span class="siege-reach" hidden></span>
              <div class="siege-pads"></div>
              <span class="siege-beacon" hidden><i></i><b></b></span>
            </div>
          </div>
          <output class="siege-note"></output>
        </div>
      </section>
      <section class="siege-dock" aria-label="Orders">
        <div class="siege-strip">
          <span class="siege-line"></span>
          <span class="siege-left"></span>
          <div class="siege-fleet"></div>
          <div class="siege-threat" hidden>
            <i></i><b></b>
            <span class="siege-meter"><span class="siege-hull"></span><span class="siege-barrier"></span><span class="siege-stops"></span></span>
            <span class="siege-health"></span>
          </div>
        </div>
        <div class="siege-panel" tabindex="-1"></div>
        <div class="siege-actions"></div>
      </section>
    </div>
    <dialog class="siege-menu" aria-labelledby="siegeMenuTitle"></dialog>`

  function screen(root, mode, storage, { visiting = null, home = '', map = 'vega', origin = 'campaign' } = {}) {
    const session = SiegeSave.open(mode, storage, undefined, map, origin)
    const engine = Siege.engine(mode)
    const rules = Forces.rules(mode)
    const { evolveAfter, masterAfter } = rules.upgrades
    const { pads } = engine.sector(session.run.game)
    const { rift } = Forces.maps[map]
    const place = rules.sectors[map]
    const waves = Forces.waves(map)
    const lastWave = waves.length
    const encore = rules.endless.repeat
    const idleCredits = 200
    const post = Siege.create(mode, 0, map).hero
    const seasoned = Object.keys(Forces.modes).some(id => Object.keys(Forces.maps).some(key => SiegeSave.record(id, storage, key).shields))
    const hintSlot = 'xeno-watch:siege-hints:1'

    root.innerHTML = skeleton
    const at = name => root.querySelector('.siege-' + name)
    const board = at('board'), world = at('world'), panel = at('panel'), note = at('note'), menu = at('menu')
    const shields = at('shields'), threat = at('threat'), reach = at('reach'), beacon = at('beacon')
    const field = SiegeArt.field(at('field'))
    field.setMap(map)

    let selected = null
    let fit = null
    // On a sheet layout the overview stays closed until asked for, and a choice can wait.
    let briefing = false
    let later = null
    let away = false
    let shown = true
    let preview = null
    let press = null
    let landed = null
    let dragged = false
    let speed = 1
    let slow = 0
    let windup = null
    let bosses = new WeakSet()
    let elapsed = 0
    let last = null
    let refreshed = 0
    let stale = true
    let settledAt = 0
    let toast = { text: '', until: 0 }
    let leaks = new Map()
    let arming = null
    let merging = null
    let holding = null
    let aiming = null
    let choosing = false
    let banked = 0
    let signed = null
    let rescue = null
    let warned = false
    // The boss wave just cleared, until its reward has been read, and the ten waves the list shows.
    let chapter = null
    let shownTen = null
    let briefed = null
    let quietSince = 0
    let pins = recallPins()
    let resumeAfterMenu = false
    let tabbing = false
    let panelKey = null
    let panelPlace = null
    let fleetKey = null
    let threatKey = null
    let ships = new Map()
    let updates = []
    let answer = null
    const sound = SiegeSound.open(storage)
    const { tone, chime } = sound

    const moment = ({ game, paused } = session.run) => game.phase === 'running' && paused ? 'paused' : game.phase
    const live = () => moment() === 'running'
    const ended = () => ['won', 'lost'].includes(session.run.game.phase)
    const upcoming = game => game.wave + (game.phase === 'ready' ? 1 : 0)
    const advanced = () => engine.unlocked(session.run.game, Forces.advanced)
    const airborne = ({ ufo }) => ufo?.status === 'incoming' || ufo?.status === 'flying'
    const isBoss = ({ type, chief }) => !!chief || !!rules.enemies[type].barrier
    const settling = () => performance.now() < settledAt
    const bind = update => updates.push(update)

    function recallPins() {
      try { return Number(storage.getItem(hintSlot)) || 0 } catch { return 0 }
    }

    const offers = run => run.salvage || Siege.choices(run).length ? JSON.stringify([run.salvage, run.skills.length]) : null

    function scene(run = session.run) {
      const { game, paused } = run
      if (ended()) return game.phase
      if (arming) return 'nuke'
      if (merging !== null) return 'platoon'
      if (selected !== null) return !game.towers[selected] ? 'site' : game.towers[selected].unit ? 'squad' : 'tower'
      if (chapter && !fit.fixed && game.phase === 'ready') return 'chapter'
      if (!fit.fixed && offers(run) && (choosing || game.phase === 'ready' && later !== offers(run))) return 'choice'
      return game.phase !== 'running' ? 'command' : paused ? 'orders' : 'battle'
    }

    const overview = run => ['command', 'orders', 'battle'].includes(scene(run))
    const opened = run => fit.fixed || (ended() ? !away : briefing || !overview(run))
    const towerTypes = Object.keys(rules.towers)
    const wares = [recruit, ...towerTypes]
    const wareOf = id => Forces.units[id] || rules.towers[id]
    const sortOf = tower => tower.unit ? Forces.units[tower.unit] : tower.path ? rules.evolutions[tower.type][tower.path] : rules.towers[tower.type]
    const nameOf = tower => sortOf(tower).name + (tower.platoon ? ' platoon' : !tower.unit || tower.level > 3 ? ' level ' + tower.level : '')
    function portrait({ unit, platoon, level, type, path }) {
      if (unit) return SiegeArt.icon(unit, { platoon: !!platoon, level })
      if (path) prepareTurret(type, path)
      return picture(Art[path || type])
    }
    // A tally names a squad by its unit, and a tower by its evolution or its type.
    function credited(id) {
      const type = towerTypes.find(key => rules.evolutions[key][id])
      return type ? { name: rules.evolutions[type][id].name, icon: portrait({ type, path: id }) } : { name: wareOf(id).name, icon: wareIcon(id) }
    }

    const wareIcon = id => portrait(Forces.units[id] ? { unit: id } : { type: id })

    // Past the last wave the final few come round again.
    const waveOf = number => waves[number > lastWave ? lastWave - encore + (number - lastWave - 1) % encore : number - 1]
    const counted = number => number > lastWave ? 'Wave ' + number : 'Wave ' + number + '/' + lastWave

    // The Mothership is a Captain grown up, and the two share a type. Each map's Captain has a name of its own.
    const bossName = ({ type, chief }, wave) => chief ? Forces.chiefs[chief].name : type === 'boss' && wave < evolveAfter ? waveOf(wave).name : shipNames[type]

    function shipName(type, chief) {
      return bossName({ type, chief }, upcoming(session.run.game))
    }

    function quirk(type) {
      const spec = rules.enemies[type]
      const known = quirks.find(([key]) => spec[key])
      return known ? known[1](spec) : spec.speed > 120 ? 'Fast and fragile.' : ''
    }

    function say(text, { seconds = 2.2, big = false } = {}) {
      toast = { text, big, until: performance.now() + seconds * 1000 }
      stale = true
    }

    function refuse(text) {
      say(text)
      tone(190, .12, .8)
    }

    function flash(node, color) {
      const scale = reducedMotion.matches ? 1 : 1.12
      node.animate?.([{ backgroundColor: color, scale }, {}], { duration: 420, easing: 'ease-out' })
    }

    function settle(ms) {
      settledAt = performance.now() + ms
    }

    function command(action) {
      stale = true
      return session.order(action)
    }

    function select(pad) {
      selected = pad
      merging = null
      briefing = false
      stale = true
    }

    // Puts the sheet away and leaves what it was about for later.
    function dismiss() {
      if (ended()) away = true
      else if (scene() === 'chapter') chapter = null
      else if (scene() === 'choice') {
        later = offers(session.run)
        if (choosing) release()
      }
      select(null)
    }

    function release() {
      choosing = false
      if (session.run.paused) command({ kind: 'pause' })
    }

    function drop() {
      holding = null
      stale = true
    }

    function brief() {
      const open = !briefing
      if (ended()) away = !away
      else if (['choice', 'chapter'].includes(scene())) dismiss()
      else select(null)
      briefing = open
      tone(open ? 440 : 330, .07, 1.2)
    }

    function tapSite(pad) {
      if (ended()) return
      const { run } = session
      if (merging !== null && Siege.partners(run, merging).includes(pad)) return merge(merging, pad)
      if (holding && !run.game.towers[pad]) return train(pad, holding)
      // A pinned squad can do nothing but wait for the hero, so the tap sends him.
      if (run.game.towers[pad]?.pin > 0) return walk(...beside(pad))
      select(selected === pad ? null : pad)
      tone(390)
    }

    const destination = ({ hero }) => hero.target || [hero.x, hero.y]
    const squadsNear = (run, spot) => Command.rallied(run, Siege.kit(run), spot).length

    // Where the hero stands to be with a squad, just below it on the screen.
    function beside(pad) {
      const [x, y] = fit.view.point(...pads[pad])
      return fit.view.back(x, y + 34)
    }

    function walk(x, y, quiet) {
      const had = Siege.rallied(session.run).length
      const [left, top] = Drill.destination(x, y)
      if (!command({ kind: 'move', x: left, y: top })) return
      if (!quiet) tone(300, .09, 1.3)
      const { run } = session
      if (had && !run.paused && !squadsNear(run, destination(run))) say('Nobody in your ring there')
    }

    const weakRoad = run => run.game.phase === 'ready' ? SiegeAdvice.threat(run)?.lane : undefined
    const openSite = run => SiegeAdvice.site(run, destination(run), weakRoad(run))

    function trainable(run, tower, pad = run.game.towers.indexOf(tower)) {
      const { game } = run
      const elite = Siege.elite(run, pad)
      if (elite) return elite.open && elite.cost <= game.gold
      if (!tower.unit) return !!engine.stats(tower, game).upgrade && engine.stats(tower, game).upgrade <= game.gold
      return engine.stats(tower, game).next.some(id =>
        Forces.units[id].cost <= game.gold && (Forces.units[id].next.length || advanced()))
    }

    function siteLabel(run, pad, rallied) {
      const tower = run.game.towers[pad]
      const notes = !tower ? ['Empty'] : [nameOf(tower),
        ...(tower.pin > 0 ? ['pinned'] : []), ...(rallied ? ['rallied'] : []), ...(trainable(run, tower) ? ['training ready'] : [])]
      return 'Site ' + (pad + 1) + '. ' + notes.join(', ')
    }

    function train(pad, id) {
      const { cost, name, next = [recruit] } = wareOf(id)
      const fresh = wares.includes(id)
      const shortage = cost - session.run.game.gold
      if (!next.length && !advanced()) return refuse('Advanced training opens after wave ' + Forces.advanced)
      if (shortage > 0) return refuse('Need ' + shortage + ' more credits')
      if (!command(fresh ? { kind: 'build', pad, id } : { kind: 'upgrade', pad, id })) return
      holding = null
      const { run } = session
      const [x, y] = pads[pad]
      if (!run.paused) field.animate([{ kind: 'build', x, y }], run)
      flash(sites[pad], '#b6ff5c')
      say(name + (fresh ? ' ready' : ' trained'))
      settle(400)
      if (next.length) tone(fresh ? 300 : 440, .16, 2.2)
      else chime(392, 523, 784)
    }

    function improve(pad, order, cost, text) {
      const shortage = cost - session.run.game.gold
      if (shortage > 0) return refuse('Need ' + shortage + ' more credits')
      if (!command({ pad, ...order })) return
      const { run } = session
      const [x, y] = pads[pad]
      const { level } = run.game.towers[pad]
      if (level > 3) field.animate([{ kind: 'master', x, y, level }], run)
      else if (!run.paused) field.animate([{ kind: 'build', x, y }], run)
      flash(sites[pad], level > 3 ? '#ffd35c' : '#b6ff5c')
      say(text)
      settle(300)
      if (level > 3) chime(392, 523, 659, 784)
      else tone(440, .16, 2.2)
    }

    function master(pad, { level, cost, open, wave }) {
      const { unit } = session.run.game.towers[pad]
      const shortage = cost - session.run.game.gold
      if (!open) return refuse('Level ' + level + ' opens after the wave ' + wave + ' boss')
      if (shortage > 0) return refuse('Need ' + shortage + ' more credits')
      if (!command({ kind: 'upgrade', pad, id: unit })) return
      const [x, y] = pads[pad]
      field.animate([{ kind: 'master', x, y, level }], session.run)
      flash(sites[pad], '#ffd35c')
      say(Forces.units[unit].name + ' reached level ' + level)
      settle(400)
      chime(392, 523, 659, 784)
    }

    function merge(pad, from) {
      const [x, y] = pads[from]
      const { name } = Forces.units[session.run.game.towers[pad].unit]
      if (!command({ kind: 'merge', pad, from })) return
      select(pad)
      field.animate([{ kind: 'build', x: pads[pad][0], y: pads[pad][1] }], session.run)
      flash(sites[pad], '#b6ff5c')
      if (!reducedMotion.matches) {
        const mover = el('span', 'siege-mover', portrait(session.run.game.towers[pad]))
        const [left, top] = fit.view.point(x, y), [toLeft, toTop] = fit.view.point(...pads[pad])
        put(mover, x, y)
        at('pads').append(mover)
        mover.animate([{}, { translate: (toLeft - left) * fit.scale + 'px ' + (toTop - top) * fit.scale + 'px', opacity: .5 }],
          { duration: 360, easing: 'ease-in' }).onfinish = () => mover.remove()
      }
      say(name + ' platoon formed')
      settle(400)
      chime(330, 440, 660, 880)
    }

    function pickPartner(pad = selected) {
      if (pad === null || merging !== null || !Siege.partners(session.run, pad).length) return
      merging = pad
      stale = true
      tone(440, .1, 1.5)
    }

    function rebuild(ruin) {
      const { pad, target } = ruin
      const { bought } = replacement(ruin)
      if (!bought.length) return refuse('Need ' + (steppingStones(ruin)[0].cost - session.run.game.gold) + ' more credits')
      for (const { order } of bought) command({ pad, ...order })
      if (target) command({ kind: 'aim', pad, id: target })
      const [x, y] = pads[pad]
      if (!session.run.paused) field.animate([{ kind: 'build', x, y }], session.run)
      flash(sites[pad], '#b6ff5c')
      say(nameOf(session.run.game.towers[pad]) + ' ready')
      chime(330, 494, 659)
    }

    // Every purchase that led to a lost defender, and what stood there after each.
    function steppingStones({ unit, type, level, path }) {
      const { game } = session.run
      const late = price => Math.round(price * (1 - (game.tech.includes('alloy') ? rules.tech.alloy.discount : 0)))
      if (!unit) {
        const { evolveCost, masterCost } = rules.upgrades
        return Array.from({ length: level }, (_, i) => ({
          then: { type, level: i + 1, ...(i > 2 && { path }) },
          order: i === 0 ? { kind: 'build', id: type } : i === 3 ? { kind: 'evolve', path } : { kind: 'upgrade' },
          cost: i === 0 ? rules.towers[type].cost : i < 3 ? engine.stats({ type, level: i }, game).upgrade : late(i === 3 ? evolveCost : masterCost)
        }))
      }
      let last = null, reached = 3
      return SiegeAdvice.lineage(unit, level).map(id => {
        const elite = id === last
        last = id
        const then = { unit: id, type: Forces.units[id].type, level: elite ? ++reached : Forces.units[id].level }
        return { then, order: { kind: id === recruit ? 'build' : 'upgrade', id }, cost: elite ? late(Forces.price(id, reached)) : Forces.units[id].cost }
      })
    }

    // As far back up that road as the credits reach.
    function replacement(ruin) {
      const bought = []
      let cost = 0
      for (const step of steppingStones(ruin)) {
        if (cost + step.cost > session.run.game.gold) break
        cost += step.cost
        bought.push(step)
      }
      return { bought, cost }
    }

    function signContract() {
      if (!command({ kind: 'contract' })) return
      const { run } = session
      say(run.contract ? 'Contract accepted' : 'Contract dropped')
      if (run.contract) chime(294, 440)
      else tone(330, .12, .7)
    }

    function armNuke() {
      const { run } = session
      if (arming) {
        // A double tap is one decision, not two.
        if (performance.now() - arming.at > 350) detonate()
        return
      }
      if (!Siege.canNuke(run)) return refuse('No ships to hit yet')
      const resume = live()
      if (resume) command({ kind: 'pause' })
      select(null)
      arming = { at: performance.now(), resume }
      toast.until = 0
      tone(150, .3, .8)
    }

    function standDown() {
      if (!arming) return
      const { resume } = arming
      arming = null
      stale = true
      if (resume && session.run.paused) command({ kind: 'pause' })
      tone(330, .08, .7)
    }

    function detonate() {
      const { run } = session
      arming = null
      command({ kind: 'nuke' })
      if (run.paused) command({ kind: 'pause' })
    }

    // Opening a choice from a live fight holds the fight until it is made.
    function openChoice() {
      choosing = true
      if (live()) command({ kind: 'pause' })
      select(null)
      tone(440, .08, 1.5)
    }

    function chosen() {
      settle(400)
      const { run } = session
      if (!choosing || run.salvage || Siege.choices(run).length) return
      release()
    }

    function setAim(pad, id) {
      if (!command({ kind: 'aim', pad, id })) return
      const [name, target] = aims[id]
      say(name + '. Fires at ' + target)
      tone(520, .07, 1.2)
    }

    function sell(pad, { name, sell: value }) {
      if (!command({ kind: 'sell', pad })) return
      say(name + ' sold for ' + value + ' credits')
      flash(sites[pad], '#ffb02e')
      flash(at('gold'), '#ffb02e')
      tone(460, .12, .6)
    }

    function chooseSkill(id) {
      if (!command({ kind: 'skill', id })) return
      say(Forces.skills[id].name + ' chosen')
      chime(523, 659, 784)
      chosen()
    }

    function claimTech(id) {
      if (!command({ kind: 'tech', id })) return
      say(Forces.salvage[id].name + ' fitted')
      chime(392, 587, 880)
      chosen()
    }

    function launch(swarm) {
      const { game } = session.run
      if (!game.towers.some(Boolean)) {
        if (game.gold >= cheapest) return refuse('Build on a + first')
        if (session.canUndo()) return refuse('Undo a sale to keep a defender')
      }
      const offer = session.run.contract && Siege.contract(session.run)
      if (!command(swarm ? { kind: 'start', swarm: true } : { kind: 'start' })) return
      signed = offer ? offer.pay : null
      banked = game.gold
      holding = null
      select(null)
      leaks = new Map()
      choosing = warned = false
      chapter = shownTen = null
      quietSince = 0
      const boss = engine.fleet(game, game.wave).find(group => isBoss(group))
      const { name } = waveOf(game.wave)
      if (session.run.ufo) say('Bonus UFO on its way. Shoot it down for alien tech, or let it pass', { seconds: 4 })
      else say(boss ? bossName(boss, game.wave) + ' incoming' : 'Wave ' + game.wave + '. ' + onScreen(name))
      chime(...(boss ? [196, 147, 98] : [392, 523]))
    }

    function pause() {
      if (!command({ kind: 'pause' })) return
      toast.until = 0
      choosing = false
      tone(session.run.paused ? 330 : 440, .08, session.run.paused ? .7 : 1.5)
    }

    const weaponName = strike => strike?.air ? 'Air strike' : 'Barrage'

    function barrage() {
      if (command({ kind: 'barrage' })) return
      const { run } = session
      const { strike } = Siege.kit(run)
      if (run.queued) return say(weaponName(strike) + ' queued. Resume to fire')
      if (!strike) return refuse('Barrage unlocks at ' + firstStrike.name)
      const missing = strike.charge - run.charge
      refuse(missing > 0 ? plural(missing, 'more kill') + ' to charge' : shielded(run) ? 'Move in and strike' : 'No ships in reach. Walk closer')
    }

    function intercept() {
      if (!command({ kind: 'intercept' })) return
      say(session.run.intercept ? 'Defenders in reach fire at the UFO' : 'Back on the road')
      tone(session.run.intercept ? 620 : 410, .12)
    }

    function renew(text) {
      select(null)
      preview = arming = rescue = briefed = later = null
      choosing = away = false
      chapter = shownTen = null
      leaks = new Map()
      elapsed = slow = 0
      field.reset()
      say(text)
      chime(392, 523)
    }

    function retry(keep) {
      if (!session.retry({ keep })) return
      const wave = upcoming(session.run.game)
      renew(keep ? 'Your wave ' + wave + ' plan is back. Change anything' : 'Wave ' + wave + ' again, with your credits back')
    }

    function onward() {
      if (!command({ kind: 'endless' })) return
      away = false
      say('The fleet regroups. The last ' + encore + ' waves return, stronger each time', { seconds: 4 })
      chime(392, 523, 659)
    }

    const wayBack = () => SiegeAdvice.wayBack(session.past(), rules.lives)

    function goBack(wave) {
      if (session.back(wave)) renew('Back at wave ' + wave + ' with ' + plural(session.run.game.lives, 'shield'))
    }

    function restart() {
      session.reset()
      renew('New campaign')
    }

    function undo() {
      if (!session.undo()) return
      stale = true
      say('Last order undone')
      tone(490, .13, .68)
    }

    const firstStrike = Siege.ranks.find(rank => rank.strike)

    const shielded = run => run.game.enemies.find(enemy => enemy.barrier > 0)
    const unmoved = ({ hero }) => !hero.target && hero.x === post.x && hero.y === post.y
    // The first walk is the lesson the whole campaign rests on.
    const lesson = run => !seasoned && run.game.wave <= 1 && unmoved(run) && run.game.towers.some(Boolean)

    // The words for places describe the wide map. Held upright, what was above is on the right.
    const turned = [
      [/\bupper and lower\b/g, 'right and left'], [/\bupper\b/g, 'right'], [/\bUpper\b/g, 'Right'], [/\blower\b/g, 'left'], [/\bLower\b/g, 'Left'],
      [/\btop stretch\b/g, 'right-hand stretch'], [/\bfrom below\b/g, 'from the left'], [/\bBelow\b/g, 'on the Left'], [/\bbelow\b/g, 'on the left'],
      [/\babove\b/g, 'on the right'], [/\bhero up\b/g, 'hero right'], [/\bhero down\b/g, 'hero left'], [/\bhold the top\b/g, 'hold the right']
    ]
    const onScreen = text => fit.view.upright ? turned.reduce((words, [from, to]) => words.replace(from, to), text) : text

    // After two waves a trick is old news, and the wave's own story leads instead. Weak roads and bosses always lead.
    const heard = new Map()
    function familiar({ kind, title }, wave) {
      const waves = heard.get(title) || new Set()
      heard.set(title, waves.add(wave))
      return waves.size > 2 && !['lane', 'barrier', 'chief'].includes(kind)
    }

    // The one line the closed briefing shows.
    function headline(run) {
      const { game } = run
      if (ended()) return game.phase === 'won' ? place.name + ' is safe' : 'The base fell on wave ' + game.wave
      const lesson = coach(run)
      if (lesson && !(game.wave && weakRoad(run) !== undefined)) return lesson[0]
      const threat = SiegeAdvice.chief(run) || SiegeAdvice.threat(run)
      if (threat && !familiar(threat, upcoming(game))) return onScreen(threat.title)
      return upcoming(game) === rift.announce ? 'Next wave the rift opens' : onScreen(waveOf(upcoming(game)).name)
    }

    function coach(run) {
      const { game } = run
      const squads = game.towers.filter(Boolean)
      const boost = faster(Siege.kit(run).local) + ' times as fast.'
      if (lesson(run)) return ['Walk your hero here', 'Defenders inside the gold ring fire ' + boost, 'walk']
      if (game.wave === 0) {
        if (!squads.length) return ['Build your first defender', 'Tap the glowing + and pick a tower or Infantry. Any other + works too.']
        if (!Siege.rallied(run).length) return ['Walk to your ' + (squads[0].unit ? 'squad' : 'tower'), 'Tap the ground beside it. Defenders inside the gold ring fire ' + boost]
        if (!seasoned) return ['Follow the fight', 'That’s your job all game. Add or improve a defender, then start wave 1.']
      }
      if (game.wave === Forces.advanced && squads.some(tower => tower.unit && tower.level === 2 && !tower.platoon)) {
        return ['Advanced weapons are open', 'Tap a trained squad and spend your ' + rules.spoils[game.wave].gold + ' bonus credits.']
      }
      const cheapest = Math.min(...Forces.units[recruit].next.map(id => Forces.units[id].cost))
      if (game.wave && squads.length && game.gold >= cheapest && squads.every(tower => tower.unit === recruit)) {
        return ['Train a squad', 'Tap an Infantry squad and choose what it becomes.']
      }
      return null
    }

    function offer(node, cost, locked) {
      bind(({ game }) => {
        mark(node, 'aria-disabled', locked || cost > game.gold ? 'true' : null)
        node.disabled = settling()
      })
      return node
    }

    function card({ icon, name, cost, text, detail, locked, act }) {
      const node = button('siege-card', act)
      if (icon) node.append(el('span', 'siege-side', icon, ...(cost ? [price(cost)] : [])))
      node.append(el('span', 'siege-copy', el('b', '', name), detail), el('span', 'siege-text', text))
      return offer(node, cost, locked)
    }

    // A squad's own numbers. A site sold and refilled starts over.
    function record({ game, tally }, pad) {
      const row = tally[pad], tower = game.towers[pad]
      if (!row || !tower) return null
      return (tower.unit ? SiegeAdvice.lineage(tower.unit) : [tower.type, tower.path]).includes(row.unit) && row
    }

    function army({ game: { towers } }) {
      const row = el('div', 'siege-army')
      row.setAttribute('role', 'group')
      row.setAttribute('aria-label', 'Your defenders')
      row.toggleAttribute('data-crowded', towers.filter(Boolean).length > 4)
      for (const [pad, tower] of towers.entries()) {
        if (!tower) continue
        const part = el('span')
        const deeds = el('span'), unit = el('span')
        const chip = button('siege-chip', () => select(pad), portrait(tower),
          el('b', '', sortOf(tower).name), el('small', '', deeds, unit), el('span', 'siege-worth', part))
        chip.title = nameOf(tower)
        bind(run => {
          const rallied = Command.inRing(run, Siege.kit(run), pad)
          const best = Math.max(1, ...run.tally.map(row => row?.damage || 0))
          const row = record(run, pad), pinned = run.game.towers[pad]?.pin > 0
          fill(part, (row?.damage || 0) / best)
          write(deeds, pinned ? 'Pinned' : row?.kills || 0)
          write(unit, pinned ? '' : row?.kills === 1 ? ' kill' : ' kills')
          mark(chip, 'data-pinned', pinned ? '' : null)
          mark(chip, 'aria-label', siteLabel(run, pad, rallied))
          mark(chip, 'data-rallied', rallied ? '' : null)
          mark(chip, 'data-trainable', trainable(run, run.game.towers[pad]) ? '' : null)
        })
        row.append(offer(chip))
      }
      return row
    }

    // The five defenders an open site can take. Tap one and then a +, or drag it there.
    function shop() {
      const row = el('div', 'siege-shop', ...wares.map((id, i) => {
        const { name, cost } = wareOf(id)
        const node = button('siege-ware', () => {
          holding = holding === id ? null : id
          select(null)
          tone(390)
        }, wareIcon(id), el('b', '', name), price(cost))
        node.title = name + ' (' + (i + 1) + ')'
        node.dataset.ware = id
        carry(node, id)
        bind(() => mark(node, 'aria-pressed', holding === id))
        return offer(node, cost)
      }))
      row.setAttribute('role', 'group')
      row.setAttribute('aria-label', 'Build')
      return row
    }

    function carry(node, id) {
      let from = null, ghost = null
      node.onpointerdown = event => {
        if (!event.isPrimary || event.button || wareOf(id).cost > session.run.game.gold) return
        from = event
        node.setPointerCapture(event.pointerId)
      }
      node.onpointermove = event => {
        if (from?.pointerId !== event.pointerId) return
        if (!ghost) {
          if (Math.hypot(event.clientX - from.clientX, event.clientY - from.clientY) < 8) return
          ghost = el('span', 'siege-ghost', wareIcon(id))
          root.append(ghost)
          holding = id
          stale = true
        }
        ghost.style.translate = event.clientX + 'px ' + event.clientY + 'px'
      }
      const drop = event => {
        if (from?.pointerId !== event.pointerId) return
        const carried = ghost
        ghost?.remove()
        from = ghost = null
        if (!carried) return
        const pad = event.type === 'pointerup' ? siteAt(spot(event)) : null
        holding = null
        stale = true
        if (pad !== null && !session.run.game.towers[pad]) train(pad, id)
        node.addEventListener('click', click => click.stopImmediatePropagation(), { capture: true, once: true })
        setTimeout(() => node.replaceWith(node), 0)
      }
      node.onpointerup = node.onpointercancel = drop
    }

    function building(pad) {
      const { game } = session.run
      const group = el('div', 'siege-cards siege-units siege-wares', ...wares.map(id => {
        const { name, cost } = wareOf(id)
        const shot = engine.stats(Forces.units[id] ? { unit: id, type: 'dart', level: 1 } : { type: id, level: 1 }, game)
        const node = card({
          icon: wareIcon(id), name, cost, text: Forces.units[id] ? 'Trains into squads' : descriptions[id], act: () => train(pad, id),
          detail: facts(el('span', '', 'Damage ', el('strong', '', String(shot.damage))), el('span', '', el('strong', '', String(perSecond(shot, 1))), '/s'),
            el('span', 'siege-minor', 'Range ' + shot.range))
        })
        node.dataset.ware = id
        return node
      }))
      return group
    }

    // The next step of a Pulse, Cannon, Cryo or Tesla tower: a level, one of two evolutions, or the last level.
    function growing(run, pad) {
      const { game } = run
      const tower = game.towers[pad]
      const now = engine.stats(tower, game)
      const step = (then, name, cost, locked, act, text) => {
        const shot = engine.stats(then, game)
        const node = card({
          icon: portrait(then), name, cost, locked: !!locked, act, text: locked || text || '',
          detail: facts(...[now.damage !== shot.damage && change('Damage', now.damage, shot.damage), now.interval !== shot.interval && change('', perSecond(now, 1), perSecond(shot, 1) + '/s'),
            now.range !== shot.range && change('Range', now.range, shot.range)].filter(Boolean))
        })
        if (then.level > 3) {
          node.classList.add('siege-elite')
          node.dataset.level = then.level
        }
        return node
      }
      const cards = el('div', 'siege-cards')
      const { level, type } = tower
      const elite = Siege.elite(run, pad)
      const locked = elite && !elite.open ? 'Opens after the wave ' + elite.wave + ' boss.' : ''
      if (level === 3) {
        for (const path of Object.keys(rules.evolutions[type])) {
          const then = { ...tower, level: 4, path }
          const shot = engine.stats(then, game)
          cards.append(step(then, shot.name, elite.cost, locked, () => locked ? refuse(locked.slice(0, -1)) :
            improve(pad, { kind: 'evolve', path }, elite.cost, shot.name + ' online'), pathTip(path, shot)))
        }
      } else if (level < 5) {
        const cost = elite?.cost ?? now.upgrade
        cards.append(step({ ...tower, level: level + 1 }, 'Level ' + (level + 1), cost, locked, () => locked ? refuse(locked.slice(0, -1)) :
          improve(pad, { kind: 'upgrade' }, cost, sortOf(tower).name + ' level ' + (level + 1))))
      } else return el('div', 'siege-mastered', facts(...traits(now)), el('p', '', pathTip(tower.path, now)))
      return cards
    }

    function training(pad, ids) {
      const { game } = session.run
      const now = game.towers[pad] && engine.stats(game.towers[pad], game)
      const group = el('div', 'siege-cards siege-units', ...ids.map(id => {
        const { name, cost, text, type, level, next } = Forces.units[id]
        const locked = !next.length && !advanced()
        const shot = engine.stats({ unit: id, type, level }, game)
        const before = el('span', 'siege-was'), after = el('strong')
        bind(run => {
          const boost = Command.boost(run, Siege.kit(run), pad)
          write(before, now ? perSecond(now, boost) + ' → ' : '')
          write(after, perSecond(shot, boost))
        })
        return card({
          icon: SiegeArt.icon(id), name, cost, text, locked, act: () => train(pad, id),
          detail: facts(...(locked ? [el('span', 'siege-lock', 'Opens after wave ' + Forces.advanced)] : []),
            now ? change('Damage', now.damage, shot.damage) : el('span', '', 'Damage ' + shot.damage),
            el('span', '', before, after, '/s'), el('span', 'siege-minor', 'Range ' + shot.range), ...traits(shot))
        })
      }))
      group.toggleAttribute('data-many', ids.length > 2)
      return group
    }

    // The next level of an advanced weapon, or the boss that stands in its way.
    function eliteCard(run, pad) {
      const elite = Siege.elite(run, pad)
      const { level, cost, open, wave } = elite
      const { game } = run
      const tower = game.towers[pad]
      const now = engine.stats(tower, game), then = engine.stats({ ...tower, level }, game)
      const before = el('span', 'siege-was'), after = el('strong')
      bind(now2 => {
        const boost = Command.boost(now2, Siege.kit(now2), pad)
        write(before, perSecond(now, boost) + ' → ')
        write(after, perSecond(then, boost))
      })
      const gains = [now.damage !== then.damage && change('Damage', now.damage, then.damage), now.range !== then.range && change('Range', now.range, then.range)].filter(Boolean)
      const boss = engine.fleet(game, wave).find(group => isBoss(group))
      const node = card({
        icon: SiegeArt.icon(tower.unit, { level }), name: 'Level ' + level, cost, locked: !open, act: () => master(pad, elite),
        text: open ? '' : 'Destroy the ' + (boss ? bossName(boss, wave) : 'boss') + ' on wave ' + wave + ' to open this.',
        detail: facts(...gains, el('span', '', before, after, '/s'))
      })
      node.classList.add('siege-elite')
      node.dataset.level = level
      return node
    }

    function decision(title, text, cards) {
      return el('section', 'siege-decision', el('h2', '', title), el('p', '', text), el('div', 'siege-cards', ...cards))
    }

    function upgraded({ game }, id) {
      const shot = (tower, tech) => JSON.stringify(engine.stats(tower, { ...game, tech }))
      const squads = game.towers.filter(Boolean)
      const better = squads.filter(tower => shot(tower, game.tech) !== shot(tower, [...game.tech, id]))
      if (id === 'repair') return el('span', '', 'Gives back ' + plural(Siege.repairs(session.run), 'shield') + ' now')
      // The other upgrades work without changing a squad's own numbers.
      if (!['split', 'winter', 'scope'].includes(id)) return ''
      return el('span', '', 'Improves ' + better.length + ' of ' + plural(squads.length, 'defender'))
    }

    function decisions(run) {
      const list = []
      const skills = Siege.choices(run)
      if (run.salvage) {
        list.push(decision('Choose an upgrade', 'It lasts the whole campaign, for towers and squads alike. Choose now or later.',
          Siege.salvageChoices(run).map(id =>
            card({ ...Forces.salvage[id], icon: techIcon(id), detail: facts(upgraded(run, id)), act: () => claimTech(id) }))))
      }
      if (skills.length) {
        const rank = Siege.ranks.find(r => r.choice === run.skills.length)
        const now = Siege.kit(run)
        list.push(decision(rank.name + '. ' + rank.perk, 'It lasts the whole campaign. Choose now or later.',
          skills.map(id => {
            const then = Siege.outfit(run, [...run.skills, id])
            const changes = gains.filter(([key]) => now[key] !== then[key])
              .map(([key, label, show]) => change(label, show(now[key]), show(then[key])))
            const { name, text } = Forces.skills[id]
            return card({ name, text, detail: facts(...changes), act: () => chooseSkill(id) })
          })))
      }
      return list
    }

    const flyover = number => number in Forces.flyover.waves

    function rail({ game }) {
      const now = upcoming(game)
      const tens = Array.from({ length: Math.ceil(Math.max(lastWave, now) / 10) }, (_, i) => i)
      const ten = shownTen ?? Math.floor((now - 1) / 10)
      const groups = el('div', 'siege-tens', ...tens.map(i => {
        const node = button('', () => {
          shownTen = i
          stale = true
        }, (i * 10 + 1) + '–' + (i + 1) * 10)
        mark(node, 'aria-pressed', i === ten)
        node.toggleAttribute('data-done', (i + 1) * 10 < now)
        return node
      }))
      groups.setAttribute('role', 'group')
      groups.setAttribute('aria-label', 'Waves')
      const stops = el('ol', '', ...Array.from({ length: 10 }, (_, i) => {
        const number = ten * 10 + i + 1
        const { name } = waveOf(number)
        const boss = engine.fleet(game, number).find(group => isBoss(group))
        const stop = el('li', '', boss ? picture(Art[boss.type]) : flyover(number) ? SiegeArt.icon('ufo') : String(number))
        stop.title = 'Wave ' + number + '. ' + name
        stop.toggleAttribute('data-done', number < now)
        if (number === now) stop.setAttribute('aria-current', 'step')
        return stop
      }))
      return el('section', 'siege-rail', groups, stops)
    }

    // While a fight runs, each choice is one line that holds the fight and opens it.
    function prompts(run) {
      const rank = Siege.choices(run).length && Siege.ranks.find(r => r.choice === run.skills.length)
      return [run.salvage && 'Choose an upgrade', rank && rank.name + '. ' + rank.perk].filter(Boolean)
        .map(text => button('siege-prompt', openChoice, text))
    }

    const standing = run => run.ruins.filter(({ pad }) => !run.game.towers[pad])

    function repairs(run) {
      const lost = standing(run)
      if (!lost.length) return []
      return [el('section', 'siege-rebuild', el('h2', '', 'Rebuild'), el('div', 'siege-cards', ...lost.map(ruin => {
        const { bought, cost } = replacement(ruin)
        const [first] = steppingStones(ruin)
        const { then } = bought.at(-1) || first
        const name = nameOf(then), full = nameOf({ ...ruin, platoon: false })
        const node = button('siege-card', () => rebuild(ruin), el('span', 'siege-side', portrait(then)),
          el('span', 'siege-copy', el('b', '', name), price(cost || first.cost)),
          el('span', 'siege-text', name === full ? 'Back on site ' + (ruin.pad + 1) + '.' : 'A start on your ' + full + ' at site ' + (ruin.pad + 1) + '.'))
        return offer(node, cost || first.cost)
      })))]
    }

    const payment = ({ kind, amount }) => ({ upgrade: 'an upgrade', gold: amount + ' credits', shields: 'up to ' + amount + ' lost shields' })[kind]

    function contractCard(run) {
      const deal = Siege.contract(run)
      if (!deal) return []
      const { name, text, ships, pay, load } = deal
      const node = button('siege-tool', signContract, run.contract ? 'Drop it' : 'Accept')
      mark(node, 'aria-pressed', run.contract)
      bind(() => { node.disabled = settling() })
      const section = el('section', 'siege-contract',
        el('div', '', el('h2', '', 'Contract. ' + onScreen(name)),
          el('p', '', ...[...new Set(ships.map(({ type }) => type))].map(type => picture(Art[type])), onScreen(text) + ' The wave gets ' + faster(1 + load) + ' times as tough. Clearing it earns ', el('b', '', payment(pay)), '.')), node)
      section.toggleAttribute('data-accepted', run.contract)
      return [section]
    }

    // The moment after a great boss falls: what opened, and what comes next.
    function reward({ game }) {
      const boss = engine.fleet(game, chapter).find(group => isBoss(group))
      const level = { [evolveAfter]: 4, [masterAfter]: 5 }[chapter]
      const { gold, repair } = rules.spoils[chapter]
      const [title, text] = {
        4: ['Level 4 is open', 'Tap a level 3 tower to evolve it, or an advanced squad to strengthen it.'],
        5: ['Level 5 is open', 'The last level, for towers and advanced squads.']
      }[level] || ['Advanced squads are open', 'Tap a trained squad to give it one of ten weapons. You also earned a nuke.']
      return el('section', 'siege-chapter', picture(Art[boss.type]), el('h2', '', bossName(boss, chapter) + ' destroyed'),
        el('p', '', place.name + ' has held for ' + chapter + ' waves.'),
        el('ul', '',
          el('li', '', SiegeArt.icon('minigun', { level }), el('span', '', el('b', '', title), text)),
          ...(gold || repair ? [el('li', '', picture(gold ? Art.coin : Art.heart), el('span', '', el('b', '', gold ? gold + ' bonus credits' : 'Shields repaired'),
            repair ? percent(repair) + ' of the shields you had lost are back.' : 'Spend them before the next wave.'))] : []),
          el('li', '', el('i', 'siege-next-ten', String(chapter + 1)), el('span', '', el('b', '', onScreen(waveOf(chapter + 1).name)), onScreen(waveOf(chapter + 1).text)))))
    }

    function threatCard({ type, title, text }) {
      return el('section', 'siege-warning', picture(Art[type]), el('div', '', el('h3', '', onScreen(title)), el('p', '', onScreen(text))))
    }

    function forecast(run) {
      if (upcoming(run.game) !== rift.announce) return []
      return [el('section', 'siege-warning siege-forecast', glyph('rift'), el('div', '', el('h3', '', 'Next wave the rift opens'),
        el('p', '', 'Some ships will land at the green crack in the road, past your front line.')))]
    }

    // Three stars for a map, two of which outlast any one wave.
    const aspirations = {
      clear: () => 'Clear all ' + lastWave + ' waves',
      shields: () => 'Keep every shield',
      swarms: count => 'Win ' + count + ' Swarm bonuses',
      shot: count => 'Destroy ' + count + ' ships in one shot',
      strikes: count => 'Land ' + count + ' orbital strikes'
    }

    function starCard(run) {
      return el('section', 'siege-goals', el('h3', '', 'Stars for ' + place.name), el('ul', '', ...Siege.goals(run).map(({ id, count, progress, done }) => {
        const item = el('li', '', glyph('star'), el('span', '', aspirations[id](count)), ...(count > 1 && !done ? [el('b', '', progress + '/' + count)] : []))
        item.toggleAttribute('data-done', !!done)
        return item
      })))
    }

    // Every boss on the way and what beating it opens.
    function route({ game }) {
      const rewards = { 5: 'Advanced squads and a nuke', 10: 'Mini-boss', 15: 'Mini-boss. A nuke', 25: 'Mini-boss. A nuke', [evolveAfter]: 'Evolutions and level 4', [masterAfter]: 'Level 5', [lastWave]: 'Victory' }
      return el('section', 'siege-route', el('h3', '', 'Bosses ahead'), el('ol', '', ...Object.entries(rewards).flatMap(([number, text]) => {
        const boss = engine.fleet(game, Number(number)).find(group => isBoss(group))
        if (!boss) return []
        const stop = el('li', '', picture(Art[boss.type]), el('span', '', el('b', '', bossName(boss, Number(number))), 'Wave ' + number + '. ' + text))
        stop.toggleAttribute('data-done', game.wave >= Number(number))
        return stop
      })))
    }

    function owned({ game }) {
      return game.tech.length ? [el('section', 'siege-loot', el('h3', '', 'Your upgrades'), ...game.tech.map(id =>
        el('p', '', techIcon(id), el('span', '', el('b', '', Forces.salvage[id].name), Forces.salvage[id].text))))] : []
    }

    function outlook(run) {
      const { game } = run
      const number = upcoming(game)
      const wave = waveOf(number)
      const lesson = coach(run)
      // The opening lessons stand alone. Later ones never replace the warning about the coming wave.
      const threat = !(lesson && !game.wave) && SiegeAdvice.threat(run)
      const chief = SiegeAdvice.chief(run)
      const threats = [...(threat ? [threat] : []), ...(chief && threat?.kind !== 'chief' ? [chief] : [])]
      const special = flyover(number) || !threat || familiar(threat, number)
      const [title, text, art] = lesson || ['Wave ' + number + '. ' + onScreen(wave.name), special ? onScreen(wave.text) : '']
      briefed = { title, text, threats }
      const section = el('section', 'siege-brief', el('h2', '', ...(art ? [glyph(art)] : []), title), ...(text ? [el('p', '', text)] : []),
        ...threats.map(threatCard))
      return section
    }

    // Tall panels keep the threat where it stood while planning.
    function reminder({ game }) {
      return game.phase === 'running' && briefed ? [el('section', 'siege-brief siege-kept', el('h2', '', briefed.title), ...(briefed.text ? [el('p', '', briefed.text)] : []), ...briefed.threats.map(threatCard))] : []
    }

    function lastWord({ game: { phase } }, row) {
      return (phase === 'running' ? 'This wave: ' : 'Last wave: ') + row.damage + ' damage, ' + plural(row.kills, 'kill')
    }

    function heroCard(run) {
      const rank = Siege.ranks[run.rank], next = Siege.ranks[run.rank + 1]
      const medal = el('span', 'siege-medal', SiegeArt.icon('hero'))
      const progress = el('span', 'siege-merit'), rally = el('p', 'siege-rally')
      bind(now => {
        const squads = Siege.rallied(now).length
        const kit = Siege.kit(now)
        write(progress, next ? now.merit + ' of ' + next.merit + ' merit' : 'Top rank')
        medal.style.setProperty('--merit', percent(next ? (now.merit - rank.merit) / (next.merit - rank.merit) : 1))
        write(rally, squads ? plural(squads, 'defender') + ' in your ring ' + (squads === 1 ? 'fires ' : 'fire ') + faster(kit.local) + ' times as fast' + (Siege.combined(now) ? ', tower and squad together' : '')
          : now.game.towers.some(Boolean) ? 'Nobody in your ring. Tap the ground beside a defender.' : 'Nobody in your ring yet.')
        mark(rally, 'data-active', squads ? '' : null)
      })
      const section = el('section', 'siege-hero', medal, el('div', '', el('h3', '', rank.name, progress), rally))
      if (next) section.append(el('p', 'siege-next', next.name + ' at ' + next.merit + ' merit. ' + next.perk + '.'))
      return section
    }

    // A boss met early costs fewer shields than its full-grown self.
    const tollOf = type => engine.fleet(session.run.game, upcoming(session.run.game)).find(group => group.type === type)?.toll ?? rules.enemies[type].lives

    function manifest() {
      return el('ul', 'siege-manifest', ...[...ships.keys()].map(type => {
        const count = el('b')
        bind(() => write(count, shipName(type) + ' ×' + ships.get(type)))
        return el('li', '', picture(Art[type]), el('span', '', count, quirk(type)),
          el('span', 'siege-cost', '−' + tollOf(type), picture(Art.heart)))
      }))
    }

    function closeButton() {
      const node = button('siege-close', dismiss, glyph('close'))
      node.setAttribute('aria-label', 'Close')
      return node
    }

    const heading = text => fit.fixed ? [] : [el('div', 'siege-head siege-top', el('h2', '', text), closeButton())]

    function summon(pad) {
      let covered = false
      const node = button('siege-tool siege-summon', () => covered || walk(...beside(pad)))
      bind(run => {
        covered = Command.inRing(run, Siege.kit(run), pad, destination(run))
        write(node, !covered ? 'Send hero here' : !run.hero.target ? 'In your ring' : run.paused ? 'Move queued' : 'Hero on the way')
        mark(node, 'aria-disabled', covered ? 'true' : null)
      })
      return node
    }

    function aimControls(pad) {
      const current = () => session.run.game.towers[pad]?.target || 'first'
      const order = engine.priorities
      const label = el('b')
      const cycle = button('siege-cycle', () => setAim(pad, order[(order.indexOf(current()) + 1) % order.length]), el('span', '', 'Aim'), label)
      const segments = order.map(id => {
        const node = button('', () => setAim(pad, id), aims[id][0])
        node.title = 'Fire at ' + aims[id][1]
        bind(() => mark(node, 'aria-pressed', current() === id))
        return node
      })
      bind(() => write(label, aims[current()][0]))
      const group = el('div', 'siege-aim', el('span', '', 'Aim at'), ...segments)
      group.setAttribute('role', 'group')
      group.setAttribute('aria-label', 'Target priority')
      return { cycle, group }
    }

    // Who stands here, what it does now, how it aims and what it did last wave.
    function nameplate(run, pad, shot) {
      const tower = run.game.towers[pad]
      const rate = el('span', 'siege-rate')
      const { cycle, group } = aimControls(pad)
      const worth = el('p', 'siege-record')
      bind(now => {
        const boost = Command.boost(now, Siege.kit(now), pad)
        const row = record(now, pad)
        write(rate, perSecond(shot, boost) + '/s' + (boost > 1 ? ' ' + times(boost) : ''))
        mark(rate, 'data-active', boost > 1 ? '' : null)
        write(worth, row ? lastWord(now, row) : '')
      })
      return [el('div', 'siege-head siege-squad', portrait(tower), el('h2', '', nameOf(tower)),
        el('p', '', el('span', '', 'Damage ' + shot.damage), rate, el('span', 'siege-minor', 'Range ' + shot.range)), cycle, closeButton()), worth, group]
    }

    function sale(pad, shot) {
      let sure = false
      const text = el('span', '', 'Sell')
      return button('siege-tool', () => {
        if (session.run.game.phase !== 'running' || sure) return sell(pad, shot)
        sure = true
        write(text, 'Tap again to sell')
      }, text, price(shot.sell))
    }

    const armyKey = ({ game }) => game.towers.map(tower => tower && (tower.unit || tower.path || tower.type) + tower.level + (tower.platoon ? '+' : ''))
    const ruinKey = run => standing(run).map(ruin => [ruin.pad, replacement(ruin).bought.length])

    function orders(run) {
      return [...heading('Wave ' + run.game.wave), rail(run), shop(), army(run), ...repairs(run), ...decisions(run), heroCard(run), ...reminder(run), ...owned(run)]
    }

    const views = {
      command: {
        key: run => [run.game.wave, shownTen, chapter, run.rank, Siege.choices(run), run.salvage, run.contract, run.game.tech, coach(run), armyKey(run), ruinKey(run),
          [...ships.keys()]],
        draw: run => [
          ...(chapter ? [reward(run)] : []), ...heading('Briefing'), rail(run), shop(), army(run), ...repairs(run), ...decisions(run), outlook(run), ...contractCard(run), ...forecast(run), heroCard(run), ...owned(run), manifest(), route(run), starCard(run)
        ]
      },
      orders: {
        key: run => [shownTen, run.rank, Siege.choices(run), run.salvage, run.game.tech, armyKey(run), ruinKey(run)],
        draw: orders
      },
      battle: {
        key: run => [shownTen, run.rank, Siege.choices(run), run.salvage, armyKey(run), ruinKey(run), lesson(run), run.game.tech],
        draw(run) {
          const [title, text, art] = lesson(run) ? coach(run) : []
          return [...heading('Wave ' + run.game.wave), rail(run), shop(), army(run), ...repairs(run), ...prompts(run),
            ...(title ? [el('section', 'siege-brief', el('h2', '', glyph(art), title), el('p', '', text))] : []), heroCard(run), ...reminder(run), ...owned(run)]
        }
      },
      chapter: {
        key: () => [chapter],
        draw: run => [closeButton(), reward(run), el('div', 'siege-tray', button('siege-tool siege-onward', dismiss, 'Plan wave ' + upcoming(run.game)))]
      },
      choice: {
        key: run => [Siege.choices(run), run.salvage, run.game.tech],
        draw(run) {
          const [first, ...rest] = decisions(run)
          const head = el('div', 'siege-head', first.firstChild, closeButton())
          first.prepend(head)
          return [first, ...rest]
        }
      },
      nuke: {
        key: run => [Siege.doomed(run)],
        draw(run) {
          const lost = Siege.doomed(run)
          const { bossDamage } = Forces.nuke
          return [el('section', 'siege-fallout', el('h2', '', 'Nuke every ship on the road?'),
            el('p', '', 'Bosses survive, minus their barrier and ' + percent(bossDamage) + ' of their hull. ' + (run.nukes > 1 ? 'You hold two.' : 'It is the only one you hold.')),
            ...(lost.length ? [el('p', '', el('b', '', (lost.length === 1 ? 'You lose this defender' : 'You lose these ' + lost.length + ' defenders') + ' and get ' + Siege.refund(run) + ' credits to rebuild.'))] : []),
            el('div', 'siege-roster', ...lost.map(pad => el('span', '', portrait(run.game.towers[pad]), nameOf(run.game.towers[pad])))))]
        }
      },
      platoon: {
        key: run => [merging, Siege.partners(run, merging)],
        draw(run) {
          const pad = merging
          const tower = run.game.towers[pad]
          const { name, next } = Forces.units[tower.unit]
          const now = engine.stats(tower, run.game), then = engine.stats({ ...tower, platoon: true }, run.game)
          return [
            el('div', 'siege-head', el('h2', '', 'Tap a glowing ' + name), closeButton()),
            el('section', 'siege-pact', portrait({ ...tower, platoon: true }), el('div', '',
              facts(change('Damage', now.damage, then.damage)),
              el('p', '', 'They move in here and fire as one. Their site empties, and you give up ' + next.map(id => Forces.units[id].name).join(' or ') + ' for good.'))),
            el('div', 'siege-tray', ...Siege.partners(run, pad).map(from => button('siege-tool siege-partner', () => merge(pad, from), 'Take site ' + (from + 1))))
          ]
        }
      },
      site: {
        key: run => [selected, run.game.tech],
        draw() {
          return [
            el('div', 'siege-head', el('h2', '', 'Build here'), closeButton()), building(selected), el('div', 'siege-tray', summon(selected))
          ]
        }
      },
      squad: {
        key: run => [selected, armyKey(run)[selected], Siege.elite(run, selected)?.open, advanced(), run.game.tech, run.game.phase, Siege.partners(run, selected)],
        draw(run) {
          const pad = selected
          const tower = run.game.towers[pad]
          const shot = engine.stats(tower, run.game)
          const { next } = shot
          const join = Siege.partners(run, pad).length ? [button('siege-tool siege-join', () => pickPartner(pad), 'Form platoon')] : []
          return [
            ...nameplate(run, pad, shot),
            ...(Siege.elite(run, pad) ? [eliteCard(run, pad)] : []),
            next.length ? training(pad, next)
              : el('div', 'siege-mastered', facts(...traits(shot)), el('p', '', tower.platoon ? 'Two squads firing as one. A platoon can’t take an advanced weapon.' : shot.text)),
            el('div', 'siege-tray', summon(pad), ...join, sale(pad, shot))
          ]
        }
      },
      tower: {
        key: run => [selected, armyKey(run)[selected], Siege.elite(run, selected)?.open, run.game.tech, run.game.phase],
        draw(run) {
          const pad = selected
          const shot = engine.stats(run.game.towers[pad], run.game)
          return [...nameplate(run, pad, shot), growing(run, pad), el('div', 'siege-tray', summon(pad), sale(pad, shot))]
        }
      },
      lost: {
        key: run => [run.game.wave],
        draw(run) {
          const { game } = run
          const rows = run.tally.map((row, pad) => row && { ...row, pad }).filter(row => row?.damage)
          const advice = SiegeAdvice.counter(run, leaks, banked)
          const best = rows.length && rows.reduce((a, b) => b.damage > a.damage ? b : a)
          return [
            ...(fit.fixed ? [] : [closeButton()]),
            el('section', 'siege-result', el('h2', '', 'The base fell on wave ' + game.wave)),
            el('ul', 'siege-leaks', ...[...leaks].map(([type, count]) => el('li', '', picture(Art[type]), el('b', '', '×' + count),
              el('span', 'siege-sr', shipName(type) + ' got through'), el('span', 'siege-cost', '−' + count * tollOf(type), picture(Art.heart))))),
            el('section', 'siege-counter', el('h3', '', 'Try this'), el('p', '', onScreen(advice)),
              ...(run.nukes ? [el('p', '', 'You still held ' + (run.nukes > 1 ? 'two nukes' : 'a nuke') + '. One clears the road when the base is close to falling.')]
                : banked >= idleCredits && !/credits/.test(advice) ? [el('p', '', 'You also started this wave with ' + banked + ' credits unspent.')] : [])),
            ...(best ? [el('p', 'siege-best', credited(best.unit).icon, el('span', '', el('b', '', 'Best defender: ' + credited(best.unit).name),
              best.damage + ' damage, ' + plural(best.kills, 'kill')))] : []),
            verdicts(), el('div', 'siege-tray', button('siege-tool', shareResult, 'Share result'))
          ]
        }
      },
      won: {
        key: () => [],
        draw(run) {
          const { game } = run
          const best = SiegeSave.record(mode, storage, map)
          const now = Siege.medals(run)
          const next = SiegeAdvice.goal(run, [...best.medals, ...now.filter(({ state }) => state === 'earned').map(({ id }) => id)])
          const fresh = id => now.some(medal => medal.id === id && medal.state === 'earned')
          return [
            ...(fit.fixed ? [] : [closeButton()]),
            el('section', 'siege-result siege-victory',
              el('div', 'siege-roster', SiegeArt.icon('hero'), ...game.towers.filter(Boolean).map(portrait)),
              el('h2', '', place.name + ' is safe'),
              el('p', '', game.lives + ' of ' + rules.lives + ' shields left on ' + Forces.modes[mode].name + '. ' +
                (best.shields > game.lives ? 'Your best is ' + best.shields + '.' : 'That’s your best.'))),
            medals(id => fresh(id) ? 'earned' : best.medals.includes(id) ? 'kept' : 'open'),
            el('p', 'siege-goal', next ? next.text : mode === 'veteran' ? 'Every medal is yours here. Try another map.' : 'Every medal is yours. Veteran is waiting.'),
            el('div', 'siege-tray', button('siege-tool', () => openMenu('maps'), 'Choose a map'), button('siege-tool', shareResult, 'Share result')),
            verdicts()
          ]
        }
      }
    }

    function verdicts(chosen, act = verdict => openMenu('feedback', verdict)) {
      const row = el('div', 'siege-verdicts', ...SiegeShare.verdicts.map(verdict => {
        const node = button('', () => act(verdict), verdict)
        if (chosen !== undefined) mark(node, 'aria-pressed', verdict === chosen)
        return node
      }))
      return chosen === undefined ? el('section', 'siege-ask', el('h3', '', 'How was it? Tell the makers'), row) : row
    }

    function shareResult() {
      const { run } = session
      const message = {
        text: SiegeShare.result({ mode, map, won: run.game.phase === 'won', shields: run.game.lives, wave: run.game.wave, medals: Siege.medals(run) }),
        url: SiegeShare.link(mode, null, map)
      }
      const show = () => openMenu('result', message)
      if (navigator.share) Invite.send(message, show)
      else show()
    }

    function showPanel(run) {
      const open = opened(run)
      if (open !== shown) {
        shown = open
        panelKey = null
        mark(panel, 'data-closed', open ? null : '')
        // The old orders stay readable while the sheet slides away, then nothing can press them.
        if (!open) setTimeout(() => shown || panel.replaceChildren(), 240)
      }
      if (shown) drawPanel(run)
      reveal(run)
    }

    // Slides the map aside when the open panel would cover what the player is working on. Everything it uncovers lies behind the panel.
    function reveal(run) {
      const name = scene(run)
      const focus = !shown || fit.fixed ? [] : name === 'nuke' ? Siege.doomed(run) : merging !== null ? [merging, ...Siege.partners(run, merging)]
        : selected !== null ? [selected] : []
      let across = 0, up = 0
      if (focus.length) {
        const spots = focus.map(pad => fit.view.point(...pads[pad]))
        // How far to move so the last spot clears the panel, short of pushing the first one off the far edge.
        const slide = (axis, edge, room, cover) => {
          const places = spots.map(spot => edge + spot[axis] * fit.scale)
          return Math.max(0, Math.min(Math.max(...places) + 66 * fit.scale - (room - cover), cover, Math.min(...places) - 56 * fit.scale))
        }
        if (fit.docked) across = slide(0, fit.left, fit.room.width, panel.offsetWidth)
        else up = slide(1, fit.top, fit.room.height, panel.offsetHeight + parseFloat(getComputedStyle(panel).bottom) - at('dock').offsetHeight)
      }
      world.style.translate = -Math.round(across) + 'px ' + -Math.round(up) + 'px'
    }

    function drawPanel(run) {
      const name = scene(run)
      const key = JSON.stringify([name, ...views[name].key(run)])
      if (key !== panelKey) {
        const focused = panel.contains(document.activeElement)
        const place = name + selected
        updates = []
        panel.replaceChildren(...views[name].draw(run))
        if (place !== panelPlace) panel.scrollTop = 0
        if (focused) panel.focus({ preventScroll: true })
        panelKey = key
        panelPlace = place
      }
      for (const update of updates) update(run)
    }

    function countShips(run) {
      const { game } = run
      const wave = engine.fleet(game, upcoming(game))
      const counts = new Map(wave.map(({ type }) => [type, 0]))
      const extra = run.contract && Siege.contract(run)?.ships || []
      for (const { type, count = 1 } of game.phase === 'ready' ? [...wave, ...extra] : [...game.enemies, ...game.queue]) {
        counts.set(type, (counts.get(type) || 0) + count)
      }
      return counts
    }

    const cells = new Map()

    function showFleet({ game }) {
      const key = game.wave + game.phase + [...ships.keys()]
      if (key !== fleetKey) {
        fleetKey = key
        cells.clear()
        at('fleet').replaceChildren(...[...ships.keys()].map(type => {
          const count = el('b')
          const cell = el('span', '', picture(Art[type]), count)
          cell.title = shipName(type)
          cells.set(type, { cell, count })
          return cell
        }))
      }
      let total = 0
      for (const [type, number] of ships) {
        const { cell, count } = cells.get(type)
        write(count, number)
        mark(cell, 'data-gone', number ? null : '')
        total += number
      }
      write(at('left'), game.phase === 'ready' ? 'Next' : total + ' left')
    }

    function findThreat(run) {
      const { game, ufo } = run
      const boss = game.enemies.find(enemy => isBoss(enemy))
      if (boss) {
        const { barrier = 1, barriers = 1 } = boss.chief ? rules.chiefs[boss.chief] : rules.enemies[boss.type]
        return {
          key: boss.type + boss.chief + boss.phases, art: Art[boss.type], name: shipName(boss.type, boss.chief), hp: boss.hp, maxHp: boss.maxHp,
          barrier: boss.barrier || 0, barrierMax: barrier,
          stops: Array.from({ length: boss.phases || 0 }, (_, i) => (i + 1) / (barriers + 1))
        }
      }
      return airborne(run) ? { key: 'ufo', name: 'Bonus UFO', hp: ufo.hp, maxHp: ufo.maxHp, barrier: 0, barrierMax: 1, stops: [] } : null
    }

    function showThreat(run) {
      const danger = findThreat(run)
      threat.hidden = !danger
      mark(at('strip'), 'data-show', !danger ? 'fleet' : danger.key === 'ufo' ? 'ufo' : 'boss')
      if (!danger) return
      if (threatKey !== danger.key) {
        threatKey = danger.key
        threat.querySelector('i').replaceChildren(danger.art ? picture(danger.art) : SiegeArt.icon('ufo'))
        write(threat.querySelector('b'), danger.name)
        at('stops').replaceChildren(...danger.stops.map(part => {
          const stop = el('i')
          stop.style.left = part * 100 + '%'
          return stop
        }))
      }
      fill(at('hull'), danger.hp / danger.maxHp)
      fill(at('barrier'), danger.barrier / danger.barrierMax)
      write(at('health'), danger.barrier ? 'Barrier ' + danger.barrier : Math.ceil(danger.hp))
      mark(threat, 'data-shielded', danger.barrier ? '' : null)
    }

    const open = button('siege-open', brief, glyph('open'))
    const deal = button('siege-deal', brief)
    const callText = el('b'), callNote = el('small')
    const call = button('siege-call', () => answer(), callText, ' ', callNote)
    at('strip').append(open, deal, call)

    function showLine(run) {
      const planning = run.game.phase !== 'running'
      const text = planning ? headline(run) : 'Wave ' + run.game.wave
      mark(at('strip'), 'data-alarm', planning && !ended() && weakRoad(run) !== undefined && !(coach(run) && !run.game.wave) ? '' : null)
      write(at('line'), text)
      mark(open, 'aria-label', 'Briefing. ' + text)
      mark(open, 'aria-expanded', ended() ? !away : briefing)
      deal.hidden = !Siege.contract(run)
      write(deal, run.contract ? 'Contract on' : 'Contract')
      mark(deal, 'data-accepted', run.contract ? '' : null)
    }

    function showCall(run) {
      const flying = airborne(run)
      const name = scene(run)
      const waiting = !ended() && !arming && (fit.fixed ? !overview(run) : name !== 'choice') &&
        (run.salvage ? 'Choose an upgrade' : Siege.choices(run).length && Siege.ranks.find(r => r.choice === run.skills.length).perk)
      const lost = !fit.fixed && !flying && !waiting && overview(run) && standing(run).length
      call.hidden = !flying && !waiting && !lost
      // Both open the briefing, and there is room for one.
      if (lost) deal.hidden = true
      answer = flying ? intercept : waiting ? openChoice : brief
      mark(call, 'aria-pressed', flying ? run.intercept : null)
      write(callText, flying ? run.intercept ? 'Stand down' : 'Intercept' : waiting || (lost ? 'Rebuild' : ''))
      const reachable = flying && pads.filter((_, pad) => Siege.canReachUfo(run, pad)).length
      write(callNote, !flying ? '' : run.ufo.status === 'incoming' ? 'arriving' : reachable + ' in reach')
    }

    const steps = {
      ready: { icon: 'play', text: 'Start', act: () => launch(false) },
      running: { icon: 'pause', text: 'Pause', act: pause },
      paused: { icon: 'play', text: 'Resume', act: pause },
      lost: { icon: 'retry', text: 'Retry with my plan', act: () => retry(true) },
      won: { icon: 'play', text: 'Keep going', act: onward },
      arming: { icon: 'close', text: 'Cancel', act: standDown }
    }
    const goIcon = el('i'), goText = el('b'), goNote = el('small')
    const go = button('siege-go', () => steps[arming ? 'arming' : moment()].act(), goIcon, el('span', '', goText, ' ', goNote))
    const pace = button('siege-pace', () => {
      speed = speed % 3 + 1
      stale = true
      tone(speed * 220)
    })
    const back = button('siege-undo', undo, glyph('undo'), el('b', '', 'Undo'))
    const powerFill = el('span', 'siege-charge'), powerName = el('b'), powerNote = el('small')
    const power = button('siege-power', barrage, powerFill, powerName, ' ', powerNote)
    // Tap for the lead ship, or drag onto the map to aim while time slows.
    const orbitFill = el('span', 'siege-charge'), orbitNote = el('small')
    const orbit = button('siege-orbit', () => {
      const lead = strikeLead(session.run)
      if (lead) fireStrike(lead)
      else refuse(Siege.canStrike(session.run) ? 'No ships in sight yet' : 'Tower and squad kills charge the strike')
    }, orbitFill, glyph('aim'), el('b', '', 'Strike'), orbitNote)
    orbit.title = 'Drag onto the map to aim, or tap to hit the lead ship (Q)'
    aimFrom(orbit)
    const nukeText = el('b')
    const bomb = button('siege-nuke', armNuke, glyph('nuke'), nukeText)
    const again = button('siege-again', () => retry(false), 'Plan again')
    const cheapest = Math.min(...wares.map(id => wareOf(id).cost))
    const hire = button('siege-hire', () => select(openSite(session.run)), glyph('plus'), el('b', '', 'Build'))
    const rush = button('siege-swarm', () => launch(true), el('b', '', 'Swarm'), el('small', '', '+' + RULES.swarm.bonus))
    rush.title = 'Ships arrive packed together. Destroy ' + RULES.swarm.target + ' in one shot and lose no shields for ' + RULES.swarm.bonus + ' extra credits.'
    let detour = null
    const homeward = button('siege-back', () => goBack(detour.wave))
    at('actions').append(pace, again, go, rush, hire, back, orbit, power, bomb, homeward)

    function strikeLead({ game }) {
      const seen = game.enemies.filter(({ x, y }) => x > 0 && x < Command.board.width && y > 0 && y < Command.board.height)
      return seen.find(enemy => enemy.barrier) || seen[0]
    }

    function fireStrike({ x, y }) {
      if (!command({ kind: 'strike', x, y })) return refuse('No ships there. The strike is still charged')
      slow = 0
    }

    function aimFrom(node) {
      let from = null, moved = false
      node.onpointerdown = event => {
        if (!event.isPrimary || event.button || !Siege.canStrike(session.run) || !live()) return
        from = event
        moved = false
        node.setPointerCapture(event.pointerId)
      }
      node.onpointermove = event => {
        if (from?.pointerId !== event.pointerId) return
        if (!moved && Math.hypot(event.clientX - from.clientX, event.clientY - from.clientY) < 8) return
        moved = true
        const { top, bottom } = board.getBoundingClientRect()
        aiming = event.clientY > top && event.clientY < bottom ? spot(event, event.pointerType === 'touch' ? 40 : 0) : null
        stale = true
      }
      node.onpointerup = node.onpointercancel = event => {
        if (from?.pointerId !== event.pointerId) return
        const target = event.type === 'pointerup' && aiming
        from = aiming = null
        stale = true
        if (target) fireStrike(target)
      }
      node.addEventListener('click', event => {
        if (moved && event.detail) event.stopImmediatePropagation()
        moved = false
      }, true)
    }

    // It stays quiet until the base is close to falling.
    function showNuke(run) {
      const { game } = run
      const held = game.phase === 'running' && run.nukes > 0
      const boss = game.enemies.find(enemy => isBoss(enemy))
      const urgent = game.lives <= rules.lives * .4 || boss && boss.distanceAlongPath > boss.remaining
      bomb.hidden = !held
      const state = !held ? 'none' : arming ? 'armed' : urgent ? 'urgent' : 'held'
      mark(at('actions'), 'data-nuke', state)
      write(nukeText, arming ? 'Nuke them' : 'Nuke')
      mark(bomb, 'data-count', run.nukes > 1 ? run.nukes : null)
      mark(bomb, 'aria-label', arming ? 'Confirm the nuke' : 'Nuke. Destroys every ship and two defenders')
      mark(bomb, 'aria-disabled', held && !arming && !Siege.canNuke(run) ? 'true' : null)
    }

    function showPower(run) {
      const { strike } = Siege.kit(run)
      const { charge, game: { enemies } } = run
      const boss = enemies.find(enemy => enemy.barrier > 0)
      const breaks = strike && boss && Math.hypot(boss.x - run.hero.x, boss.y - run.hero.y) <= strike.radius
      const ready = Siege.canBarrage(run)
      const state = !strike ? 'locked' : run.queued ? 'queued' : charge < strike.charge ? 'charging'
        : boss && !breaks ? 'far' : !ready ? 'waiting' : breaks ? 'breaker' : 'ready'
      const notes = {
        locked: 'at ' + firstStrike.name, queued: 'Queued', charging: strike && charge + '/' + strike.charge,
        far: 'Move in first', waiting: 'No ships near', breaker: 'Hits barrier', ready: 'Hits ' + (strike && engine.strikeCount({ ...run.game, weapon: strike, charge }, run.hero))
      }
      mark(power, 'data-state', state)
      write(powerName, weaponName(strike))
      write(powerNote, notes[state])
      fill(powerFill, strike ? charge / strike.charge : 0)
    }

    function showOrbit(run) {
      const { charge, weapon: { charge: full } } = run.game
      const ready = Siege.canStrike(run)
      mark(orbit, 'data-state', ready ? 'ready' : 'charging')
      write(orbitNote, ready ? 'Drag to aim' : charge + '/' + full)
      fill(orbitFill, charge / full)
    }

    function showActions(run) {
      const now = arming ? 'arming' : moment(run)
      const { icon, text } = steps[now]
      if (go.dataset.step !== now) {
        go.dataset.step = now
        goIcon.replaceChildren(glyph(icon))
        write(goText, text)
      }
      write(goNote, now === 'ready' ? 'wave ' + upcoming(run.game) : '')
      mark(go, 'aria-label', (text + ' ' + goNote.textContent).trim())
      go.disabled = settling()
      again.hidden = now !== 'lost'
      detour = now === 'lost' ? wayBack() : null
      homeward.hidden = !detour
      if (detour) write(homeward, 'Go back to wave ' + detour.wave + ' with ' + plural(detour.shields, 'shield'))
      mark(at('actions'), 'data-detour', detour ? detour.lead ? 'lead' : 'offer' : null)
      homeward.disabled = again.disabled = settling()
      mark(go, 'data-suggest', now === 'ready' && !run.game.wave && Siege.rallied(run).length && !lesson(run) ? '' : null)
      mark(go, 'data-early', now === 'ready' && !run.game.towers.some(Boolean) && run.game.gold >= cheapest ? '' : null)
      back.hidden = now !== 'ready'
      back.disabled = !session.canUndo()
      hire.hidden = now !== 'ready' || run.game.towers.every(Boolean)
      hire.disabled = settling()
      mark(hire, 'aria-disabled', cheapest > run.game.gold ? 'true' : null)
      rush.hidden = now !== 'ready'
      rush.disabled = settling()
      mark(hire, 'data-suggest', run.game.towers.some(Boolean) ? null : '')
      mark(at('actions'), 'data-hire', hire.hidden ? null : '')
      power.hidden = orbit.hidden = now !== 'running' && now !== 'paused'
      pace.hidden = ended() || !!arming || now === 'ready'
      write(pace, speed + '×')
      mark(pace, 'aria-label', 'Speed ' + speed + '×')
      showPower(run)
      showOrbit(run)
      showNuke(run)
    }

    // Puts a node at a point of the wide map, wherever this view shows it.
    function put(node, x, y) {
      const { view } = fit
      const [left, top] = view.point(x, y)
      node.style.left = left / view.width * 100 + '%'
      node.style.top = top / view.height * 100 + '%'
    }

    const sites = pads.map((_, pad) => {
      const site = button('siege-pad')
      site.dataset.pad = pad
      return site
    })
    at('pads').append(...sites)

    function showSites(run) {
      const { game } = run
      const planning = ['ready', 'paused'].includes(moment(run))
      const next = overview(run) && !lesson(run) && game.gold >= cheapest ? openSite(run) : null
      const glow = game.towers.some(Boolean) ? '' : 'first'
      const kit = Siege.kit(run)
      sites.forEach((site, pad) => {
        const tower = game.towers[pad]
        mark(site, 'aria-label', siteLabel(run, pad, Command.inRing(run, kit, pad)))
        mark(site, 'aria-pressed', selected === pad)
        mark(site, 'data-suggest', holding && !tower ? 'first' : pad === next ? glow : null)
        mark(site, 'data-partner', merging !== null && Siege.partners(run, merging).includes(pad) ? '' : null)
        mark(site, 'data-trainable', tower && planning && trainable(run, tower) ? '' : null)
      })
    }

    function pausedText(run) {
      if (arming) return 'Paused. Skulls mark what you lose'
      if (choosing) return 'Paused while you choose'
      const waiting = [run.hero.target && 'move', run.queued && weaponName(Siege.kit(run).strike).toLowerCase()].filter(Boolean).join(' and ')
      return waiting ? 'Paused. Hero ' + waiting + ' queued' : 'Paused. You can still give orders'
    }

    function showNote(run, now) {
      let text = '', big = false
      if (aiming) {
        const { radius } = run.game.weapon
        const hits = run.game.enemies.filter(({ x, y }) => Math.hypot(x - aiming.x, y - aiming.y) <= radius).length
        text = hits ? 'Release to hit ' + plural(hits, 'ship') : 'Aim at a crowd'
      } else if (preview) {
        const squads = squadsNear(run, [preview.x, preview.y])
        text = squads ? 'Release to rally ' + plural(squads, 'defender') : 'Release to move here'
      } else if (now < toast.until) ({ text, big } = toast)
      else if (moment(run) === 'paused') text = pausedText(run)
      write(note, text)
      mark(note, 'data-big', big ? '' : null)
      mark(note, 'data-low', airborne(run) && !fit.view.upright ? '' : null)
    }

    // Where the hero should go right now, if one place clearly matters most.
    function findBeacon(run) {
      const { game } = run
      if (ended() || arming || merging !== null || preview) return null
      const boss = shielded(run)
      const { strike, ring } = Siege.kit(run)
      const away = (x, y) => Math.hypot(x - run.hero.x, y - run.hero.y)
      if (boss && game.phase === 'running') {
        const charged = strike && run.charge >= strike.charge && !run.queued
        return charged && away(boss.x, boss.y) > strike.radius ? { kind: 'strike', x: boss.x, y: boss.y, text: 'Move in and strike' } : null
      }
      if (rescue !== null && game.towers[rescue]?.pin > 0) {
        const [x, y] = beside(rescue)
        return { kind: 'walk', x, y, text: 'Free them' }
      }
      if (lesson(run)) return { kind: 'walk', ...SiegeAdvice.footprint(run), text: 'Walk here' }
      if (game.phase === 'ready' && overview(run) && !holding && weakRoad(run) !== undefined && !(coach(run) && !game.wave)) {
        const pad = openSite(run)
        if (pad !== null && game.gold >= cheapest) return { kind: 'guard', pad, x: pads[pad][0], y: pads[pad][1], text: 'Guard this road' }
      }
      return seasoned || game.phase !== 'running' || game.wave > 2 || run.hero.target ? null : strayed(run, away, ring)
    }

    // New players tend to park. Once the ships have left the ring for a while, point at the fight.
    function strayed(run, away, ring) {
      const { game, frame } = run
      const lead = game.enemies.find(enemy => enemy.distanceAlongPath > 66)
      const passed = lead && lead.distanceAlongPath > SiegeAdvice.along(run) + ring
      if (!passed || game.enemies.some(enemy => away(enemy.x, enemy.y) < ring)) quietSince = frame
      if (!passed || frame - quietSince < 60) return null
      const { x, y } = engine.locate(game, lead.distanceAlongPath + Math.min(70, lead.remaining), lead.lane)
      return { kind: 'walk', x, y, text: 'Follow them' }
    }

    let pointed = null
    function showBeacon(run) {
      pointed = findBeacon(run)
      beacon.hidden = !pointed
      if (!pointed) return
      if (beacon.dataset.kind !== pointed.kind) {
        beacon.dataset.kind = pointed.kind
        beacon.querySelector('i').replaceChildren(glyph({ strike: 'aim', guard: 'plus' }[pointed.kind] || 'walk'))
      }
      write(beacon.querySelector('b'), pointed.text)
      const across = fit.view.point(pointed.x, pointed.y)[0] / fit.view.width
      mark(beacon, 'data-side', across > .7 ? 'left' : across < .2 ? 'right' : null)
      placeBeacon(run)
    }

    function placeBeacon(run) {
      const { x, y } = pointed.kind === 'strike' && shielded(run) || pointed
      put(beacon, x, y)
    }

    function showReach(run) {
      reach.hidden = !preview
      if (!preview) return
      put(reach, preview.x, preview.y)
      reach.style.width = Siege.kit(run).ring * 2 * fit.scale + 'px'
    }

    function refresh(now) {
      const { run } = session
      const { game } = run
      ships = countShips(run)
      root.dataset.moment = moment(run)
      write(shields.querySelector('b'), game.lives)
      write(at('gold').querySelector('b'), game.gold)
      write(at('wave').querySelector('b'), counted(upcoming(game)))
      showFleet(run)
      showThreat(run)
      showLine(run)
      showCall(run)
      showPanel(run)
      showActions(run)
      showSites(run)
      showNote(run, now)
      showReach(run)
      showBeacon(run)
    }

    function dilate(seconds) {
      if (!reducedMotion.matches) slow = Math.max(slow, seconds)
    }

    const reactions = {
      shot({ pad }) {
        const tower = session.run.game.towers[pad]
        if (tower) sound.shot(SiegeArt.weapon(tower.unit || tower.type))
      },
      bolt() {
        sound.shot('tracer')
      },
      boss() {
        dilate(.7)
        sound.horn()
      },
      aiming: () => sound.aiming(),
      pin({ pad }) {
        sound.pin()
        if (pins >= 2 || rescue !== null) return
        pins++
        try { storage.setItem(hintSlot, String(pins)) } catch {}
        rescue = pad
        say(nameOf(session.run.game.towers[pad]) + ' pinned. Walk there to free it', { seconds: 3 })
      },
      free({ pad, by }) {
        if (pad === rescue) {
          rescue = null
          if (by === 'hero') say('Freed. Stay close to guard it')
        }
        if (by === 'hero') sound.free()
      },
      rift() {
        sound.rift()
        if (warned) return
        warned = true
        say('Ships through the rift. Walk over', { seconds: 3 })
      },
      nuke() {
        slow = 0
        dilate(.9)
        sound.nuke()
      },
      leak({ type, chief, toll = rules.enemies[type].lives }) {
        leaks.set(type, (leaks.get(type) || 0) + 1)
        say(shipName(type, chief) + ' got through. −' + plural(toll, 'shield'))
        flash(shields, '#d4315f')
        tone(230, .25, .25)
      },
      promote({ rank }) {
        const { name, perk } = Siege.ranks[rank]
        say(name + '! ' + perk, { seconds: 3 })
        chime(523, 659, 784, 1047)
      },
      barrage({ air }) {
        slow = 0
        sound.blast(air ? 1 : .55)
      },
      barrier() {
        dilate(1.2)
        const { strike } = Siege.kit(session.run)
        say('Barrier up. Strike' + (strike ? ' and ' + weaponName(strike).toLowerCase() : '') + ' charged', { seconds: 3 })
        chime(262, 392, 784)
      },
      break() {
        say('Barrier down!')
        tone(784, .3, .5)
      },
      down() {
        say('UFO down. Claim your upgrade', { seconds: 3 })
        chime(392, 523, 659, 988)
      },
      escape() {
        say('The UFO got away. No harm done')
      },
      cleared({ wave }) {
        choosing = false
        rescue = null
        settle(600)
        const { waveDamage } = session.run.game
        if (rules.spoils[wave] && wave < lastWave) chapter = wave
        say('Wave ' + wave + ' cleared\n' + (signed ? 'Contract paid ' + payment(signed) : waveDamage ? plural(waveDamage, 'shield') + ' lost' : 'No shields lost'), { big: true })
        if (session.run.game.phase !== 'won') chime(523, 659, 784)
      },
      won() {
        settle(900)
        select(null)
        say(place.name + ' is safe', { seconds: 4, big: true })
        chime(392, 523, 659, 784, 1047)
      },
      lost() {
        settle(900)
        select(null)
        say('Base overrun', { seconds: 3, big: true })
        chime(294, 247, 196, 147)
      },
      pop({ type, chief, nuke }) {
        if (nuke) return
        if (isBoss({ type, chief })) sound.bossDown()
        else sound.kill(session.run.game.pops)
      }
    }

    function react(events) {
      if (!events.length) return
      field.animate(events, session.run)
      for (const event of events) reactions[event.kind]?.(event)
    }

    function arrivals({ game }) {
      return game.enemies.filter(enemy => isBoss(enemy) && !bosses.has(enemy)).map(enemy => {
        bosses.add(enemy)
        return { kind: 'boss', type: enemy.type, chief: enemy.chief, name: shipName(enemy.type, enemy.chief), x: enemy.x, y: enemy.y }
      })
    }

    // Ships hold still while the jets fly in, so an air strike's damage and its blast land together.
    function flyIn(run, dt) {
      const { strike } = Siege.kit(run)
      if (!run.queued || !strike?.air || reducedMotion.matches) {
        windup = null
        return false
      }
      if (windup === null) {
        windup = inbound
        field.animate([{ kind: 'inbound', x: run.hero.x, y: run.hero.y, radius: strike.radius, seconds: inbound }], run)
        sound.whoosh()
      } else windup -= dt
      if (windup > 0) return true
      elapsed = Math.max(elapsed, frameTime)
      return false
    }

    function frame(now) {
      requestAnimationFrame(frame)
      const dt = last === null ? 0 : Math.min(.1, Math.max(0, now - last) / 1000)
      last = now
      const holding = live() && flyIn(session.run, dt)
      const rate = holding ? 1 : slow > 0 || aiming ? .25 : speed
      const tempo = menu.open || session.run.paused ? 0 : live() ? Math.min(2, rate) : 1
      if (holding) elapsed = 0
      else if (live()) {
        elapsed += dt * rate
        slow = Math.max(0, slow - dt)
        while (elapsed >= frameTime && live()) {
          elapsed -= frameTime
          const events = session.step()
          react([...events, ...arrivals(session.run)])
        }
      } else elapsed = 0
      if (stale || now - refreshed >= 100) {
        stale = false
        refreshed = now
        refresh(now)
      }
      sound.conduct(SiegeSound.mood(session.run, Siege.kit(session.run).strike))
      if (pointed?.kind === 'strike') placeBeacon(session.run)
      paint(dt * tempo)
    }

    function paint(dt) {
      field.draw(session.run, ended() ? null : merging ?? selected, dt, preview, {
        doomed: arming ? Siege.doomed(session.run) : [], aim: aiming && { ...aiming, radius: session.run.game.weapon.radius }, partners: merging === null ? [] : Siege.partners(session.run, merging)
      })
    }

    function spot(event, lift = 0) {
      const box = at('map').getBoundingClientRect()
      const { view, scale } = fit
      const within = (value, most) => Math.min(most, Math.max(0, value / scale))
      const [x, y] = view.back(within(event.clientX - box.left, view.width), within(event.clientY - lift - box.top, view.height))
      return { x, y }
    }

    function letGo() {
      press = preview = null
      stale = true
    }

    board.onpointerdown = event => {
      if (!event.isPrimary || event.button) return
      dragged = false
      press = event
      landed = spot(event)
    }
    board.onpointermove = event => {
      if (press?.pointerId !== event.pointerId || ended() || arming) return
      if (!dragged) {
        if (Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) < 12) return
        dragged = true
        board.setPointerCapture(event.pointerId)
      }
      const { x, y } = spot(event, event.pointerType === 'touch' ? 34 : 0)
      const [left, top] = Drill.destination(x, y)
      preview = { x: left, y: top }
      stale = true
    }
    board.onpointerup = event => {
      if (press?.pointerId !== event.pointerId) return
      if (preview) walk(preview.x, preview.y)
      letGo()
    }
    // Taking the capture from a site reports a loss there first. Only the board's own loss ends a drag.
    board.onpointercancel = board.onlostpointercapture = event => {
      if (press?.pointerId === event.pointerId && (event.type === 'pointercancel' || event.target === board)) letGo()
    }
    // Touch browsers pull a tap on open ground to the nearest button, and the map can slide under a finger.
    // Where the finger landed on the map says what was meant.
    function siteAt({ x, y }) {
      const reach = (sites[0].offsetWidth / 2 + 4) / fit.scale
      const pad = pads.findIndex(([px, py]) => Math.hypot(px - x, py - y) <= reach)
      return pad < 0 ? null : pad
    }

    board.onclick = event => {
      if (dragged && event.detail) return
      const site = event.target.closest('.siege-pad')
      const aimed = event.detail && landed
      const pad = aimed ? siteAt(landed) : site && Number(site.dataset.pad)
      if (pad !== null && !ended()) return tapSite(pad)
      const { x, y } = aimed || spot(event)
      const { run } = session
      const called = pointed && !ended() && (Math.hypot(x - pointed.x, y - pointed.y) < 60 || onLabel(event))
      if (!fit.fixed && opened(run)) {
        dismiss()
        if (called) walkToBeacon(run)
        return
      }
      if (ended()) return
      if (run.ufo?.status === 'flying' && Math.hypot(x - run.ufo.x, y - run.ufo.y) < 70) return intercept()
      if (called) return walkToBeacon(run)
      select(null)
      if (holding) return drop()
      walk(x, y)
    }

    function onLabel({ clientX, clientY }) {
      const { left, right, top, bottom } = beacon.querySelector('b').getBoundingClientRect()
      return clientX >= left && clientX <= right && clientY >= top - 6 && clientY <= bottom + 6
    }

    function walkToBeacon(run) {
      if (pointed.kind === 'guard') return select(pointed.pad)
      const boss = pointed.kind === 'strike' && shielded(run)
      // A walking boss moves on while the hero runs, so meet it further down the road.
      const { x, y } = boss ? engine.locate(run.game, boss.distanceAlongPath + Math.min(70, boss.remaining), boss.lane) : pointed
      walk(x, y)
    }

    // Until the nuke is settled, any tap but its own calls it off and does nothing else.
    root.addEventListener('click', event => {
      if (!arming || menu.open || event.target.closest('.siege-nuke')) return
      event.preventDefault()
      event.stopPropagation()
      standDown()
    }, true)

    function toggleSound() {
      sound.toggle()
      tone(610)
      showSound()
    }

    function toggleMusic() {
      sound.toggleMusic()
      showSound()
    }

    function showSound() {
      const { muted, music } = sound
      for (const node of root.querySelectorAll('.siege-sound')) {
        const tune = node.matches('.siege-music')
        const on = tune ? music && !muted : !muted
        node.setAttribute('aria-pressed', on)
        node.title = 'Turn ' + (tune ? 'music' : 'sound') + (on ? ' off' : ' on')
        if (tune) node.disabled = muted
      }
    }

    function closeMenu(action) {
      if (action) {
        resumeAfterMenu = false
        action()
      }
      menu.close()
    }

    function menuTitle(text) {
      const title = el('h2', '', text)
      title.id = 'siegeMenuTitle'
      return title
    }

    function keepPlaying(text = ended() ? 'Close' : 'Keep playing') {
      const node = button('siege-go', () => closeMenu(), text)
      node.autofocus = true
      return node
    }

    function closeMenuButton() {
      const node = button('siege-close', () => closeMenu(), glyph('close'))
      node.setAttribute('aria-label', 'Close')
      return node
    }

    const pages = {
      menu() {
        const { game } = session.run
        const sound = button('siege-sound', toggleSound, glyph('sound'), 'Sound')
        const music = button('siege-sound siege-music', toggleMusic, glyph('music'), 'Music')
        const again = button('', () => closeMenu(() => retry(false)), 'Retry wave ' + upcoming(game))
        again.disabled = game.phase === 'won' || game.phase === 'ready' && !session.canUndo()
        const best = SiegeSave.record(mode, storage, map)
        const way = game.phase === 'running' ? null : wayBack()
        const earlier = way ? [button('', () => openMenu('back', way), 'Go back to wave ' + way.wave, el('small', '', 'with ' + plural(way.shields, 'shield')))] : []
        const back = el('a', 'button siege-home', 'Back to my campaign')
        back.href = home
        return [
          menuTitle(visiting ? 'A shared run' : place.name + ', ' + Forces.modes[mode].name),
          el('p', '', visiting ? 'Nothing here is saved. Your own campaign is safe where you left it.'
            : session.persistent ? 'Your progress saves on this device after every plan and every wave.' : 'Saving is unavailable here. Keep this tab open.'),
          ...(best.shields && !visiting ? [el('p', 'siege-bests', 'Best win: ' + best.shields + ' of ' + rules.lives + ' shields'),
            medals(id => best.medals.includes(id) ? 'earned' : 'open')] : []),
          el('div', 'siege-list', keepPlaying(), ...(visiting ? [back] : []),
            button('siege-change', () => openMenu('maps'), 'Maps and difficulty', el('small', '', Object.keys(Forces.maps).map(id => rules.sectors[id].name).join(', '))),
            again, button('', () => openMenu('restart'), 'Restart'), ...earlier, button('', () => openMenu('help'), 'How to play'), sound, music,
            button('', () => openMenu('share'), 'Share'), button('', () => openMenu('feedback'), 'Tell the makers'),
            button('', () => openMenu('more'), 'More to play'))
        ]
      },
      maps(shown = mode) {
        return [
          el('div', 'siege-head', menuTitle('Choose a map'), closeMenuButton()),
          ...SiegeMaps.choose(shown, { mode, map, origin, storage, fighting: session.run.game.phase === 'running', show: id => openMenu('maps', id), stay: () => closeMenu() })
        ]
      },
      more() {
        return [menuTitle('More to play'), SiegeMaps.more(), el('div', 'siege-list', keepPlaying())]
      },
      help() {
        const { pin } = rules
        const lessons = [
          [SiegeArt.icon('hero'), 'Follow the fight', 'Tap the ground to walk, or drag. Defenders in your gold ring fire faster, and their kills promote you. A tower and a squad in it together fire faster still.'],
          [SiegeArt.icon('demolition'), 'Improve', 'Tap a defender to upgrade, evolve, train or aim it. The bar under it shows its share of the damage.'],
          [SiegeArt.icon('gunner', { platoon: true }), 'Form platoons', 'Merge two identical trained squads. They hit harder but never take an advanced weapon.'],
          [glyph('pause'), 'Pause any time', 'Recruit, train, aim and move while the ships stand still.'],
          [glyph('aim'), 'Aim your strike', 'Kills charge the orbital strike. Drag its button onto the map to aim, or tap it to hit the lead ship.'],
          [glyph('barrage'), 'Call a barrage', firstStrike.name + ' unlocks a barrage around your hero, with a charge of its own. Either breaks a barrier in one hit.'],
          [picture(Art[pin.type]), 'Free pinned defenders', 'From wave ' + pin.from + ' Gunships pin towers and squads for ' + pin.hold + 's. Stand beside one to free or guard it.'],
          [SiegeArt.icon('ufo'), 'Earn upgrades', 'You choose one after waves ' + Forces.drafts.slice(0, -1).join(', ') + ' and ' + Forces.drafts.at(-1) + '. Shoot down a bonus UFO or clear a contract that pays one for more.'],
          [glyph('nuke'), 'Save the nuke', 'You earn one on waves 5, 15 and 25 and can hold two. It clears the road and costs you ' + Forces.nuke.squads + ' defenders.'],
          [SiegeArt.icon('railgun', { level: 5 }), 'Reach level 5', 'The Mothership opens level 4 and tower evolutions. The Regent opens level 5.']
        ]
        const keys = 'Space starts and pauses. S starts a Swarm. Arrow keys walk. Q strikes the lead ship. B fires a barrage. O opens the maps. N readies the nuke, and N again confirms. A changes aim. M forms a platoon. I intercepts. 1 to 5 pick from the open site. Z undoes. Esc closes it.'
        return [
          menuTitle('How to play'),
          el('div', 'siege-lessons', ...lessons.map(([art, title, text]) => el('div', '', art, el('p', '', el('b', '', title), text)))),
          el('p', 'siege-keys', keys), el('div', 'siege-list', keepPlaying('Got it'))
        ]
      },
      share() {
        const { name } = Forces.modes[mode]
        const run = SiegeShare.current(mode, storage, map, origin)
        const plain = SiegeShare.link(mode, null, map), mine = SiegeShare.link(mode, run, map)
        const invite = { text: 'Can you hold ' + place.name + ' for ' + lastWave + ' waves on ' + name + '?', url: plain }
        const list = [menuTitle('Challenge a friend'), el('p', '', 'They start their own game on ' + place.name + ', ' + name + '.'), ...outbox(() => invite)]
        const actions = [keepPlaying()]
        if (mine !== plain) {
          const { game } = session.run
          const picksUp = { text: 'Take over my ' + place.name + ' game at wave ' + upcoming(game) + '.', url: mine }
          actions.push(button('', () => openMenu('result', picksUp, 'Send this run'), 'Send my run instead'))
        }
        return [...list, el('div', 'siege-list', ...actions)]
      },
      result(message, title = 'Share result') {
        return [menuTitle(title), ...outbox(() => message), el('div', 'siege-list', keepPlaying())]
      },
      feedback(verdict = null) {
        const { game } = session.run
        const url = SiegeShare.link(mode, SiegeShare.current(mode, storage, map, origin), map)
        const words = el('textarea', 'siege-words')
        words.setAttribute('aria-label', 'Note for the makers')
        words.placeholder = 'Add a note if you like'
        words.maxLength = 400
        words.rows = 2
        const compose = () => ({
          text: SiegeShare.feedback({ verdict, note: words.value, mode, map, wave: upcoming(game), shields: game.lives }), url
        })
        const slot = el('div')
        const show = () => slot.replaceChildren(...outbox(compose, verdict || words.value.trim()))
        const pick = choice => {
          verdict = choice
          for (const node of menu.querySelectorAll('.siege-verdicts button')) mark(node, 'aria-pressed', node.textContent === verdict)
          show()
        }
        words.oninput = show
        show()
        return [menuTitle('Tell the makers'), el('p', '', 'Send it to whoever shared the game with you. The link opens your run.'),
          verdicts(verdict, pick), VoiceNote.around(words, menu), slot, el('div', 'siege-list', keepPlaying())]
      },
      back({ wave, shields }) {
        const here = upcoming(session.run.game)
        return [
          menuTitle('Go back to wave ' + wave + '?'),
          el('p', '', 'You get the defenders, credits and ' + plural(shields, 'shield') + ' you had then, and can change that plan. ' +
            (here - wave > 1 ? 'Waves ' + wave + (here - wave > 2 ? ' to ' : ' and ') + (here - 1) + ' start' : 'Wave ' + wave + ' starts') + ' over. It counts as one retry.'),
          el('div', 'siege-list', keepPlaying(), button('siege-danger', () => closeMenu(() => goBack(wave)), 'Go back to wave ' + wave))
        ]
      },
      restart() {
        const won = session.run.game.phase === 'won'
        const { name } = Forces.modes[mode]
        return [
          menuTitle('Start ' + place.name + ' over?'),
          el('p', '', won ? 'A new game replaces this victory and its defenders. You keep your medals.' : 'This clears your defenders, rank and saved wave for ' + place.name + ' on ' + name + '. Your other games stay as they are.'),
          el('div', 'siege-list', keepPlaying(won ? 'Keep this victory' : undefined), button('siege-danger', () => closeMenu(restart), 'Start over'))
        ]
      }
    }

    // Shows every word before it goes anywhere, then hands it to the share sheet or the clipboard.
    function outbox(compose, ready = true) {
      const { text, url } = compose()
      const field = el('textarea', 'siege-link'), status = el('output')
      field.readOnly = true
      field.value = text + '\n' + url
      requestAnimationFrame(() => { field.style.height = field.scrollHeight + 2 + 'px' })
      field.setAttribute('aria-label', 'Exactly what you send')
      const copy = () => Invite.copy(field, status, 'Copied. Paste it into a message')
      const actions = [button('siege-tool', copy, 'Copy')]
      if (navigator.share) actions.unshift(button('siege-tool siege-send', () => Invite.send(compose(), copy), 'Send'))
      for (const node of actions) node.disabled = !ready
      return [field, status, el('div', 'siege-tray', ...actions)]
    }

    function openMenu(page, ...details) {
      menu.dataset.page = page
      menu.replaceChildren(...pages[page](...details))

      showSound()
      if (!menu.open) {
        resumeAfterMenu = live()
        if (resumeAfterMenu) command({ kind: 'pause' })
        menu.showModal()
      }
      // Focus lands on the last button and would scroll a long page down to it.
      menu.scrollTop = 0
    }
    menu.onclose = () => {
      if (resumeAfterMenu && session.run.paused) command({ kind: 'pause' })
      resumeAfterMenu = false
      stale = true
    }

    const strides = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    const shortcuts = {
      Escape: () => holding ? drop() : fit.fixed ? select(null) : opened(session.run) && dismiss(),
      KeyM: () => {
        if (merging === null) return pickPartner()
        const [only, ...rest] = Siege.partners(session.run, merging)
        if (!rest.length) merge(merging, only)
      },
      KeyN: () => bomb.hidden || armNuke(),
      KeyA: () => root.querySelector('.siege-cycle')?.click(),
      KeyQ: () => orbit.hidden || orbit.click(),
      KeyB: () => power.hidden || barrage(),
      KeyS: () => rush.hidden || launch(true),
      KeyI: () => airborne(session.run) && intercept(),
      KeyO: () => openMenu('maps'),
      KeyZ: undo
    }

    document.addEventListener('keydown', event => {
      if (event.key === 'Tab') tabbing = true
      if (event.ctrlKey || event.altKey || event.metaKey || menu.open) return
      if (arming && event.code !== 'KeyN') {
        if (event.key === 'Tab' || event.target === bomb || event.key === 'Shift') return
        event.preventDefault()
        return standDown()
      }
      const stride = strides[event.key]
      if (stride) {
        event.preventDefault()
        const { hero } = session.run
        const [x, y] = fit.view.point(...event.repeat && live() ? [hero.x, hero.y] : destination(session.run))
        const reach = event.repeat ? 15 : 45
        return walk(...fit.view.back(x + stride[0] * reach, y + stride[1] * reach), event.repeat)
      }
      if (event.repeat) return
      if (event.code === 'Space') {
        if (tabbing && document.activeElement?.closest('button,a')) return
        event.preventDefault()
        go.click()
      } else if (/^[1-9]$/.test(event.key)) panel.querySelectorAll(selected === null ? '.siege-ware' : '.siege-units .siege-card, .siege-elite')[event.key - 1]?.click()
      else shortcuts[event.code]?.()
    })
    document.addEventListener('pointerdown', () => {
      tabbing = false
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && live()) command({ kind: 'pause' })
    })

    function arrange() {
      const { clientWidth, clientHeight } = root
      if (!clientWidth || !clientHeight) return
      const { scrollPaddingTop, scrollPaddingRight, scrollPaddingBottom, scrollPaddingLeft } = getComputedStyle(root)
      const [top, right, bottom, left] = [scrollPaddingTop, scrollPaddingRight, scrollPaddingBottom, scrollPaddingLeft].map(value => parseFloat(value) || 0)
      const before = fit?.fixed
      fit = SiegeView.fit(clientWidth, clientHeight, { top, right, bottom, left })
      if (fit.fixed !== before) {
        briefing = away = false
        panelKey = null
      }
      const spare = clientHeight - SiegeView.rows.strip - SiegeView.rows.docked
      root.dataset.layout = fit.fixed ? 'dock' : fit.docked ? 'drawer' : 'sheet'
      root.dataset.map = fit.view.upright ? 'upright' : 'wide'
      root.dataset.room = !fit.fixed || spare < 420 ? 'compact' : spare < 580 ? 'snug' : 'tall'
      for (const [name, value] of Object.entries({ dock: fit.dock, left: fit.left, top: fit.top, across: fit.width, down: fit.height })) {
        root.style.setProperty('--' + name, value + 'px')
      }
      sites.forEach((site, pad) => put(site, ...pads[pad]))
      field.resize(fit)
      stale = true
      paint(0)
    }

    function tool(name, title, action, icon) {
      const node = button('siege-icon ' + name, action, glyph(icon))
      node.setAttribute('aria-label', title)
      node.title = title
      return node
    }
    arrange()
    new ResizeObserver(arrange).observe(root)
    at('tools').append(tool('siege-help', 'How to play', () => openMenu('help'), 'help'),
      tool('siege-sound', 'Sound', toggleSound, 'sound'), tool('siege-more', 'Menu', () => openMenu('menu'), 'menu'))
    shields.prepend(picture(Art.heart))
    at('gold').prepend(picture(Art.coin))
    write(at('mode'), Forces.modes[mode].name)
    at('where').append(place.name, glyph('down'))
    at('wave').onclick = () => openMenu('maps')
    mark(at('wave'), 'aria-haspopup', 'dialog')
    root.dataset.mode = mode
    document.title = 'Saucer Siege · ' + place.name
    showSound()
    const { game } = session.run
    if (!visiting && game.phase === 'ready' && game.wave) say('Welcome back. Wave ' + upcoming(game) + ' is ready')
    requestAnimationFrame(frame)
  }

  return Object.assign(screen, { el, button, medals })
})()
