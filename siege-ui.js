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
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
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
  const times = value => '×' + rounded(value)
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

  const gains = [['ring', 'Ring', String], ['damage', 'Rifle', String], ['local', 'Ring fire', times], ['global', 'Other squads', times]]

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
          <h1 class="siege-sr">Saucer Siege Experimental</h1>
          <span class="siege-stat siege-shields" title="Base shields"><span class="siege-sr">Shields</span><b></b></span>
          <span class="siege-stat siege-gold" title="Credits"><span class="siege-sr">Credits</span><b></b></span>
          <span class="siege-stat siege-wave"><b></b><span class="siege-mode"></span></span>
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

  function screen(root, mode, storage, { visiting = null, home = '' } = {}) {
    const session = SiegeSave.open(mode, storage)
    const engine = Siege.engine(mode)
    const rules = Forces.rules(mode)
    const { evolveAfter, evolveCost } = rules.upgrades
    const { pads } = engine.sector(session.run.game)
    const lastWave = Forces.waves.length
    const post = Siege.create(mode, 0).hero
    const seasoned = Object.keys(Forces.modes).some(id => SiegeSave.record(id, storage).shields)
    const hintSlot = 'xeno-watch:siege-hints:1'

    root.innerHTML = skeleton
    const at = name => root.querySelector('.siege-' + name)
    const board = at('board'), world = at('world'), panel = at('panel'), note = at('note'), menu = at('menu')
    const shields = at('shields'), threat = at('threat'), reach = at('reach'), beacon = at('beacon')
    const field = SiegeArt.field(at('field'))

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
    let choosing = false
    let losses = []
    let ruins = []
    let rescue = null
    let warned = false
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
    const advanced = () => engine.unlocked(session.run.game, evolveAfter)
    const airborne = ({ ufo }) => ufo?.status === 'incoming' || ufo?.status === 'flying'
    const isBoss = type => !!rules.enemies[type].barrier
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
      if (selected !== null) return game.towers[selected] ? 'squad' : 'site'
      if (!fit.fixed && offers(run) && (choosing || game.phase === 'ready' && later !== offers(run))) return 'choice'
      return game.phase !== 'running' ? 'command' : paused ? 'orders' : 'battle'
    }

    const overview = run => ['command', 'orders', 'battle'].includes(scene(run))
    const opened = run => fit.fixed || (ended() ? !away : briefing || !overview(run))
    const nameOf = tower => Forces.units[tower.unit].name + (tower.platoon ? ' platoon' : '')
    const portrait = ({ unit, platoon }) => SiegeArt.icon(unit, { platoon: !!platoon })

    function shipName(type) {
      return isBoss(type) ? Forces.waves[upcoming(session.run.game) - 1].name : shipNames[type]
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

    function brief() {
      const open = !briefing
      if (ended()) away = !away
      else if (scene() === 'choice') dismiss()
      else select(null)
      briefing = open
      tone(open ? 440 : 330, .07, 1.2)
    }

    function tapSite(pad) {
      if (ended()) return
      const { run } = session
      if (merging !== null && Siege.partners(run, merging).includes(pad)) return merge(merging, pad)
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
      if (had && !run.paused && !squadsNear(run, destination(run))) say('No squads in your ring there')
    }

    const openSite = run => SiegeAdvice.site(run, destination(run))

    const trainable = ({ game }, tower) => engine.stats(tower, game).next.some(id =>
      Forces.units[id].cost <= game.gold && (Forces.units[id].next.length || advanced()))

    function siteLabel(run, pad, rallied) {
      const tower = run.game.towers[pad]
      const notes = !tower ? ['Empty'] : [nameOf(tower),
        ...(tower.pin > 0 ? ['pinned'] : []), ...(rallied ? ['rallied'] : []), ...(trainable(run, tower) ? ['training ready'] : [])]
      return 'Site ' + (pad + 1) + '. ' + notes.join(', ')
    }

    function train(pad, id) {
      const { cost, name, next } = Forces.units[id]
      const shortage = cost - session.run.game.gold
      if (!next.length && !advanced()) return refuse('Advanced training opens after wave ' + evolveAfter)
      if (shortage > 0) return refuse('Need ' + shortage + ' more credits')
      if (!command(id === recruit ? { kind: 'build', pad } : { kind: 'upgrade', pad, id })) return
      const { run } = session
      const [x, y] = pads[pad]
      if (!run.paused) field.animate([{ kind: 'build', x, y }], run)
      flash(sites[pad], '#b6ff5c')
      say(name + (id === recruit ? ' ready' : ' trained'))
      settle(400)
      if (next.length) tone(id === recruit ? 300 : 440, .16, 2.2)
      else chime(392, 523, 784)
    }

    function merge(pad, from) {
      const [x, y] = pads[from]
      const { name } = Forces.units[session.run.game.towers[pad].unit]
      if (!command({ kind: 'merge', pad, from })) return
      select(pad)
      field.animate([{ kind: 'build', x: pads[pad][0], y: pads[pad][1] }], session.run)
      flash(sites[pad], '#b6ff5c')
      if (!reducedMotion.matches) {
        const mover = el('span', 'siege-mover', SiegeArt.icon(session.run.game.towers[pad].unit))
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

    function rebuild({ pad, unit, target }) {
      const { bought } = replacement({ unit })
      if (!bought.length) return refuse('Need ' + (Forces.units[recruit].cost - session.run.game.gold) + ' more credits')
      for (const id of bought) command(id === recruit ? { kind: 'build', pad } : { kind: 'upgrade', pad, id })
      if (target) command({ kind: 'aim', pad, id: target })
      ruins = ruins.filter(ruin => ruin.pad !== pad)
      const [x, y] = pads[pad]
      if (!session.run.paused) field.animate([{ kind: 'build', x, y }], session.run)
      flash(sites[pad], '#b6ff5c')
      say(Forces.units[bought.at(-1)].name + ' ready')
      chime(330, 494, 659)
    }

    // As far back up the lost squad's training as the credits reach.
    function replacement({ unit }) {
      const bought = []
      let cost = 0
      for (const id of SiegeAdvice.lineage(unit)) {
        if (cost + Forces.units[id].cost > session.run.game.gold) break
        cost += Forces.units[id].cost
        bought.push(id)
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
      losses = Siege.doomed(run).map(pad => ({ pad, ...run.game.towers[pad] }))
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

    function launch() {
      const { game } = session.run
      if (!game.towers.some(Boolean)) {
        if (game.gold >= Forces.units[recruit].cost) return refuse('Recruit a squad first')
        if (session.canUndo()) return refuse('Undo a sale to keep a squad')
      }
      if (!command({ kind: 'start' })) return
      select(null)
      leaks = new Map()
      choosing = warned = false
      quietSince = 0
      const boss = engine.fleet(game, game.wave).some(group => isBoss(group.type))
      const { name } = Forces.waves[game.wave - 1]
      if (session.run.ufo) say('Bonus UFO on its way. Shoot it down for alien tech, or let it pass', { seconds: 4 })
      else say(boss ? name + ' incoming' : 'Wave ' + game.wave + '. ' + name)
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
      const missing = strike.charge - run.game.charge
      refuse(missing > 0 ? plural(missing, 'more kill') + ' to charge' : shielded(run) ? 'Move in and strike' : 'No ships in reach. Walk closer')
    }

    function intercept() {
      if (!command({ kind: 'intercept' })) return
      say(session.run.intercept ? 'Squads in reach fire at the UFO' : 'Squads are back on the road')
      tone(session.run.intercept ? 620 : 410, .12)
    }

    function renew(text) {
      select(null)
      preview = arming = rescue = briefed = later = null
      choosing = away = false
      leaks = new Map()
      losses = []
      ruins = []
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

    const firstStrike = Command.ranks.find(rank => rank.strike)

    const shielded = run => run.game.enemies.find(enemy => enemy.barrier > 0)
    const unmoved = ({ hero }) => !hero.target && hero.x === post.x && hero.y === post.y
    // The first walk is the lesson the whole campaign rests on.
    const lesson = run => !seasoned && run.game.wave <= 1 && unmoved(run) && run.game.towers.some(Boolean)

    // The one line the closed briefing shows.
    function headline(run) {
      const { game } = run
      if (ended()) return game.phase === 'won' ? 'Vega Rift is safe' : 'The base fell on wave ' + game.wave
      const lesson = coach(run)
      if (lesson) return lesson[0]
      const threat = SiegeAdvice.threat(run)
      if (threat) return threat.title
      return upcoming(game) === Forces.rift.announce ? 'Next wave the rift opens' : Forces.waves[upcoming(game) - 1].name
    }

    function coach(run) {
      const { game } = run
      const squads = game.towers.filter(Boolean)
      const boost = rounded(Siege.kit(run).local) + ' times as fast.'
      if (lesson(run)) return ['Walk your hero here', 'Squads inside the gold ring fire ' + boost, 'walk']
      if (game.wave === 0) {
        if (!squads.length) return ['Recruit your first squad', 'It lands at the glowing +. Tap any other + to pick the spot.']
        if (!Siege.rallied(run).length) return ['Walk to your squad', 'Tap the ground beside it. Squads inside the gold ring fire ' + boost]
        if (!seasoned) return ['Follow the fight', 'That’s your job all game. Add or train a squad, then start wave 1.']
      }
      if (game.wave === evolveAfter && !squads.some(tower => !Forces.units[tower.unit].next.length)) {
        return ['Advanced weapons are open', 'Tap a trained squad and spend your ' + evolveCost + ' bonus credits.']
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
      return row && tower && SiegeAdvice.lineage(tower.unit).includes(row.unit) ? row : null
    }

    function army({ game: { towers } }) {
      const row = el('div', 'siege-army')
      row.setAttribute('role', 'group')
      row.setAttribute('aria-label', 'Your squads')
      row.toggleAttribute('data-crowded', towers.filter(Boolean).length > 3)
      if (!towers.every(Boolean)) {
        const { cost } = Forces.units[recruit]
        const enlist = button('siege-enlist', () => train(openSite(session.run), recruit), SiegeArt.icon(recruit),
          el('span', 'siege-copy', el('b', '', 'Recruit', el('span', '', ' Infantry')), el('small', '', 'Lands at the glowing +')), price(cost))
        bind(run => mark(enlist, 'aria-label', 'Recruit Infantry at site ' + (openSite(run) + 1) + ' for ' + cost + ' credits'))
        row.append(offer(enlist, cost))
      }
      for (const [pad, tower] of towers.entries()) {
        if (!tower) continue
        const part = el('span')
        const deeds = el('small')
        const chip = button('siege-chip', () => select(pad), portrait(tower),
          el('b', '', Forces.units[tower.unit].name), deeds, el('span', 'siege-worth', part))
        chip.title = nameOf(tower)
        bind(run => {
          const rallied = Command.inRing(run, Siege.kit(run), pad)
          const best = Math.max(1, ...run.tally.map(row => row?.damage || 0))
          const row = record(run, pad), pinned = run.game.towers[pad]?.pin > 0
          fill(part, (row?.damage || 0) / best)
          write(deeds, pinned ? 'Pinned' : plural(row?.kills || 0, 'kill'))
          mark(chip, 'data-pinned', pinned ? '' : null)
          mark(chip, 'aria-label', siteLabel(run, pad, rallied))
          mark(chip, 'data-rallied', rallied ? '' : null)
          mark(chip, 'data-trainable', trainable(run, run.game.towers[pad]) ? '' : null)
        })
        row.append(offer(chip))
      }
      return row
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
          detail: facts(...(locked ? [el('span', 'siege-lock', 'Opens after wave ' + evolveAfter)] : []),
            now ? change('Damage', now.damage, shot.damage) : el('span', '', 'Damage ' + shot.damage),
            el('span', '', before, after, '/s'), el('span', 'siege-minor', 'Range ' + shot.range), ...traits(shot))
        })
      }))
      group.toggleAttribute('data-many', ids.length > 2)
      return group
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
      return el('span', '', 'Improves ' + better.length + ' of ' + plural(squads.length, 'squad'))
    }

    function decisions(run) {
      const list = []
      const skills = Siege.choices(run)
      if (run.salvage) {
        list.push(decision('Claim one alien upgrade', 'It lasts the whole campaign. Choose now or later.',
          Siege.salvageChoices(run).map(id =>
            card({ ...Forces.salvage[id], icon: techIcon(id), detail: facts(upgraded(run, id)), act: () => claimTech(id) }))))
      }
      if (skills.length) {
        const rank = Command.ranks.find(r => r.choice === run.skills.length)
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

    function rail({ game }) {
      const now = upcoming(game)
      return el('ol', 'siege-rail', ...Forces.waves.map(({ name }, i) => {
        const number = i + 1
        const boss = engine.fleet(game, number).find(group => isBoss(group.type))
        const stop = el('li', '', boss ? picture(Art[boss.type]) : number === Forces.flyover.wave ? SiegeArt.icon('ufo') : String(number))
        stop.title = 'Wave ' + number + '. ' + name
        stop.toggleAttribute('data-done', number < now)
        if (number === now) stop.setAttribute('aria-current', 'step')
        return stop
      }))
    }

    // While a fight runs, each choice is one line that holds the fight and opens it.
    function prompts(run) {
      const rank = Siege.choices(run).length && Command.ranks.find(r => r.choice === run.skills.length)
      return [run.salvage && 'Claim an alien upgrade', rank && rank.name + '. ' + rank.perk].filter(Boolean)
        .map(text => button('siege-prompt', openChoice, text))
    }

    const standing = run => ruins.filter(({ pad }) => !run.game.towers[pad])

    function repairs(run) {
      const lost = standing(run)
      if (!lost.length) return []
      return [el('section', 'siege-rebuild', el('h2', '', 'Rebuild'), el('div', 'siege-cards', ...lost.map(ruin => {
        const { bought, cost } = replacement(ruin)
        const { name } = Forces.units[bought.at(-1) || recruit]
        const full = Forces.units[ruin.unit].name
        const node = button('siege-card', () => rebuild(ruin), el('span', 'siege-side', SiegeArt.icon(bought.at(-1) || recruit)),
          el('span', 'siege-copy', el('b', '', name), price(cost || Forces.units[recruit].cost)),
          el('span', 'siege-text', name === full ? 'Back on site ' + (ruin.pad + 1) + '.' : 'A start on your ' + full + ' at site ' + (ruin.pad + 1) + '.'))
        return offer(node, cost || Forces.units[recruit].cost)
      })))]
    }

    function contractCard(run) {
      const deal = Siege.contract(run)
      if (!deal) return []
      const { name, text, ships } = deal
      const node = button('siege-tool', signContract, run.contract ? 'Drop it' : 'Accept')
      mark(node, 'aria-pressed', run.contract)
      bind(() => { node.disabled = settling() })
      const section = el('section', 'siege-contract',
        el('div', '', el('h2', '', 'Contract. ' + name),
          el('p', '', ...[...new Set(ships.map(({ type }) => type))].map(type => picture(Art[type])), text + ' No credits, but clearing it earns ', el('b', '', 'an alien upgrade'), '.')), node)
      section.toggleAttribute('data-accepted', run.contract)
      return [section]
    }

    function threatCard({ type, title, text }) {
      return el('section', 'siege-warning', picture(Art[type]), el('div', '', el('h3', '', title), el('p', '', text)))
    }

    function forecast(run) {
      if (upcoming(run.game) !== Forces.rift.announce) return []
      return [el('section', 'siege-warning siege-forecast', glyph('rift'), el('div', '', el('h3', '', 'Next wave the rift opens'),
        el('p', '', 'Some ships will land at the green crack on the top road, past your front squads.')))]
    }

    function owned({ game }) {
      return game.tech.length ? [el('section', 'siege-loot', el('h3', '', 'Alien upgrades'), ...game.tech.map(id =>
        el('p', '', techIcon(id), el('span', '', el('b', '', Forces.salvage[id].name), Forces.salvage[id].text))))] : []
    }

    function outlook(run) {
      const { game } = run
      const number = upcoming(game)
      const wave = Forces.waves[number - 1]
      const lesson = coach(run)
      // The opening lessons stand alone. Later ones never replace the warning about the coming wave.
      const threat = !(lesson && !game.wave) && SiegeAdvice.threat(run)
      briefed = threat && { title: 'Wave ' + number + '. ' + wave.name, threat }
      const special = number === Forces.flyover.wave || !threat
      const [title, text, art] = lesson || ['Wave ' + number + '. ' + wave.name, special ? wave.text : '']
      const section = el('section', 'siege-brief', el('h2', '', ...(art ? [glyph(art)] : []), title), ...(text ? [el('p', '', text)] : []),
        ...(threat ? [threatCard(threat)] : []))
      return section
    }

    // Tall panels keep the threat where it stood while planning.
    function reminder({ game }) {
      return game.phase === 'running' && briefed ? [el('section', 'siege-brief siege-kept', el('h2', '', briefed.title), threatCard(briefed.threat))] : []
    }

    function lastWord({ game: { phase } }, row) {
      return (phase === 'running' ? 'This wave: ' : 'Last wave: ') + row.damage + ' damage, ' + plural(row.kills, 'kill')
    }

    function heroCard(run) {
      const rank = Command.ranks[run.rank], next = Command.ranks[run.rank + 1]
      const medal = el('span', 'siege-medal', SiegeArt.icon('hero'))
      const progress = el('span', 'siege-merit'), rally = el('p', 'siege-rally')
      bind(now => {
        const squads = Siege.rallied(now).length
        const kit = Siege.kit(now)
        write(progress, next ? now.merit + ' of ' + next.merit + ' merit' : 'Top rank')
        medal.style.setProperty('--merit', percent(next ? (now.merit - rank.merit) / (next.merit - rank.merit) : 1))
        write(rally, squads ? plural(squads, 'squad') + ' in your ring ' + (squads === 1 ? 'fires ' : 'fire ') + rounded(kit.local) + ' times as fast'
          : now.game.towers.some(Boolean) ? 'No squads in your ring. Tap the ground beside one.' : 'No squads in your ring yet.')
        mark(rally, 'data-active', squads ? '' : null)
      })
      const section = el('section', 'siege-hero', medal, el('div', '', el('h3', '', rank.name, progress), rally))
      if (next) section.append(el('p', 'siege-next', next.name + ' at ' + next.merit + ' merit. ' + next.perk + '.'))
      return section
    }

    function manifest() {
      return el('ul', 'siege-manifest', ...[...ships.keys()].map(type => {
        const count = el('b')
        bind(() => write(count, shipName(type) + ' ×' + ships.get(type)))
        return el('li', '', picture(Art[type]), el('span', '', count, quirk(type)),
          el('span', 'siege-cost', '−' + rules.enemies[type].lives, picture(Art.heart)))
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

    const armyKey = ({ game }) => game.towers.map(tower => tower && tower.unit + (tower.platoon ? '+' : ''))
    const ruinKey = run => standing(run).map(ruin => [ruin.pad, replacement(ruin).bought.length])

    function orders(run) {
      return [...heading('Wave ' + run.game.wave), rail(run), army(run), ...repairs(run), ...decisions(run), heroCard(run), ...reminder(run), ...owned(run)]
    }

    const views = {
      command: {
        key: run => [run.game.wave, run.rank, Siege.choices(run), run.salvage, run.contract, run.game.tech, coach(run), armyKey(run), ruinKey(run),
          [...ships.keys()]],
        draw: run => [
          ...heading('Briefing'), rail(run), army(run), ...repairs(run), ...decisions(run), outlook(run), ...contractCard(run), ...forecast(run), heroCard(run), ...owned(run), manifest()
        ]
      },
      orders: {
        key: run => [run.rank, Siege.choices(run), run.salvage, run.game.tech, armyKey(run), ruinKey(run)],
        draw: orders
      },
      battle: {
        key: run => [run.rank, Siege.choices(run), run.salvage, armyKey(run), ruinKey(run), lesson(run), run.game.tech],
        draw(run) {
          const [title, text, art] = lesson(run) ? coach(run) : []
          return [...heading('Wave ' + run.game.wave), rail(run), army(run), ...repairs(run), ...prompts(run),
            ...(title ? [el('section', 'siege-brief', el('h2', '', glyph(art), title), el('p', '', text))] : []), heroCard(run), ...reminder(run), ...owned(run)]
        }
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
            el('p', '', 'Bosses survive, minus their barrier and ' + percent(bossDamage) + ' of their hull. You get one nuke all campaign.'),
            ...(lost.length ? [el('p', '', el('b', '', (lost.length === 1 ? 'You lose this squad' : 'You lose these ' + lost.length + ' squads') + ' and get ' + Siege.refund(run) + ' credits to rebuild.'))] : []),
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
          const { next } = Forces.units[recruit]
          const paths = el('div', 'siege-paths', ...next.map(id => el('span', '', SiegeArt.icon(id), Forces.units[id].name)))
          return [
            el('div', 'siege-head', el('h2', '', 'Recruit here'), closeButton()),
            el('div', 'siege-recruit', training(selected, [recruit])),
            el('div', 'siege-tray', summon(selected)),
            el('p', 'siege-becomes', 'Infantry can train as'), paths
          ]
        }
      },
      squad: {
        key: run => [selected, armyKey(run)[selected], advanced(), run.game.tech, run.game.phase, Siege.partners(run, selected)],
        draw(run) {
          const pad = selected
          const tower = run.game.towers[pad]
          const shot = engine.stats(tower, run.game)
          const { next } = shot
          const rate = el('span', 'siege-rate')
          const { cycle, group } = aimControls(pad)
          let sure = false
          const sale = el('span', '', 'Sell')
          const selling = button('siege-tool', () => {
            if (session.run.game.phase !== 'running' || sure) return sell(pad, shot)
            sure = true
            write(sale, 'Tap again to sell')
          }, sale, price(shot.sell))
          const worth = el('p', 'siege-record')
          bind(now => {
            const boost = Command.boost(now, Siege.kit(now), pad)
            const row = record(now, pad)
            write(rate, perSecond(shot, boost) + '/s' + (boost > 1 ? ' ' + times(boost) : ''))
            mark(rate, 'data-active', boost > 1 ? '' : null)
            write(worth, row ? lastWord(now, row) : '')
          })
          const join = Siege.partners(run, pad).length ? [button('siege-tool siege-join', () => pickPartner(pad), 'Form platoon')] : []
          return [
            el('div', 'siege-head siege-squad', portrait(tower), el('h2', '', nameOf(tower)),
              el('p', '', el('span', '', 'Damage ' + shot.damage), rate, el('span', 'siege-minor', 'Range ' + shot.range)), cycle, closeButton()),
            worth,
            group,
            next.length ? training(pad, next)
              : el('div', 'siege-mastered', facts(...traits(shot)), el('p', '', tower.platoon ? 'Two squads firing as one. A platoon can’t take an advanced weapon.' : shot.text)),
            el('div', 'siege-tray', summon(pad), ...join, selling)
          ]
        }
      },
      lost: {
        key: run => [run.game.wave],
        draw(run) {
          const { game } = run
          const rows = run.tally.map((row, pad) => row && { ...row, pad }).filter(row => row?.damage)
          const best = rows.length && rows.reduce((a, b) => b.damage > a.damage ? b : a)
          return [
            ...(fit.fixed ? [] : [closeButton()]),
            el('section', 'siege-result', el('h2', '', 'The base fell on wave ' + game.wave)),
            el('ul', 'siege-leaks', ...[...leaks].map(([type, count]) => el('li', '', picture(Art[type]), el('b', '', '×' + count),
              el('span', 'siege-sr', shipName(type) + ' got through'), el('span', 'siege-cost', '−' + count * rules.enemies[type].lives, picture(Art.heart))))),
            el('section', 'siege-counter', el('h3', '', 'Try this'), el('p', '', SiegeAdvice.counter(run, leaks))),
            ...(best ? [el('p', 'siege-best', SiegeArt.icon(best.unit), el('span', '', el('b', '', 'Best squad: ' + Forces.units[best.unit].name),
              best.damage + ' damage, ' + plural(best.kills, 'kill')))] : []),
            verdicts(), el('div', 'siege-tray', button('siege-tool', shareResult, 'Share result'))
          ]
        }
      },
      won: {
        key: () => [],
        draw(run) {
          const { game } = run
          const other = Object.keys(Forces.modes).find(id => id !== mode)
          const best = SiegeSave.record(mode, storage)
          const now = Siege.medals(run)
          const next = SiegeAdvice.goal(run, [...best.medals, ...now.filter(({ state }) => state === 'earned').map(({ id }) => id)])
          const fresh = id => now.some(medal => medal.id === id && medal.state === 'earned')
          return [
            ...(fit.fixed ? [] : [closeButton()]),
            el('section', 'siege-result siege-victory',
              el('div', 'siege-roster', SiegeArt.icon('hero'), ...game.towers.filter(Boolean).map(portrait)),
              el('h2', '', 'Vega Rift is safe'),
              el('p', '', game.lives + ' of ' + rules.lives + ' shields left on ' + Forces.modes[mode].name + '. ' +
                (best.shields > game.lives ? 'Your best is ' + best.shields + '.' : 'That’s your best.'))),
            medals(id => fresh(id) ? 'earned' : best.medals.includes(id) ? 'kept' : 'open'),
            el('p', 'siege-goal', next ? next.text : mode === 'veteran' ? 'Every medal is yours. Nobody holds the rift better.' : 'Every medal is yours. Veteran is waiting.'),
            el('div', 'siege-tray', button('siege-tool', shareResult, 'Share result'), link('siege-tool', other, 'Play ' + Forces.modes[other].name)),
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
        text: SiegeShare.result({ mode, won: run.game.phase === 'won', shields: run.game.lives, wave: run.game.wave, medals: Siege.medals(run) }),
        url: SiegeShare.link(mode)
      }
      const show = () => openMenu('result', message)
      if (navigator.share) Invite.send(message, show)
      else show()
    }

    function link(name, campaign, ...content) {
      const node = el('a', 'button ' + name, ...content)
      node.href = '?campaign=' + campaign
      return node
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
      const boss = game.enemies.find(enemy => isBoss(enemy.type))
      if (boss) {
        const { barrier, barriers = 1 } = rules.enemies[boss.type]
        return {
          key: boss.type + boss.phases, art: Art[boss.type], name: shipName(boss.type), hp: boss.hp, maxHp: boss.maxHp,
          barrier: boss.barrier || 0, barrierMax: barrier,
          stops: Array.from({ length: boss.phases }, (_, i) => (i + 1) / (barriers + 1))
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
        (run.salvage ? 'Claim alien tech' : Siege.choices(run).length && Command.ranks.find(r => r.choice === run.skills.length).perk)
      const lost = !fit.fixed && !flying && !waiting && name === 'battle' && standing(run).length
      call.hidden = !flying && !waiting && !lost
      answer = flying ? intercept : waiting ? openChoice : brief
      mark(call, 'aria-pressed', flying ? run.intercept : null)
      write(callText, flying ? run.intercept ? 'Stand down' : 'Intercept' : waiting || (lost ? 'Rebuild' : ''))
      const reachable = flying && pads.filter((_, pad) => Siege.canReachUfo(run, pad)).length
      write(callNote, !flying ? '' : run.ufo.status === 'incoming' ? 'arriving' : reachable + ' in reach')
    }

    const steps = {
      ready: { icon: 'play', text: 'Start', act: launch },
      running: { icon: 'pause', text: 'Pause', act: pause },
      paused: { icon: 'play', text: 'Resume', act: pause },
      lost: { icon: 'retry', text: 'Retry with my plan', act: () => retry(true) },
      won: { icon: 'play', text: 'Play again', act: () => openMenu('restart') },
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
    const nukeText = el('b')
    const bomb = button('siege-nuke', armNuke, glyph('nuke'), nukeText)
    const again = button('siege-again', () => retry(false), 'Plan again')
    const { cost: wage } = Forces.units[recruit]
    const hire = button('siege-hire', () => train(openSite(session.run), recruit), el('b', '', 'Recruit'), price(wage))
    let detour = null
    const homeward = button('siege-back', () => goBack(detour.wave))
    at('actions').append(pace, again, go, hire, back, power, bomb, homeward)

    // One nuke a campaign. It stays quiet until the base is close to falling.
    function showNuke(run) {
      const { game } = run
      const held = game.phase === 'running' && !run.nuked && engine.unlocked(game, Forces.nuke.after)
      const boss = game.enemies.find(enemy => isBoss(enemy.type))
      const urgent = game.lives <= rules.lives * .4 || boss && boss.distanceAlongPath > boss.remaining
      bomb.hidden = !held
      const state = !held ? 'none' : arming ? 'armed' : urgent ? 'urgent' : 'held'
      mark(at('actions'), 'data-nuke', state)
      write(nukeText, arming ? 'Nuke them' : 'Nuke')
      mark(bomb, 'aria-label', arming ? 'Confirm the nuke' : 'Nuke. Destroys every ship and two squads')
      mark(bomb, 'aria-disabled', held && !arming && !Siege.canNuke(run) ? 'true' : null)
    }

    function showPower(run) {
      const { strike } = Siege.kit(run)
      const { charge, enemies } = run.game
      const boss = enemies.find(enemy => enemy.barrier > 0)
      const breaks = strike && boss && Math.hypot(boss.x - run.hero.x, boss.y - run.hero.y) <= strike.radius
      const ready = Siege.canBarrage(run)
      const state = !strike ? 'locked' : run.queued ? 'queued' : charge < strike.charge ? 'charging'
        : boss && !breaks ? 'far' : !ready ? 'waiting' : breaks ? 'breaker' : 'ready'
      const notes = {
        locked: 'at ' + firstStrike.name, queued: 'Queued', charging: strike && charge + '/' + strike.charge,
        far: 'Move in first', waiting: 'No ships near', breaker: 'Hits barrier', ready: 'Hits ' + engine.strikeCount(run.game, run.hero)
      }
      mark(power, 'data-state', state)
      write(powerName, weaponName(strike))
      write(powerNote, notes[state])
      fill(powerFill, strike ? charge / strike.charge : 0)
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
      mark(go, 'data-early', now === 'ready' && !run.game.towers.some(Boolean) && run.game.gold >= Forces.units[recruit].cost ? '' : null)
      back.hidden = now !== 'ready'
      back.disabled = !session.canUndo()
      hire.hidden = now !== 'ready' || run.game.towers.every(Boolean)
      hire.disabled = settling()
      mark(hire, 'aria-disabled', wage > run.game.gold ? 'true' : null)
      mark(hire, 'data-suggest', run.game.towers.some(Boolean) ? null : '')
      mark(at('actions'), 'data-hire', hire.hidden ? null : '')
      power.hidden = now !== 'running' && now !== 'paused'
      pace.hidden = ended() || !!arming
      write(pace, speed + '×')
      mark(pace, 'aria-label', 'Speed ' + speed + '×')
      showPower(run)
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
      const next = overview(run) && !lesson(run) && game.gold >= Forces.units[recruit].cost ? openSite(run) : null
      const glow = game.towers.some(Boolean) ? '' : 'first'
      const kit = Siege.kit(run)
      sites.forEach((site, pad) => {
        const tower = game.towers[pad]
        mark(site, 'aria-label', siteLabel(run, pad, Command.inRing(run, kit, pad)))
        mark(site, 'aria-pressed', selected === pad)
        mark(site, 'data-suggest', pad === next ? glow : null)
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
      if (preview) {
        const squads = squadsNear(run, [preview.x, preview.y])
        text = squads ? 'Release to rally ' + plural(squads, 'squad') : 'Release to move here'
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
        const charged = strike && game.charge >= strike.charge && !run.queued
        return charged && away(boss.x, boss.y) > strike.radius ? { kind: 'strike', x: boss.x, y: boss.y, text: 'Move in and strike' } : null
      }
      if (rescue !== null && game.towers[rescue]?.pin > 0) {
        const [x, y] = beside(rescue)
        return { kind: 'walk', x, y, text: 'Free them' }
      }
      if (lesson(run)) return { kind: 'walk', ...SiegeAdvice.footprint(run), text: 'Walk here' }
      return seasoned || game.phase !== 'running' || game.wave > 2 || run.hero.target ? null : strayed(run, away, ring)
    }

    // New players tend to park. Once the ships have left the ring for a while, point at the fight.
    function strayed(run, away, ring) {
      const { game, frame } = run
      const lead = game.enemies.find(enemy => enemy.distanceAlongPath > 66)
      const passed = lead && lead.distanceAlongPath > SiegeAdvice.along(run) + ring
      if (!passed || game.enemies.some(enemy => away(enemy.x, enemy.y) < ring)) quietSince = frame
      if (!passed || frame - quietSince < 60) return null
      const { x, y } = engine.locate(game, lead.distanceAlongPath + Math.min(70, lead.remaining))
      return { kind: 'walk', x, y, text: 'Follow them' }
    }

    let pointed = null
    function showBeacon(run) {
      pointed = findBeacon(run)
      beacon.hidden = !pointed
      if (!pointed) return
      if (beacon.dataset.kind !== pointed.kind) {
        beacon.dataset.kind = pointed.kind
        beacon.querySelector('i').replaceChildren(glyph(pointed.kind === 'strike' ? 'aim' : 'walk'))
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
      write(at('wave').querySelector('b'), 'Wave ' + upcoming(game) + '/' + lastWave)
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
        if (tower) sound.shot(SiegeArt.weapon(tower.unit))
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
        say(Forces.units[session.run.game.towers[pad].unit].name + ' pinned. Walk to your squad to free it', { seconds: 3 })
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
      nuke({ pads: gone }) {
        ruins = losses.filter(({ pad }) => gone.includes(pad))
        losses = []
        slow = 0
        dilate(.9)
        sound.nuke()
      },
      leak({ type }) {
        leaks.set(type, (leaks.get(type) || 0) + 1)
        say(shipName(type) + ' got through. −' + plural(rules.enemies[type].lives, 'shield'))
        flash(shields, '#d4315f')
        tone(230, .25, .25)
      },
      promote({ rank }) {
        const { name, perk } = Command.ranks[rank]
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
        say('Barrier up. ' + (strike ? weaponName(strike) + ' charged' : 'Every squad on it'), { seconds: 3 })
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
        say('Wave ' + wave + ' cleared\n' + (waveDamage ? plural(waveDamage, 'shield') + ' lost' : 'No shields lost'), { big: true })
        if (session.run.game.phase !== 'won') chime(523, 659, 784)
      },
      won() {
        settle(900)
        select(null)
        say('Vega Rift is safe', { seconds: 4, big: true })
        chime(392, 523, 659, 784, 1047)
      },
      lost() {
        settle(900)
        select(null)
        say('Base overrun', { seconds: 3, big: true })
        chime(294, 247, 196, 147)
      },
      pop({ type, nuke }) {
        if (nuke) return
        if (isBoss(type)) sound.bossDown()
        else sound.kill(session.run.game.pops)
      }
    }

    function react(events) {
      if (!events.length) return
      field.animate(events, session.run)
      for (const event of events) reactions[event.kind]?.(event)
    }

    function arrivals({ game }) {
      return game.enemies.filter(enemy => isBoss(enemy.type) && !bosses.has(enemy)).map(enemy => {
        bosses.add(enemy)
        return { kind: 'boss', type: enemy.type, name: shipName(enemy.type), x: enemy.x, y: enemy.y }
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
      const rate = holding ? 1 : slow > 0 ? .25 : speed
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
        doomed: arming ? Siege.doomed(session.run) : [], partners: merging === null ? [] : Siege.partners(session.run, merging)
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
      if (!fit.fixed && opened(session.run)) return dismiss()
      if (ended()) return
      const { x, y } = aimed || spot(event)
      const { run } = session
      if (run.ufo?.status === 'flying' && Math.hypot(x - run.ufo.x, y - run.ufo.y) < 70) return intercept()
      if (pointed && Math.hypot(x - pointed.x, y - pointed.y) < 60) return walkToBeacon(run)
      select(null)
      walk(x, y)
    }

    function walkToBeacon(run) {
      const boss = pointed.kind === 'strike' && shielded(run)
      // A walking boss moves on while the hero runs, so meet it further down the road.
      const { x, y } = boss ? engine.locate(run.game, boss.distanceAlongPath + Math.min(70, boss.remaining)) : pointed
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

    const pages = {
      menu() {
        const { game } = session.run
        const sound = button('siege-sound', toggleSound, glyph('sound'), 'Sound')
        const music = button('siege-sound siege-music', toggleMusic, glyph('music'), 'Music')
        const again = button('', () => closeMenu(() => retry(false)), 'Retry wave ' + upcoming(game))
        again.disabled = game.phase === 'won' || game.phase === 'ready' && !session.canUndo()
        const others = Object.keys(Forces.modes).filter(id => id !== mode).map(id => {
          const saved = SiegeSave.summary(id, storage)
          return link('', id, 'Play ' + Forces.modes[id].name, el('small', '', saved ? saved.won ? 'Won' : 'On wave ' + saved.wave : 'New campaign'))
        })
        const best = SiegeSave.record(mode, storage)
        const way = game.phase === 'running' ? null : wayBack()
        const earlier = way ? [button('', () => openMenu('back', way), 'Go back to wave ' + way.wave, el('small', '', 'with ' + plural(way.shields, 'shield')))] : []
        const back = el('a', 'button siege-home', 'Back to my campaign')
        back.href = home
        return [
          menuTitle(visiting ? 'A shared run' : Forces.modes[mode].name + ' campaign'),
          el('p', '', visiting ? 'Nothing here is saved. Your own campaign is safe where you left it.'
            : session.persistent ? 'Your progress saves on this device after every plan and every wave.' : 'Saving is unavailable here. Keep this tab open.'),
          ...(best.shields && !visiting ? [el('p', 'siege-bests', 'Best win: ' + best.shields + ' of ' + rules.lives + ' shields'),
            medals(id => best.medals.includes(id) ? 'earned' : 'open')] : []),
          el('div', 'siege-list', keepPlaying(), ...(visiting ? [back] : []), again, ...earlier, button('', () => openMenu('help'), 'How to play'), sound, music,
            button('', () => openMenu('share'), 'Share'), button('', () => openMenu('feedback'), 'Tell the makers'),
            button('', () => openMenu('restart'), 'Restart'),
            ...others, link('', 'classic', 'Play Classic', el('small', '', RULES.waves.length + ' waves')))
        ]
      },
      help() {
        const { pin } = rules
        const lessons = [
          [SiegeArt.icon('hero'), 'Follow the fight', 'Tap the ground to walk, or drag. Squads in your gold ring fire faster, and their kills promote you.'],
          [SiegeArt.icon('demolition'), 'Train', 'Tap a squad to train or aim it. The bar under it shows its share of the damage.'],
          [SiegeArt.icon('gunner', { platoon: true }), 'Form platoons', 'Merge two identical trained squads. They hit harder but never take an advanced weapon.'],
          [glyph('pause'), 'Pause any time', 'Recruit, train, aim and move while the ships stand still.'],
          [glyph('barrage'), 'Strike', firstStrike.name + ' unlocks a barrage around your hero. Kills charge it, and it breaks a barrier in one hit.'],
          [picture(Art[pin.type]), 'Free pinned squads', 'From wave ' + pin.from + ' Gunships pin squads for ' + pin.hold + 's. Stand beside one to free or guard it.'],
          [SiegeArt.icon('ufo'), 'Earn alien upgrades', 'Shoot down the wave ' + Forces.flyover.wave + ' UFO, or accept a contract and clear its extra ships.'],
          [glyph('nuke'), 'One nuke', 'Yours after wave ' + Forces.nuke.after + '. It clears the road and costs you ' + Forces.nuke.squads + ' squads.']
        ]
        const keys = 'Space starts and pauses. Arrow keys walk. B fires a barrage. N readies the nuke, and N again confirms. A changes aim. M forms a platoon. I intercepts. 1 to 5 train the open squad. Z undoes. Esc closes a squad.'
        return [
          menuTitle('How to play'),
          el('div', 'siege-lessons', ...lessons.map(([art, title, text]) => el('div', '', art, el('p', '', el('b', '', title), text)))),
          el('p', 'siege-keys', keys), el('div', 'siege-list', keepPlaying('Got it'))
        ]
      },
      share() {
        const { name } = Forces.modes[mode]
        const run = SiegeShare.current(mode, storage)
        const plain = SiegeShare.link(mode), mine = SiegeShare.link(mode, run)
        const invite = { text: 'Can you hold Vega Rift for ten waves on ' + name + '?', url: plain }
        const list = [menuTitle('Challenge a friend'), el('p', '', 'They start their own ' + name + ' campaign.'), ...outbox(() => invite)]
        const actions = [keepPlaying()]
        if (mine !== plain) {
          const { game } = session.run
          const picksUp = { text: 'Take over my ' + name + ' campaign at wave ' + upcoming(game) + '.', url: mine }
          actions.push(button('', () => openMenu('result', picksUp, 'Send this run'), 'Send my run instead'))
        }
        return [...list, el('div', 'siege-list', ...actions)]
      },
      result(message, title = 'Share result') {
        return [menuTitle(title), ...outbox(() => message), el('div', 'siege-list', keepPlaying())]
      },
      feedback(verdict = null) {
        const { game } = session.run
        const url = SiegeShare.link(mode, SiegeShare.current(mode, storage))
        const words = el('textarea', 'siege-words')
        words.setAttribute('aria-label', 'Note for the makers')
        words.placeholder = 'Add a note if you like'
        words.maxLength = 400
        words.rows = 2
        const compose = () => ({
          text: SiegeShare.feedback({ verdict, note: words.value, mode, wave: upcoming(game), shields: game.lives }), url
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
          verdicts(verdict, pick), words, slot, el('div', 'siege-list', keepPlaying())]
      },
      back({ wave, shields }) {
        const here = upcoming(session.run.game)
        return [
          menuTitle('Go back to wave ' + wave + '?'),
          el('p', '', 'You get the squads, credits and ' + plural(shields, 'shield') + ' you had then, and can change that plan. ' +
            (here - wave > 1 ? 'Waves ' + wave + (here - wave > 2 ? ' to ' : ' and ') + (here - 1) + ' start' : 'Wave ' + wave + ' starts') + ' over. It counts as one retry.'),
          el('div', 'siege-list', keepPlaying(), button('siege-danger', () => closeMenu(() => goBack(wave)), 'Go back to wave ' + wave))
        ]
      },
      restart() {
        const won = session.run.game.phase === 'won'
        const { name } = Forces.modes[mode]
        return [
          menuTitle(won ? 'Play ' + name + ' again?' : 'Restart ' + name + '?'),
          el('p', '', won ? 'A new campaign replaces this victory and its squads. You keep your medals.' : 'This clears your squads, rank and saved wave for this difficulty.'),
          el('div', 'siege-list', keepPlaying(won ? 'Keep this victory' : undefined), button('siege-danger', () => closeMenu(restart), 'Restart campaign'))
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
      Escape: () => fit.fixed ? select(null) : opened(session.run) && dismiss(),
      KeyM: () => {
        if (merging === null) return pickPartner()
        const [only, ...rest] = Siege.partners(session.run, merging)
        if (!rest.length) merge(merging, only)
      },
      KeyN: () => bomb.hidden || armNuke(),
      KeyA: () => root.querySelector('.siege-cycle')?.click(),
      KeyB: () => power.hidden || barrage(),
      KeyI: () => airborne(session.run) && intercept(),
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
      } else if (/^[1-9]$/.test(event.key)) panel.querySelectorAll('.siege-units .siege-card')[event.key - 1]?.click()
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
      const spare = clientHeight - SiegeView.rows.strip - SiegeView.rows.actions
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
    root.dataset.mode = mode
    document.title = 'Saucer Siege Experimental'
    showSound()
    const { game } = session.run
    if (!visiting && game.phase === 'ready' && game.wave) say('Welcome back. Wave ' + upcoming(game) + ' is ready')
    requestAnimationFrame(frame)
  }

  return Object.assign(screen, { medals })
})()
