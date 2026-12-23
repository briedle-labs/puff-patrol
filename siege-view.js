// How the Experimental battlefield sits on the screen. Rules, saves and links always use the wide map.
const SiegeView = (() => {
  const node = typeof module !== 'undefined'
  const { width, height } = (node ? require('./command.js') : Command).board

  const wide = {
    upright: false, width, height,
    point: (x, y) => [x, y],
    back: (x, y) => [x, y]
  }
  // A quarter turn clockwise: ships enter at the top and the base sits at the bottom left, clear of a right thumb.
  const upright = {
    upright: true, width: height, height: width,
    point: (x, y) => [height - y, x],
    back: (x, y) => [y, height - x]
  }

  // The direction of the road or a flight path, as an angle on the screen.
  function heading(view, dx, dy = 0) {
    const [x0, y0] = view.point(0, 0), [x, y] = view.point(dx, dy)
    return Math.atan2(y - y0, x - x0)
  }

  function sector(view, { paths, pads, ...rest }) {
    const turn = points => points.map(([x, y]) => view.point(x, y))
    return { ...rest, paths: paths.map(turn), pads: turn(pads) }
  }

  const shadows = new WeakMap()

  // The same ship keeps the same copy, so the art can remember things about it between frames.
  function shadow(view, ship) {
    if (!shadows.has(ship)) shadows.set(ship, {})
    return place(view, Object.assign(shadows.get(ship), ship))
  }

  function place(view, thing) {
    [thing.x, thing.y] = view.point(thing.x, thing.y)
    return thing
  }

  // A copy of the run with every position as the player sees it. For drawing only.
  function look(view, run) {
    if (!view.upright) return run
    const { hero, ufo, game } = run
    return {
      ...run,
      hero: { ...place(view, { ...hero }), target: hero.target && view.point(...hero.target) },
      ufo: ufo && place(view, { ...ufo }),
      game: { ...game, enemies: game.enemies.map(ship => shadow(view, ship)) }
    }
  }

  function event(view, happening) {
    if (!view.upright) return happening
    const seen = { ...happening }
    if (Number.isFinite(seen.x)) place(view, seen)
    if (seen.from) seen.from = place(view, { ...seen.from })
    return seen
  }

  // CSS pixels the controls keep for themselves. style.css gives the rows these heights.
  const rows = { hud: 44, strip: 40, actions: 54 }
  const dock = { least: 260, small: 152, most: 460, short: 500, slim: 230 }

  function largest(view, w, h) {
    const scale = Math.min(w / view.width, h / view.height)
    return { view, scale, area: scale * scale * width * height }
  }

  // Whichever arrangement gives the larger map. A dock keeps every order in sight, so it wins a near tie.
  // The map stays clear of a notch, and the ground runs under it.
  function fit(across, down, { top = 0, right = 0, bottom = 0, left = 0 } = {}) {
    const w = across - left - right, h = down - top - bottom
    const least = h < dock.short ? dock.small : dock.least
    const beside = largest(wide, w - least, h)
    const tall = h - rows.hud - rows.strip - rows.actions
    const stacked = [largest(wide, w, tall), largest(upright, w, tall)].reduce((a, b) => b.area > a.area ? b : a)
    const docked = beside.area * 1.2 >= stacked.area
    const { view, scale } = docked ? beside : stacked
    const side = docked ? Math.min(dock.most, Math.max(least, Math.floor(w - scale * width))) : 0
    const room = docked ? { width: w - side, height: h } : { width: w, height: Math.max(1, tall) }
    const spare = { x: room.width - scale * view.width, y: room.height - scale * view.height }
    return {
      view, scale, docked, dock: side,
      // Too slim a dock holds only the buttons, and its panel slides out over the map.
      fixed: docked && side >= dock.slim,
      room: { width: room.width + left + (docked ? 0 : right), height: room.height + (docked ? top + bottom : 0) },
      // Floating counters use the sky, so a docked map keeps its spare ground above it.
      left: left + spare.x / 2, top: docked ? top + spare.y : spare.y / 2,
      width: scale * view.width, height: scale * view.height
    }
  }

  return { wide, upright, heading, sector, look, event, rows, fit }
})()

if (typeof module !== 'undefined') module.exports = SiegeView
