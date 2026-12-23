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
    close: '<path d="m6 6 12 12M18 6 6 18"/>'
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

  function glyph(name) {
    const holder = document.createElement('span')
    holder.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + glyphs[name] + '</svg>'
    return holder.firstChild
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
  const change = (label, from, to) => el('span', '', label + ' ' + from + ' → ', el('strong', '', String(to)))

  const skeleton = `
    <canvas class="siege-sky" aria-hidden="true"></canvas>
    <div class="siege-stage">
      <section class="siege-front" aria-label="Battlefield">
        <div class="siege-hud">
          <h1><span class="wordmark">Saucer<span>Siege</span><small>Experimental</small></span></h1>
          <span class="siege-stat siege-shields" title="Base shields"><span class="siege-sr">Shields</span><b></b></span>
          <span class="siege-stat siege-gold" title="Credits"><span class="siege-sr">Credits</span><b></b></span>
          <span class="siege-stat siege-wave"><b></b><span class="siege-mode"></span></span>
          <span class="siege-tools"></span>
        </div>
        <div class="siege-board">
          <canvas class="siege-field" aria-hidden="true"></canvas>
          <span class="siege-reach" hidden></span>
          <div class="siege-pads"></div>
          <output class="siege-note"></output>
        </div>
        <div class="siege-strip">
          <span class="siege-left"></span>
          <div class="siege-fleet"></div>
          <div class="siege-threat" hidden>
            <i></i><b></b>
            <span class="siege-meter"><span class="siege-hull"></span><span class="siege-barrier"></span><span class="siege-stops"></span></span>
            <span class="siege-health"></span>
          </div>
        </div>
      </section>
      <section class="siege-dock" aria-label="Orders">
        <div class="siege-panel" tabindex="-1"></div>
        <div class="siege-actions"></div>
      </section>
    </div>
    <dialog class="siege-menu" aria-labelledby="siegeMenuTitle"></dialog>`

  return (root, mode, storage) => {
    const session = SiegeSave.open(mode, storage)
    const engine = Siege.engine(mode)
    const rules = Forces.rules(mode)
    const { evolveAfter, evolveCost } = rules.upgrades
    const { width, height } = Command.board
    const { pads } = engine.sector(session.run.game)
    const lastWave = Forces.waves.length

    root.innerHTML = skeleton
    const at = name => root.querySelector('.siege-' + name)
    const board = at('board'), panel = at('panel'), note = at('note'), menu = at('menu')
    const shields = at('shields'), threat = at('threat'), reach = at('reach')
    const field = SiegeArt.field(at('field'))

    let selected = null
    let preview = null
    let press = null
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
    let lastLeak = null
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

    function scene({ game } = session.run) {
      if (ended()) return game.phase
      if (selected === null) return 'command'
      return game.towers[selected] ? 'squad' : 'site'
    }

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
      stale = true
    }

    function tapSite(pad) {
      if (ended()) return
      select(selected === pad ? null : pad)
      tone(390)
    }

    const destination = ({ hero }) => hero.target || [hero.x, hero.y]
    const squadsNear = (run, spot) => Command.rallied(run, Siege.kit(run), spot).length

    function walk(x, y, quiet) {
      const had = Siege.rallied(session.run).length
      const [left, top] = Drill.destination(x, y)
      if (!command({ kind: 'move', x: left, y: top })) return
      if (!quiet) tone(300, .09, 1.3)
      const { run } = session
      if (had && !run.paused && !squadsNear(run, destination(run))) say('No squads in your ring there')
    }

    function openSite(run) {
      const [x, y] = destination(run)
      const gap = pad => Math.hypot(pads[pad][0] - x, pads[pad][1] - y)
      return run.game.towers.reduce((best, tower, pad) => tower || best !== null && gap(best) < gap(pad) ? best : pad, null)
    }

    const trainable = ({ game }, { unit }) => Forces.units[unit].next.some(id =>
      Forces.units[id].cost <= game.gold && (Forces.units[id].next.length || advanced()))

    function siteLabel(run, pad, rallied) {
      const tower = run.game.towers[pad]
      const notes = !tower ? ['Empty'] : [Forces.units[tower.unit].name,
        ...(rallied ? ['rallied'] : []), ...(trainable(run, tower) ? ['training ready'] : [])]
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
      settle(400)
    }

    function claimTech(id) {
      if (!command({ kind: 'tech', id })) return
      say(Forces.salvage[id].name + ' fitted')
      chime(392, 587, 880)
      settle(400)
    }

    function launch() {
      const { game } = session.run
      if (!game.towers.some(Boolean)) {
        if (game.gold >= Forces.units[recruit].cost) return refuse('Recruit a squad first')
        if (session.canUndo()) return refuse('Undo a sale to keep a squad')
      }
      if (!command({ kind: 'start' })) return
      select(null)
      const boss = engine.fleet(game, game.wave).some(group => isBoss(group.type))
      const { name } = Forces.waves[game.wave - 1]
      if (session.run.ufo) say('Bonus UFO on its way. Shoot it down for alien tech, or let it pass', { seconds: 4 })
      else say(boss ? name + ' incoming' : 'Wave ' + game.wave + '. ' + name)
      chime(...(boss ? [196, 147, 98] : [392, 523]))
    }

    function pause() {
      if (!command({ kind: 'pause' })) return
      toast.until = 0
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
      refuse(missing > 0 ? plural(missing, 'more kill') + ' to charge' : 'No ships in reach. Walk closer')
    }

    function intercept() {
      if (!command({ kind: 'intercept' })) return
      say(session.run.intercept ? 'Squads in reach fire at the UFO' : 'Squads are back on the road')
      tone(session.run.intercept ? 620 : 410, .12)
    }

    function renew(text) {
      select(null)
      preview = lastLeak = null
      elapsed = slow = 0
      field.reset()
      say(text)
      chime(392, 523)
    }

    function retry() {
      if (session.retry()) renew('Wave ' + upcoming(session.run.game) + ' again, with your credits back')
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

    function coach(run) {
      const { game } = run
      const squads = game.towers.filter(Boolean)
      const boost = rounded(Siege.kit(run).local) + ' times as fast.'
      if (game.phase === 'running') {
        return game.wave === 1 ? ['Kills in your ring earn merit', 'Merit promotes your Private. Tap the ground to walk, and pause any time to plan.'] : null
      }
      if (game.wave === 0) {
        if (!squads.length) return ['Tap the ground to move your hero', 'Squads inside your gold ring fire ' + boost + ' Tap any + to pick another spot.']
        if (!Siege.rallied(run).length) return ['Walk to your squad', 'Tap the ground beside it. Squads inside your gold ring fire ' + boost]
        return ['Ready when you are', 'Tap a squad to train it, or recruit another. Then start wave 1.']
      }
      if (game.wave === evolveAfter && !squads.some(tower => !Forces.units[tower.unit].next.length)) {
        return ['Advanced training is open', 'You earned ' + evolveCost + ' extra credits. Tap a trained squad to pick one of two weapons.']
      }
      const cheapest = Math.min(...Forces.units[recruit].next.map(id => Forces.units[id].cost))
      if (squads.length && game.gold >= cheapest && squads.every(tower => tower.unit === recruit)) {
        return ['Train a squad', 'Tap an Infantry squad and choose what it becomes. Each path handles ships differently.']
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

    function army({ game: { towers } }) {
      const row = el('div', 'siege-army')
      row.setAttribute('role', 'group')
      row.setAttribute('aria-label', 'Your squads')
      if (!towers.every(Boolean)) {
        const { cost } = Forces.units[recruit]
        const enlist = button('siege-enlist', () => train(openSite(session.run), recruit), SiegeArt.icon(recruit),
          el('span', 'siege-copy', el('b', '', 'Recruit', el('span', '', ' Infantry')), el('small', '', 'Lands at the glowing +')), price(cost))
        bind(run => mark(enlist, 'aria-label', 'Recruit Infantry at site ' + (openSite(run) + 1) + ' for ' + cost + ' credits'))
        row.append(offer(enlist, cost))
      }
      for (const [pad, tower] of towers.entries()) {
        if (!tower) continue
        const chip = button('siege-chip', () => tapSite(pad), SiegeArt.icon(tower.unit))
        chip.title = Forces.units[tower.unit].name
        bind(run => {
          const rallied = Command.inRing(run, Siege.kit(run), pad)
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
        const before = el('span'), after = el('strong')
        bind(run => {
          const boost = Command.boost(run, Siege.kit(run), pad)
          write(before, now ? perSecond(now, boost) + ' → ' : '')
          write(after, perSecond(shot, boost))
        })
        return card({
          icon: SiegeArt.icon(id), name, cost, text, locked, act: () => train(pad, id),
          detail: facts(...(locked ? [el('span', 'siege-lock', 'Opens after wave ' + evolveAfter)] : []),
            now ? change('Damage', now.damage, shot.damage) : el('span', '', 'Damage ' + shot.damage),
            el('span', '', before, after, '/s'), el('span', '', 'Range ' + shot.range), ...traits(shot))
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

    function briefing(run) {
      const { game } = run
      const number = upcoming(game)
      const wave = Forces.waves[number - 1]
      const [title, text] = coach(run) || ['Wave ' + number + '. ' + wave.name, wave.text]
      const section = el('section', 'siege-brief', el('h2', '', title), el('p', '', text))
      if (game.phase === 'ready' && game.wave) {
        section.prepend(el('p', game.waveDamage ? 'siege-recap' : 'siege-recap siege-perfect',
          'Wave ' + game.wave + ' cleared. ' + (game.waveDamage ? plural(game.waveDamage, 'shield') + ' lost.' : 'No shields lost.')))
      }
      return section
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
      const node = button('siege-close', () => select(null), glyph('close'))
      node.setAttribute('aria-label', 'Close')
      return node
    }

    function summon(pad) {
      let covered = false
      const node = button('siege-tool siege-summon', () => covered || walk(pads[pad][0], pads[pad][1] + 34))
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

    const views = {
      command: {
        key: run => [run.game.phase, run.game.wave, run.rank, Siege.choices(run), run.salvage, run.game.tech, coach(run), [...ships.keys()],
          run.game.towers.map(tower => tower?.unit)],
        draw(run) {
          const [tech] = run.game.tech
          return [
            rail(run), army(run), ...decisions(run), briefing(run), heroCard(run),
            ...(tech ? [el('p', 'siege-loot', techIcon(tech), el('span', '', el('b', '', Forces.salvage[tech].name), Forces.salvage[tech].text))] : []),
            manifest()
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
        key: run => [selected, run.game.towers[selected].unit, advanced(), run.game.tech],
        draw(run) {
          const pad = selected
          const { unit } = run.game.towers[pad]
          const shot = engine.stats(run.game.towers[pad], run.game)
          const { next, text } = Forces.units[unit]
          const rate = el('span', 'siege-rate')
          const { cycle, group } = aimControls(pad)
          let sure = false
          const sale = el('span', '', 'Sell')
          const selling = button('siege-tool', () => {
            if (session.run.game.phase !== 'running' || sure) return sell(pad, shot)
            sure = true
            write(sale, 'Tap again to sell')
          }, sale, price(shot.sell))
          bind(now => {
            const boost = Command.boost(now, Siege.kit(now), pad)
            write(rate, perSecond(shot, boost) + '/s' + (boost > 1 ? ' ' + times(boost) : ''))
            mark(rate, 'data-active', boost > 1 ? '' : null)
          })
          return [
            el('div', 'siege-head siege-squad', SiegeArt.icon(unit), el('h2', '', shot.name),
              el('p', '', el('span', '', 'Damage ' + shot.damage), rate, el('span', 'siege-minor', 'Range ' + shot.range)), cycle, closeButton()),
            group,
            next.length ? training(pad, next) : el('div', 'siege-mastered', facts(...traits(shot)), el('p', '', text)),
            el('div', 'siege-tray', summon(pad), selling)
          ]
        }
      },
      lost: {
        key: run => [run.game.wave],
        draw: ({ game, rank }) => [
          el('section', 'siege-result', lastLeak ? picture(Art[lastLeak]) : '', el('h2', '', 'The base fell on wave ' + game.wave),
            el('p', '', lastLeak ? 'Last through was ' + shipName(lastLeak) + '. ' + quirk(lastLeak) : ''),
            el('p', '', 'Retry gives back the credits, squads and choices you had before planning this wave.')),
          tally([[game.pops, 'ships down'], [Command.ranks[rank].name, 'rank'], [game.wave - 1, 'waves cleared']])
        ]
      },
      won: {
        key: () => [],
        draw({ game, rank }) {
          const other = Object.keys(Forces.modes).find(id => id !== mode)
          const tray = el('div', 'siege-tray', button('siege-tool', () => openMenu('share'), 'Challenge a friend'))
          tray.prepend(link('siege-tool', other, 'Play ' + Forces.modes[other].name))
          return [
            el('section', 'siege-result siege-victory',
              el('div', 'siege-roster', SiegeArt.icon('hero'), ...game.towers.filter(Boolean).map(({ unit }) => SiegeArt.icon(unit))),
              el('h2', '', 'Vega Rift is safe'),
              el('p', '', 'You held all ' + lastWave + ' waves on ' + Forces.modes[mode].name + '.')),
            tally([[game.lives + '/' + rules.lives, 'shields left'], [Command.ranks[rank].name, 'rank'], [game.pops, 'ships down']]),
            tray
          ]
        }
      }
    }

    function tally(rows) {
      return el('dl', 'siege-tally', ...rows.map(([value, label]) => el('div', '', el('dt', '', label), el('dd', '', String(value)))))
    }

    function link(name, campaign, ...content) {
      const node = el('a', 'button ' + name, ...content)
      node.href = '?campaign=' + campaign
      return node
    }

    function showPanel(run) {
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

    function countShips({ game }) {
      const wave = engine.fleet(game, upcoming(game))
      const counts = new Map(wave.map(({ type }) => [type, 0]))
      for (const { type, count = 1 } of game.phase === 'ready' ? wave : [...game.enemies, ...game.queue]) {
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

    const callText = el('b'), callNote = el('small')
    const call = button('siege-call', () => answer(), callText, ' ', callNote)
    at('strip').append(call)

    function showCall(run) {
      const flying = airborne(run)
      const waiting = !ended() && scene(run) !== 'command' &&
        (run.salvage ? 'Claim alien tech' : Siege.choices(run).length && Command.ranks.find(r => r.choice === run.skills.length).perk)
      call.hidden = !flying && !waiting
      answer = flying ? intercept : () => select(null)
      mark(call, 'aria-pressed', flying ? run.intercept : null)
      write(callText, flying ? run.intercept ? 'Stand down' : 'Intercept' : waiting || '')
      const reachable = flying && pads.filter((_, pad) => Siege.canReachUfo(run, pad)).length
      write(callNote, !flying ? '' : run.ufo.status === 'incoming' ? 'arriving' : reachable + ' in reach')
    }

    const steps = {
      ready: { icon: 'play', text: 'Start', act: launch },
      running: { icon: 'pause', text: 'Pause', act: pause },
      paused: { icon: 'play', text: 'Resume', act: pause },
      lost: { icon: 'retry', text: 'Retry', act: retry },
      won: { icon: 'play', text: 'Play again', act: () => openMenu('restart') }
    }
    const goIcon = el('i'), goText = el('b'), goNote = el('small')
    const go = button('siege-go', () => steps[moment()].act(), goIcon, el('span', '', goText, ' ', goNote))
    const pace = button('siege-pace', () => {
      speed = speed % 3 + 1
      stale = true
      tone(speed * 220)
    })
    const back = button('siege-undo', undo, glyph('undo'), el('b', '', 'Undo'))
    const powerFill = el('span', 'siege-charge'), powerName = el('b'), powerNote = el('small')
    const power = button('siege-power', barrage, powerFill, powerName, ' ', powerNote)
    at('actions').append(pace, go, back, power)

    function showPower(run) {
      const { strike } = Siege.kit(run)
      const { charge, enemies } = run.game
      const boss = enemies.find(enemy => enemy.barrier > 0)
      const breaks = strike && boss && Math.hypot(boss.x - run.hero.x, boss.y - run.hero.y) <= strike.radius
      const ready = Siege.canBarrage(run)
      const state = !strike ? 'locked' : run.queued ? 'queued' : charge < strike.charge ? 'charging' : !ready ? 'waiting' : breaks ? 'breaker' : 'ready'
      const notes = {
        locked: 'at ' + firstStrike.name, queued: 'Queued', charging: strike && charge + '/' + strike.charge,
        waiting: 'No ships near', breaker: 'Hits barrier', ready: 'Hits ' + engine.strikeCount(run.game, run.hero)
      }
      mark(power, 'data-state', state)
      write(powerName, weaponName(strike))
      write(powerNote, notes[state])
      fill(powerFill, strike ? charge / strike.charge : 0)
    }

    function showActions(run) {
      const now = moment(run)
      const { icon, text } = steps[now]
      if (go.dataset.step !== now) {
        go.dataset.step = now
        goIcon.replaceChildren(glyph(icon))
        write(goText, text)
      }
      write(goNote, now === 'ready' || now === 'lost' ? 'wave ' + upcoming(run.game) : '')
      go.disabled = settling()
      mark(go, 'data-suggest', now === 'ready' && !run.game.wave && Siege.rallied(run).length ? '' : null)
      mark(go, 'data-early', now === 'ready' && !run.game.towers.some(Boolean) && run.game.gold >= Forces.units[recruit].cost ? '' : null)
      back.hidden = now !== 'ready'
      back.disabled = !session.canUndo()
      power.hidden = now !== 'running' && now !== 'paused'
      pace.hidden = ended()
      write(pace, speed + '×')
      mark(pace, 'aria-label', 'Speed ' + speed + '×')
      showPower(run)
    }

    const sites = pads.map(([x, y], pad) => {
      const site = button('siege-pad')
      site.dataset.pad = pad
      site.style.left = x / width * 100 + '%'
      site.style.top = y / height * 100 + '%'
      return site
    })
    at('pads').append(...sites)

    function showSites(run) {
      const { game } = run
      const planning = ['ready', 'paused'].includes(moment(run))
      const next = scene(run) === 'command' && game.gold >= Forces.units[recruit].cost ? openSite(run) : null
      const glow = game.towers.some(Boolean) ? '' : 'first'
      const kit = Siege.kit(run)
      sites.forEach((site, pad) => {
        const tower = game.towers[pad]
        mark(site, 'aria-label', siteLabel(run, pad, Command.inRing(run, kit, pad)))
        mark(site, 'aria-pressed', selected === pad)
        mark(site, 'data-suggest', pad === next ? glow : null)
        mark(site, 'data-trainable', tower && planning && trainable(run, tower) ? '' : null)
      })
    }

    function pausedText(run) {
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
      mark(note, 'data-low', airborne(run) ? '' : null)
    }

    function showReach(run) {
      reach.hidden = !preview
      if (!preview) return
      reach.style.left = preview.x / width * 100 + '%'
      reach.style.top = preview.y / height * 100 + '%'
      reach.style.width = Siege.kit(run).ring * 2 / width * 100 + '%'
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
      showCall(run)
      showPanel(run)
      showActions(run)
      showSites(run)
      showNote(run, now)
      showReach(run)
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
      pin: () => sound.pin(),
      free({ by }) {
        if (by === 'hero') sound.free()
      },
      rift: () => sound.rift(),
      nuke() {
        slow = 0
        dilate(.9)
        sound.nuke()
      },
      leak({ type }) {
        lastLeak = type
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
        say('Barrier up. ' + (strike ? weaponName(strike) + ' charged' : 'Pour on fire'), { seconds: 3 })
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
        say('The UFO got away. No shields lost')
      },
      cleared({ wave }) {
        settle(600)
        say('Wave ' + wave + ' cleared', { big: true })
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
      field.draw(session.run, ended() ? null : selected, dt * tempo, preview)
    }

    function spot(event, lift = 0) {
      const box = board.getBoundingClientRect()
      return {
        x: Math.min(width, Math.max(0, (event.clientX - box.left) / box.width * width)),
        y: Math.min(height, Math.max(0, (event.clientY - lift - box.top) / box.height * height))
      }
    }

    function release() {
      press = preview = null
      stale = true
    }

    board.onpointerdown = event => {
      if (!event.isPrimary || event.button) return
      dragged = false
      press = event
    }
    board.onpointermove = event => {
      if (press?.pointerId !== event.pointerId || ended()) return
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
      release()
    }
    // Taking the capture from a site reports a loss there first. Only the board's own loss ends a drag.
    board.onpointercancel = board.onlostpointercapture = event => {
      if (press?.pointerId === event.pointerId && (event.type === 'pointercancel' || event.target === board)) release()
    }
    board.onclick = event => {
      if (dragged && event.detail) return
      const site = event.target.closest('.siege-pad')
      if (site) return tapSite(Number(site.dataset.pad))
      if (ended()) return
      const { x, y } = spot(event)
      const { run } = session
      if (run.ufo?.status === 'flying' && Math.hypot(x - run.ufo.x, y - run.ufo.y) < 70) return intercept()
      select(null)
      walk(x, y)
    }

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
        const again = button('', () => closeMenu(retry), 'Retry wave ' + upcoming(game))
        again.disabled = game.phase === 'won' || game.phase === 'ready' && !session.canUndo()
        const others = Object.keys(Forces.modes).filter(id => id !== mode).map(id => {
          const saved = SiegeSave.summary(id, storage)
          return link('', id, 'Play ' + Forces.modes[id].name, el('small', '', saved ? saved.won ? 'Won' : 'On wave ' + saved.wave : 'New campaign'))
        })
        return [
          menuTitle(Forces.modes[mode].name + ' campaign'),
          el('p', '', session.persistent ? 'Your progress saves on this device after every plan and every wave.' : 'Saving is unavailable here. Keep this tab open.'),
          el('div', 'siege-list', keepPlaying(), again, button('', () => openMenu('help'), 'How to play'), sound, music,
            button('', () => openMenu('share'), 'Share'), button('', () => openMenu('restart'), 'Restart'),
            ...others, link('', 'classic', 'Play Classic', el('small', '', RULES.waves.length + ' waves')))
        ]
      },
      help() {
        const lessons = [
          [SiegeArt.icon(recruit), 'Recruit', 'Recruit places Infantry beside your hero. Tap any + to choose the spot, or a squad to train it and change who it fires at.'],
          [SiegeArt.icon('hero'), 'Rally', 'Tap the ground to walk, or drag to stand anywhere. Squads in your gold ring fire faster, and their kills earn promotions.'],
          [glyph('barrage'), 'Strike', firstStrike.name + ' unlocks a barrage around your hero. Kills charge it, so save it for a ship worth the wait.'],
          [glyph('pause'), 'Pause any time', 'Recruit, train, aim and move while the ships stand still.']
        ]
        const keys = 'Space starts and pauses. Arrow keys walk. B fires a barrage. A changes aim. I intercepts. 1 to 5 train the open squad. Z undoes. Esc closes a squad.'
        return [
          menuTitle('How to play'),
          el('div', 'siege-lessons', ...lessons.map(([art, title, text]) => el('div', '', art, el('p', '', el('b', '', title), text)))),
          el('p', 'siege-keys', keys), el('div', 'siege-list', keepPlaying('Got it'))
        ]
      },
      share() {
        const { name } = Forces.modes[mode]
        const address = el('input', 'siege-link'), status = el('output')
        Object.assign(address, { readOnly: true, value: Invite.home + '?campaign=' + mode })
        address.setAttribute('aria-label', 'Campaign link')
        const copy = () => Invite.copy(address, status, 'Link copied')
        const actions = [button('', copy, 'Copy link')]
        if (navigator.share) {
          const message = { text: 'Can you hold Vega Rift for ten waves on ' + name + '?', url: address.value }
          actions.push(button('', () => Invite.send(message, copy), 'Share'))
        }
        return [
          menuTitle('Challenge a friend'), el('p', '', 'They start their own ' + name + ' campaign. Your run stays on this device.'),
          address, status, el('div', 'siege-list', keepPlaying(), ...actions)
        ]
      },
      restart() {
        const won = session.run.game.phase === 'won'
        const { name } = Forces.modes[mode]
        return [
          menuTitle(won ? 'Play ' + name + ' again?' : 'Restart ' + name + '?'),
          el('p', '', won ? 'A new campaign replaces this victory and its squads.' : 'This clears your squads, rank and saved wave for this difficulty.'),
          el('div', 'siege-list', keepPlaying(won ? 'Keep this victory' : undefined), button('siege-danger', () => closeMenu(restart), 'Restart campaign'))
        ]
      }
    }

    function openMenu(page) {
      menu.replaceChildren(...pages[page]())
      showSound()
      if (menu.open) return
      resumeAfterMenu = live()
      if (resumeAfterMenu) command({ kind: 'pause' })
      menu.showModal()
    }
    menu.onclose = () => {
      if (resumeAfterMenu && session.run.paused) command({ kind: 'pause' })
      resumeAfterMenu = false
      stale = true
    }

    const strides = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    const shortcuts = {
      Escape: () => select(null),
      KeyA: () => root.querySelector('.siege-cycle')?.click(),
      KeyB: () => power.hidden || barrage(),
      KeyI: () => airborne(session.run) && intercept(),
      KeyZ: undo
    }

    document.addEventListener('keydown', event => {
      if (event.key === 'Tab') tabbing = true
      if (event.ctrlKey || event.altKey || event.metaKey || menu.open) return
      const stride = strides[event.key]
      if (stride) {
        event.preventDefault()
        const { hero } = session.run
        const [x, y] = event.repeat && live() ? [hero.x, hero.y] : destination(session.run)
        const reach = event.repeat ? 15 : 45
        return walk(x + stride[0] * reach, y + stride[1] * reach, event.repeat)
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

    const paint = () => paintSky(at('sky'), 'vega')
    window.addEventListener('resize', paint)
    new ResizeObserver(() => field.resize()).observe(board)
    paint()

    function tool(name, title, action, icon) {
      const node = button('siege-icon ' + name, action, glyph(icon))
      node.setAttribute('aria-label', title)
      node.title = title
      return node
    }
    at('tools').append(tool('siege-help', 'How to play', () => openMenu('help'), 'help'),
      tool('siege-sound', 'Sound', toggleSound, 'sound'), tool('siege-more', 'Menu', () => openMenu('menu'), 'menu'))
    shields.prepend(picture(Art.heart))
    at('gold').prepend(picture(Art.coin))
    write(at('mode'), Forces.modes[mode].name)
    root.dataset.mode = mode
    document.title = 'Saucer Siege Experimental'
    showSound()
    const { game } = session.run
    if (game.phase === 'ready' && game.wave) say('Welcome back. Wave ' + upcoming(game) + ' is ready')
    requestAnimationFrame(frame)
  }
})()
