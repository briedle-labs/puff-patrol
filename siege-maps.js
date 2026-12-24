// The map screen and the addresses it leads to.
const SiegeMaps = (() => {
  const { el, button, medals } = SiegeScreen
  const maps = Object.keys(Forces.maps)
  const hazard = { vega: 1, bloom: 2, ember: 3 }

  const address = (mode, map, origin = 'campaign') => '?campaign=' + mode + '&map=' + map + (origin === 'classic' ? '&game=earlier' : '')

  function standing(run) {
    if (!run) return ['Start', 'Wave 1']
    if (run.won) return ['Play on', 'Held to wave ' + run.wave]
    return ['Continue', 'Wave ' + run.wave]
  }

  // One card a map, and a line under it when a second game waits there.
  function place(mode, map, { mode: playing, map: at, origin, storage, stay }) {
    const here = playing === mode && at === map && origin
    const games = SiegeSave.games(mode, storage, map)
    const main = games.find(({ game }) => game === here) || games[0] || { game: 'campaign', wave: 0 }
    const other = games.find(game => game !== main && game.game !== here)
    const shown = here && main.game !== here ? { game: here, wave: 0 } : main
    const node = card(mode, map, shown, { here: shown.game === here, storage, stay })
    const second = other || (main !== shown && main.wave ? main : null)
    if (!second) return [node]
    const link = el('a', 'siege-second', 'Your other game here, wave ' + second.wave)
    link.href = address(mode, map, second.game)
    link.onclick = () => rememberGame({ mode, map, origin: second.game })
    return [node, link]
  }

  function card(mode, map, game, { here, storage, stay }) {
    const { name, brief } = Forces.rules(mode).sectors[map]
    const best = SiegeSave.record(mode, storage, map)
    const [action, place] = standing(game.wave ? game : null)
    const node = el('a', 'siege-place')
    node.href = address(mode, map, game.game)
    node.dataset.map = map
    const picture = landscape(map, .5)
    picture.setAttribute('aria-hidden', 'true')
    const threat = el('span', 'siege-hazard', ...[1, 2, 3].map(level => {
      const mark = el('i')
      mark.toggleAttribute('data-on', level <= hazard[map])
      return mark
    }))
    threat.setAttribute('role', 'img')
    threat.setAttribute('aria-label', 'Danger ' + hazard[map] + ' of 3')
    node.append(picture, el('span', 'siege-about', el('b', '', name), threat, el('span', 'siege-lore', brief)),
      el('span', 'siege-standing', el('span', '', el('b', '', here ? 'You’re here' : place),
        el('small', '', best.shields ? 'Best ' + best.shields + ' shields' : here ? place : 'Not held yet')), el('em', '', here ? 'Back' : action)))
    const stars = el('span', 'siege-stars', ...[1, 2, 3].map(star => {
      const mark = el('i', '', '★')
      mark.toggleAttribute('data-on', star <= best.stars)
      return mark
    }))
    stars.setAttribute('role', 'img')
    stars.setAttribute('aria-label', best.stars + ' of 3 stars')
    node.querySelector('.siege-about b').append(stars)
    if (best.shields) node.append(medals(id => best.medals.includes(id) ? 'earned' : 'open'))
    if (here) {
      node.setAttribute('aria-current', 'true')
      node.onclick = event => {
        event.preventDefault()
        stay()
      }
    } else node.onclick = () => rememberGame({ mode, map, origin: game.game })
    return node
  }

  function choose(shown, { mode, map, origin, storage, fighting, show, stay }) {
    const levels = el('div', 'siege-levels', ...Object.entries(Forces.modes).map(([id, { name }]) => {
      const node = button('', () => show(id), name)
      node.setAttribute('aria-pressed', id === shown)
      return node
    }))
    levels.setAttribute('role', 'group')
    levels.setAttribute('aria-label', 'Difficulty')
    return [levels, el('p', 'siege-pitch', Forces.modes[shown].text),
      el('div', 'siege-places', ...maps.map(id => el('div', 'siege-spot', ...place(shown, id, { mode, map, origin, storage, stay })))),
      ...(fighting ? [el('p', 'siege-leaving', 'This wave starts over when you come back. Everything else is saved.')] : [])]
  }

  function more() {
    const places = [
      ['Blitz', 'One wave against the clock, new every day', '#blitz=' + Blitz.daily(), '?campaign=classic'],
      ['Make it yours', 'Change the rules of the tower game', '#make', '?campaign=classic'],
      ['Missions', 'Short challenges to replay and share', '', 'missions.html'],
      ['The Lab', 'Design a wave and compare defenses', '', 'lab.html'],
      ['Build together', 'Change the game with a friend', '', 'build.html']
    ]
    const list = el('div', 'siege-list siege-more-list', ...places.map(([name, text, hash, page]) => {
      const node = el('a', 'button', name, el('small', '', text))
      node.href = page + hash
      return node
    }))
    if (canDownload) {
      const status = el('small', '', 'One file to play offline')
      const node = button('siege-download', () => downloadGame(node, null, text => { status.textContent = text }), el('span', '', 'Download'), status)
      list.append(node)
    }
    return list
  }

  return { address, choose, more }
})()
