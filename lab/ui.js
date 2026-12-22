const LabUI = (() => {
  const FPS = 60
  const TICK = 1 / FPS
  const CHECKPOINT_STEP = 120
  const TOWER_TYPES = ['dart', 'cannon', 'frost', 'storm']
  const TOWER_DESCS = {
    dart: 'Rapid fire',
    cannon: 'Splash blast',
    frost: 'Slows ships',
    storm: 'Chain lightning'
  }
  const TARGETS = {
    first: { name: 'First', desc: 'Closest to the exit' },
    last: { name: 'Last', desc: 'Farthest from the exit' },
    weakest: { name: 'Weakest', desc: 'Lowest health left' }
  }
  const SHIP_NAMES = {
    red: 'Scout',
    blue: 'Fighter',
    yellow: 'Speeder',
    green: 'Gunship',
    carrier: 'Carrier',
    drone: 'Drone',
    bulwark: 'Bulwark',
    mender: 'Mender',
    blink: 'Blink',
    reaver: 'Reaver',
    boss: 'Mothership',
    regent: 'Regent',
    titan: 'Rift Titan'
  }
  const HERO_BOUNDS = { left: 18, right: 882, top: 30, bottom: 556 }
  const BOARD_W = 900
  const BOARD_H = 576

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value))
  }

  function cloneScenario(sc) {
    return {
      ...sc,
      v: sc.v ?? 1,
      wave: sc.wave,
      budget: sc.budget,
      hero: Boolean(sc.hero),
      groups: (sc.groups || []).map(g => ({ type: g.type, count: g.count, gap: g.gap })),
      towers: (sc.towers || []).map(({ pad, type, level, target }) => ({ pad, type, level, ...(target && target !== 'first' && { target }) })),
      actions: (sc.actions || []).map(a => ({ frame: a.frame, kind: a.kind, x: a.x, y: a.y }))
    }
  }

  function towerCost(tower, rules) {
    const spec = rules.towers[tower.type]
    return spec ? spec.cost * tower.level : 0
  }

  function totalSpent(towers, rules) {
    let sum = 0
    for (const tower of towers || []) sum += towerCost(tower, rules)
    return sum
  }

  function formatSeconds(frames) {
    if (!Number.isFinite(frames) || frames < 0) return '0.0s'
    return (frames / FPS).toFixed(1) + 's'
  }

  function clampMove(x, y) {
    return {
      x: Math.round(clamp(Number(x) || 0, HERO_BOUNDS.left, HERO_BOUNDS.right)),
      y: Math.round(clamp(Number(y) || 0, HERO_BOUNDS.top, HERO_BOUNDS.bottom))
    }
  }

  function clampStrike(x, y) {
    return {
      x: Math.round(clamp(Number(x) || 0, 0, BOARD_W)),
      y: Math.round(clamp(Number(y) || 0, 0, BOARD_H))
    }
  }

  function placeTower(scenario, pad, type, rules) {
    if (!Number.isInteger(pad) || pad < 0 || pad >= rules.sectors.vega.pads.length) {
      return { ok: false, reason: 'Invalid pad.' }
    }
    if (!Object.hasOwn(rules.towers, type)) return { ok: false, reason: 'Unknown tower.' }
    const next = cloneScenario(scenario)
    const idx = next.towers.findIndex(t => t.pad === pad)
    const prevCost = idx >= 0 ? towerCost(next.towers[idx], rules) : 0
    const newCost = rules.towers[type].cost
    const spent = totalSpent(next.towers, rules) - prevCost + newCost
    if (spent > next.budget) {
      return { ok: false, reason: 'Need ' + (spent - next.budget) + ' more credits.' }
    }
    if (idx >= 0) next.towers[idx] = { ...next.towers[idx], type, level: 1 }
    else next.towers.push({ pad, type, level: 1 })
    next.towers.sort((a, b) => a.pad - b.pad)
    return { ok: true, scenario: next }
  }

  function upgradeTower(scenario, pad, rules) {
    const next = cloneScenario(scenario)
    const tower = next.towers.find(t => t.pad === pad)
    if (!tower) return { ok: false, reason: 'No tower on pad.' }
    if (tower.level >= 3) return { ok: false, reason: 'Max level (3) reached.' }
    const addCost = rules.towers[tower.type].cost
    const spent = totalSpent(next.towers, rules) + addCost
    if (spent > next.budget) {
      return { ok: false, reason: 'Need ' + (spent - next.budget) + ' more credits.' }
    }
    tower.level++
    return { ok: true, scenario: next }
  }

  function downgradeTower(scenario, pad) {
    const next = cloneScenario(scenario)
    const idx = next.towers.findIndex(t => t.pad === pad)
    if (idx < 0) return { ok: false, reason: 'No tower on pad.' }
    if (next.towers[idx].level > 1) next.towers[idx].level--
    else next.towers.splice(idx, 1)
    return { ok: true, scenario: next }
  }

  function removeTower(scenario, pad) {
    const next = cloneScenario(scenario)
    const idx = next.towers.findIndex(t => t.pad === pad)
    if (idx < 0) return { ok: false, reason: 'No tower on pad.' }
    next.towers.splice(idx, 1)
    return { ok: true, scenario: next }
  }

  function setTowerTarget(scenario, pad, target) {
    if (!Object.hasOwn(TARGETS, target)) return { ok: false, reason: 'Unknown target.' }
    const next = cloneScenario(scenario)
    const tower = next.towers.find(t => t.pad === pad)
    if (!tower) return { ok: false, reason: 'No tower on pad.' }
    if (target === 'first') delete tower.target
    else tower.target = target
    return { ok: true, scenario: next }
  }

  function aimSuffix(tower, separator) {
    return tower.target ? separator + TARGETS[tower.target].name : ''
  }

  function trimTowersToBudget(scenario, rules) {
    const next = cloneScenario(scenario)
    while (totalSpent(next.towers, rules) > next.budget && next.towers.length) {
      const last = next.towers[next.towers.length - 1]
      if (last.level > 1) last.level--
      else next.towers.pop()
    }
    return next
  }

  function recordTakeoverAction(scenario, frame, kind, x, y) {
    const cleanFrame = Math.max(0, Math.floor(Number(frame) || 0))
    const pos = kind === 'strike' ? clampStrike(x, y) : clampMove(x, y)
    const next = cloneScenario(scenario)
    next.actions = next.actions.filter(a => a.frame < cleanFrame)
    next.actions.push({ frame: cleanFrame, kind, x: pos.x, y: pos.y })
    next.actions.sort((a, b) => a.frame - b.frame)
    return next
  }

  function removeActionAt(scenario, index) {
    const next = cloneScenario(scenario)
    if (index >= 0 && index < next.actions.length) next.actions.splice(index, 1)
    return next
  }

  function setHeroEnabled(scenario, enabled) {
    const next = cloneScenario(scenario)
    next.hero = Boolean(enabled)
    let clearedMoves = 0
    if (!next.hero) {
      const before = next.actions.length
      next.actions = next.actions.filter(a => a.kind !== 'move')
      clearedMoves = before - next.actions.length
    }
    return { scenario: next, clearedMoves }
  }

  function summarizeTowers(towers, rules) {
    if (!towers || !towers.length) return 'No towers'
    return towers.map(t => {
      const name = rules.towers[t.type]?.name || t.type
      return name + ' Lv' + t.level + ' (P' + (t.pad + 1) + aimSuffix(t, ', ') + ')'
    }).join(' + ')
  }

  function compareResults(candidate, baseline) {
    if (!candidate || !baseline) return []
    const items = []
    const shieldsDiff = candidate.shields - baseline.shields
    if (shieldsDiff > 0) items.push({ text: '+' + shieldsDiff + ' shields', tone: 'better' })
    else if (shieldsDiff < 0) items.push({ text: shieldsDiff + ' shields', tone: 'worse' })

    const spentDiff = candidate.spent - baseline.spent
    if (spentDiff < 0) items.push({ text: spentDiff + ' cr', tone: 'better' })
    else if (spentDiff > 0) items.push({ text: '+' + spentDiff + ' cr', tone: 'worse' })

    if (candidate.perfect && !baseline.perfect) {
      items.push({ text: 'No leaks', tone: 'better' })
    } else if (!candidate.perfect && baseline.perfect) {
      items.push({ text: 'Leaks at ' + formatSeconds(candidate.firstLeak), tone: 'worse' })
    } else if (candidate.firstLeak !== null && baseline.firstLeak !== null) {
      const leakDiff = candidate.firstLeak - baseline.firstLeak
      if (Math.abs(leakDiff) >= 6) {
        const secs = (Math.abs(leakDiff) / FPS).toFixed(1) + 's'
        items.push({
          text: leakDiff > 0 ? '+' + secs + ' later leak' : '-' + secs + ' earlier leak',
          tone: leakDiff > 0 ? 'better' : 'worse'
        })
      }
    }

    if (!items.length) items.push({ text: 'Tied with current', tone: 'neutral' })
    return items
  }

  function describeNextStep(scenario, instant, validationError, rules) {
    if (validationError) return validationError
    if (!instant) return 'Build a defense on Vega pads or load a preset to simulate.'
    const spent = totalSpent(scenario.towers, rules)
    if (instant.perfect) {
      const spare = scenario.budget - spent
      return 'All ' + rules.lives + ' shields held with ' + spare + ' credits to spare. Pin this setup, try a harder wave, or share your link.'
    }
    const breach = instant.breach
    const leakText = breach
      ? (SHIP_NAMES[breach.type] || breach.type) + ' leaked at ' + formatSeconds(breach.frame) + ' (' + breach.hp + '/' + breach.maxHp + ' HP left). '
      : instant.firstLeak !== null ? 'First leak at ' + formatSeconds(instant.firstLeak) + '. ' : ''
    if (!scenario.towers.length) {
      return leakText + 'Choose a tower in Defenses and tap a glowing + pad to defend the path.'
    }
    if (scenario.hero && !scenario.actions.some(a => a.kind === 'move')) {
      const target = scenario.towers.length === 1 ? 'your ' + rules.towers[scenario.towers[0].type].name : 'a tower'
      return leakText + 'Press Watch replay and tap near ' + target + ' to rally it, or try Find defense.'
    }
    return leakText + 'Jump to the leak to take over, tweak towers or what they aim at, or run Find defense.'
  }

  function createSearchRunner(labApi, searchApi, baseScenario) {
    const cleanBase = cloneScenario(baseScenario)
    const plans = searchApi.plans(cleanBase) || []
    let index = 0
    let tested = 0
    let skipped = 0
    let bestScenario = null
    let bestResult = null

    function canBeatBest(towers) {
      return !bestResult || searchApi.promising(towers, bestResult)
    }

    function stepChunk(budgetMs = 12, maxItems = Infinity) {
      const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
      const start = now()
      let simulatedInChunk = 0
      while (index < plans.length && simulatedInChunk < maxItems) {
        const towers = plans[index++]
        if (!canBeatBest(towers)) {
          skipped++
          continue
        }
        const candidate = { ...cloneScenario(cleanBase), towers: towers.map(t => ({ ...t })) }
        const res = labApi.run(candidate)
        tested++
        if (!bestResult || searchApi.better(res, bestResult)) {
          bestResult = res
          bestScenario = candidate
        }
        simulatedInChunk++
        if (budgetMs > 0 && now() - start >= budgetMs) break
      }
      while (index < plans.length && !canBeatBest(plans[index])) {
        index++
        skipped++
      }
      const done = index >= plans.length
      return {
        covered: index,
        tested,
        skipped,
        total: plans.length,
        done,
        exhaustive: done,
        bestScenario,
        bestResult
      }
    }

    return { total: plans.length, stepChunk }
  }

  function hasBlinkThreat(scenario, game) {
    if (scenario?.groups?.some(g => g.type === 'blink' || g.type === 'regent')) return true
    return Boolean(game?.enemies?.some(e => e.type === 'blink' || e.type === 'regent'))
  }

  function buildPreviewGame(scenario, rules, gameApi) {
    const g = gameApi.newGame('vega')
    g.wave = Math.max(0, (scenario.wave || 1) - 1)
    g.gold = 99999
    for (const tower of scenario.towers || []) {
      if (!gameApi.build(g, tower.pad, tower.type)) continue
      for (let lvl = 1; lvl < tower.level; lvl++) gameApi.upgrade(g, tower.pad)
    }
    g.gold = Math.max(0, (scenario.budget || 0) - totalSpent(scenario.towers, rules))
    return g
  }

  function initBrowser() {
    const byId = id => document.getElementById(id)
    const boardEl = byId('board')
    const canvas = byId('scene')
    if (!boardEl || !canvas) return

    const pen = canvas.getContext('2d')
    const field = battlefield(canvas, { emptyPads: true })
    const gold = '#ffd35c'
    const pink = '#f48cff'
    const lime = '#b6ff5c'
    const smallestText = 12
    const shipTypes = Object.keys(SHIP_NAMES).filter(t => Object.hasOwn(RULES.enemies, t))
    const padCoords = RULES.sectors.vega.pads

    if (typeof Lab === 'undefined' || typeof LabSearch === 'undefined') {
      byId('hashBanner').hidden = false
      byId('hashBannerText').textContent = 'Lab engine scripts (lab/runner.js and lab/search.js) are not loaded yet.'
      return
    }

    const app = {
      scenario: null,
      validationError: null,
      instant: null,
      session: null,
      checkpoints: [],
      playing: false,
      speed: 1,
      boardMode: 'build',
      selectedPad: null,
      towerChoice: null,
      hoverPad: null,
      aimPoint: null,
      activeTab: 'defenses',
      pins: [],
      pinSeq: 0,
      search: {
        token: 0,
        status: 'idle',
        covered: 0,
        tested: 0,
        total: 0,
        exhaustive: false,
        bestScenario: null,
        bestResult: null,
        baseResult: null,
        error: null
      },
      arsenal: { trial: null, wave: null, site: null },
      lastHash: '',
      hashError: null,
      preserveBadHash: false
    }

    const pose = { stride: 0, facing: -1, aim: 0, hold: 0, flash: 0 }
    const sparks = []
    let callout = { text: '', until: 0 }
    let toastTimer = null
    let animTime = 0
    let sway = 0
    let lastRaf = null
    let accum = 0
    let unitsPerPixel = 1
    let zoom = 1
    let resizing = true

    function icon(type) {
      const src = Art[type]
      if (!src) return document.createElement('span')
      const copy = src.cloneNode()
      copy.getContext('2d').drawImage(src, 0, 0)
      copy.setAttribute('aria-hidden', 'true')
      return copy
    }

    function writeText(el, value) {
      const text = String(value)
      if (el && el.textContent !== text) el.textContent = text
    }

    function showToast(text) {
      clearTimeout(toastTimer)
      writeText(byId('toast'), text || '')
      if (text) toastTimer = setTimeout(() => writeText(byId('toast'), ''), 2300)
    }

    function showCallout(text, seconds = 1.9) {
      callout = { text, until: animTime + seconds }
    }

    function resetPoseFromSession() {
      const hero = app.session?.hero
      let facing = -1
      if (hero?.target && Math.abs(hero.target[0] - hero.x) > 2) {
        facing = Math.sign(hero.target[0] - hero.x)
      }
      Object.assign(pose, { stride: 0, facing, aim: 0, hold: 0, flash: 0 })
    }

    function currentShareUrl() {
      const base = location.href.split('#')[0]
      if (!app.scenario || app.validationError) return base
      try {
        return base + Lab.encode(app.scenario)
      } catch {
        return base
      }
    }

    function syncHash(force = false) {
      if (!app.scenario || app.validationError) return
      if (app.preserveBadHash && !force) return
      try {
        const encoded = Lab.encode(app.scenario)
        app.lastHash = encoded
        app.preserveBadHash = false
        if (location.hash !== encoded) {
          try { history.replaceState(null, '', encoded) } catch {}
        }
      } catch {}
    }

    function cancelSearch(resetResult = true) {
      app.search.token++
      if (app.search.status === 'running') {
        app.search.status = app.search.bestResult && !resetResult ? 'stopped' : 'idle'
      }
      if (resetResult) {
        app.search.status = 'idle'
        app.search.covered = 0
        app.search.tested = 0
        app.search.total = 0
        app.search.exhaustive = false
        app.search.bestScenario = null
        app.search.bestResult = null
        app.search.baseResult = null
        app.search.error = null
      }
      renderSearchPanel()
    }

    function saveCheckpoint(session) {
      if (!session || typeof Lab.snapshot !== 'function') return
      const frame = session.frame || 0
      if (frame % CHECKPOINT_STEP !== 0) return
      if (app.checkpoints.some(cp => cp.frame === frame)) return
      try {
        app.checkpoints.push({ frame, snap: Lab.snapshot(session) })
        app.checkpoints.sort((a, b) => a.frame - b.frame)
      } catch {}
    }

    function buildSessionAtFrame(targetFrame, keepVisuals = false) {
      const maxFrame = app.instant ? app.instant.frames : 0
      const goal = clamp(Math.floor(targetFrame || 0), 0, maxFrame)
      let session = null
      if (app.checkpoints.length && typeof Lab.snapshot === 'function') {
        for (let i = app.checkpoints.length - 1; i >= 0; i--) {
          if (app.checkpoints[i].frame <= goal) {
            try {
              session = Lab.snapshot(app.checkpoints[i].snap)
              break
            } catch {}
          }
        }
      }
      if (!session) {
        session = Lab.create(app.scenario)
        saveCheckpoint(session)
      }
      while (session.frame < goal && !session.done && session.game.phase === 'running') {
        Lab.step(session)
        saveCheckpoint(session)
      }
      app.session = session
      if (!keepVisuals) {
        field.reset()
        sparks.length = 0
        callout.until = 0
        byId('liveRank').classList.remove('promoted')
        resetPoseFromSession()
      }
    }

    function applyScenario(nextScenario, opts = {}) {
      const {
        seekFrame = 0,
        keepPlaying = false,
        keepVisuals = false,
        keepSearch = false,
        preserveBadHash = false,
        syncUrl = true
      } = opts

      if (!keepSearch) cancelSearch(true)
      app.scenario = cloneScenario(nextScenario)
      app.checkpoints = []
      app.aimPoint = null
      if (!keepPlaying) app.playing = false
      app.preserveBadHash = preserveBadHash

      if (!app.scenario.hero && app.boardMode === 'move') app.boardMode = 'build'

      try {
        const fresh = Lab.create(app.scenario)
        app.validationError = null
        app.instant = Lab.run(app.scenario)
        saveCheckpoint(fresh)
        if (seekFrame > 0) {
          buildSessionAtFrame(seekFrame, keepVisuals)
        } else {
          app.session = fresh
          if (!keepVisuals) {
            field.reset()
            sparks.length = 0
            callout.until = 0
            byId('liveRank').classList.remove('promoted')
            resetPoseFromSession()
          }
        }
        if (syncUrl) syncHash()
      } catch (err) {
        app.validationError = err?.message || 'Scenario is invalid.'
        app.instant = null
        app.playing = false
        app.session = {
          game: buildPreviewGame(app.scenario, RULES, Game),
          hero: app.scenario.hero ? Drill.create({ hero: true, blinks: 0 }).hero : null,
          frame: 0,
          done: false,
          spent: totalSpent(app.scenario.towers, RULES)
        }
        field.reset()
        sparks.length = 0
        resetPoseFromSession()
      }

      if (app.boardMode === 'strike' && !isStrikeReady()) {
        app.boardMode = app.scenario.hero ? 'move' : 'build'
      }

      renderAll()
    }

    function isStrikeReady() {
      const g = app.session?.game
      return Boolean(g && !app.validationError && !app.session.done && g.phase === 'running' && g.charge >= g.weapon.charge)
    }

    function setBoardMode(mode) {
      if (mode === 'move' && !app.scenario?.hero) return
      if (mode === 'strike' && !isStrikeReady()) {
        showToast('Orbital strike charges after ' + (app.session?.game?.weapon?.charge || RULES.strike.charge) + ' tower kills.')
        return
      }
      app.boardMode = mode
      app.aimPoint = null
      if (mode !== 'build') {
        app.selectedPad = null
        app.towerChoice = null
      }
      renderBoardModes()
      renderDefensesPanel()
    }

    function setActiveTab(tab) {
      app.activeTab = tab
      const tabs = [
        ['defenses', 'tabDefenses', 'panelDefenses'],
        ['setup', 'tabSetup', 'panelSetup'],
        ['search', 'tabSearch', 'panelSearch'],
        ['pins', 'tabPins', 'panelPins']
      ]
      for (const [key, btnId, panelId] of tabs) {
        const active = key === tab
        byId(btnId).setAttribute('aria-selected', String(active))
        byId(panelId).hidden = !active
      }
    }

    function startPlayback() {
      if (app.validationError || !app.session) return
      if (app.session.done || app.session.game.phase !== 'running') {
        buildSessionAtFrame(0, false)
      }
      app.playing = true
      if (app.scenario.hero || !app.scenario.towers.some(t => t.pad === app.selectedPad)) app.selectedPad = null
      app.towerChoice = null
      if (app.scenario.hero && app.boardMode === 'build') app.boardMode = 'move'
      renderTransport()
      renderBoardModes()
      renderDefensesPanel()
    }

    function pausePlayback() {
      app.playing = false
      renderTransport()
    }

    function togglePlayback() {
      if (app.playing) pausePlayback()
      else startPlayback()
    }

    function rewindReplay() {
      if (app.validationError) return
      app.playing = false
      buildSessionAtFrame(0, false)
      if (app.boardMode === 'strike') app.boardMode = 'build'
      renderAll()
    }

    function seekToFrame(targetFrame) {
      if (app.validationError || !app.instant) return
      app.playing = false
      buildSessionAtFrame(targetFrame, false)
      if (app.session.frame > 0 && app.scenario.hero && app.boardMode === 'build') {
        app.boardMode = 'move'
      }
      if (app.boardMode === 'strike' && !isStrikeReady()) {
        app.boardMode = app.scenario.hero ? 'move' : 'build'
      }
      renderAll()
    }

    function takeOverAtCurrentFrame(kind, x, y) {
      if (app.validationError || !app.session) return
      if (app.session.done || app.session.game.phase !== 'running') {
        showToast('Wave finished · Rewind or scrub earlier to take over')
        return
      }
      if (kind === 'move' && !app.scenario.hero) return
      if (kind === 'strike') {
        if (!isStrikeReady()) {
          showToast('Orbital strike is not charged yet.')
          return
        }
        const hits = Game.strikeCount(app.session.game, { x, y })
        if (!hits) {
          showToast('No ships in blast · Charge saved')
          return
        }
      }
      const frame = app.session.frame || 0
      const maxActions = Lab.limits?.actions ?? 100
      if (app.scenario.actions.filter(a => a.frame < frame).length >= maxActions) {
        showToast('Limit of ' + maxActions + ' timed inputs reached.')
        return
      }
      const wasPlaying = app.playing && !app.session.done
      const next = recordTakeoverAction(app.scenario, frame, kind, x, y)
      const labelPos = kind === 'strike' ? clampStrike(x, y) : clampMove(x, y)
      applyScenario(next, {
        seekFrame: frame,
        keepPlaying: wasPlaying,
        keepVisuals: wasPlaying,
        syncUrl: true
      })
      if (kind === 'strike') {
        app.boardMode = app.scenario.hero ? 'move' : 'build'
        app.aimPoint = null
        renderBoardModes()
        showCallout('Strike locked at ' + formatSeconds(frame), 1.8)
      } else {
        showToast('Move at ' + formatSeconds(frame) + ' -> (' + labelPos.x + ', ' + labelPos.y + ')')
      }
    }

    function fireStrikeAtLeader() {
      if (!isStrikeReady()) return
      const target = Game.strikeTarget(app.session.game)
      if (!target) {
        showToast('No ships in range to strike.')
        return
      }
      takeOverAtCurrentFrame('strike', target.x, target.y)
    }

    function aimTower(pad, target) {
      const out = setTowerTarget(app.scenario, pad, target)
      if (!out.ok) return showToast(out.reason)
      const before = app.instant
      const wasPlaying = app.playing && !app.session.done
      applyScenario(out.scenario, {
        seekFrame: app.session?.frame || 0,
        keepPlaying: wasPlaying,
        keepVisuals: wasPlaying,
        syncUrl: true
      })
      const tower = app.scenario.towers.find(t => t.pad === pad)
      const change = compareResults(app.instant, before).filter(d => d.tone !== 'neutral').map(d => d.text)
      showToast(RULES.towers[tower.type].name + ' on Pad ' + (pad + 1) + ' aims at ' + TARGETS[target].name +
        (app.instant ? ' · ' + (change.join(' · ') || 'same result') : ''))
    }

    function cycleAim() {
      const tower = app.selectedPad !== null && app.scenario.towers.find(t => t.pad === app.selectedPad)
      if (!tower) return showToast('Select a placed tower, then press T to change what it aims at.')
      const ids = Object.keys(TARGETS)
      aimTower(tower.pad, ids[(ids.indexOf(tower.target || 'first') + 1) % ids.length])
    }

    function loadPresetHero() {
      app.hashError = null
      app.selectedPad = null
      app.towerChoice = null
      app.boardMode = 'build'
      applyScenario(Lab.preset(), { seekFrame: 0, syncUrl: true })
      showToast('Hero Drill preset loaded')
    }

    function loadStockWave(wave) {
      const clamped = clamp(Math.floor(Number(wave) || 1), 1, RULES.waves.length)
      app.hashError = null
      app.selectedPad = null
      app.towerChoice = null
      app.boardMode = 'build'
      applyScenario(Lab.scenario(clamped), { seekFrame: 0, syncUrl: true })
      showToast('Loaded stock Wave ' + clamped)
    }

    function pinScenario(scenario, result, customLabel) {
      if (!scenario || !result) return
      app.pinSeq++
      const label = customLabel || ('#' + app.pinSeq + ' · W' + scenario.wave + ' · ' + summarizeTowers(scenario.towers, RULES))
      app.pins.unshift({
        id: app.pinSeq,
        label,
        scenario: cloneScenario(scenario),
        result: { ...result }
      })
      if (app.pins.length > 12) app.pins.length = 12
      renderPinsPanel()
      showToast('Pinned setup #' + app.pinSeq)
    }

    function startSearch() {
      if (app.validationError || !app.scenario) {
        showToast('Fix the budget or wave setup before searching.')
        return
      }
      setActiveTab('search')
      const token = ++app.search.token
      const baseScenario = cloneScenario(app.scenario)
      const baseResult = app.instant ? { ...app.instant } : null
      let runner
      try {
        runner = createSearchRunner(Lab, LabSearch, baseScenario)
      } catch (err) {
        app.search.status = 'error'
        app.search.error = err?.message || 'Search could not start.'
        renderSearchPanel()
        return
      }
      if (runner.total === 0) {
        app.search.status = 'error'
        app.search.error = 'No tower plans fit this budget.'
        renderSearchPanel()
        return
      }
      app.search = {
        token,
        status: 'running',
        covered: 0,
        tested: 0,
        total: runner.total,
        exhaustive: false,
        bestScenario: null,
        bestResult: null,
        baseResult,
        error: null
      }
      renderSearchPanel()

      function tickSearch() {
        if (app.search.token !== token) return
        let step
        try {
          step = runner.stepChunk(18)
        } catch (err) {
          app.search.status = 'error'
          app.search.error = err.message || 'Simulation failed'
          renderSearchPanel()
          return
        }
        if (app.search.token !== token) return
        app.search.covered = step.covered
        app.search.tested = step.tested
        app.search.total = step.total
        app.search.bestScenario = step.bestScenario
        app.search.bestResult = step.bestResult
        app.search.exhaustive = step.exhaustive
        if (step.done) {
          app.search.status = 'done'
          renderSearchPanel()
          return
        }
        renderSearchPanel()
        requestAnimationFrame(tickSearch)
      }
      requestAnimationFrame(tickSearch)
    }

    function stopSearch() {
      if (app.search.status !== 'running') return
      app.search.token++
      app.search.status = app.search.bestResult ? 'stopped' : 'idle'
      app.search.exhaustive = false
      renderSearchPanel()
    }

    function adoptWinner(watchImmediately) {
      if (!app.search.bestScenario) return
      if (app.search.status === 'running') {
        app.search.token++
        app.search.status = 'stopped'
        app.search.exhaustive = false
      }
      const winner = cloneScenario(app.search.bestScenario)
      app.selectedPad = null
      app.towerChoice = null
      applyScenario(winner, { seekFrame: 0, keepSearch: true, syncUrl: true })
      if (watchImmediately) {
        startPlayback()
        showToast('Adopted winner · watching replay')
      } else {
        showToast('Adopted winning defense')
      }
    }

    function loadFromHash(rawHash) {
      const clean = String(rawHash || '').trim()
      if (!clean || clean === '#') {
        app.hashError = null
        applyScenario(Lab.preset(), { seekFrame: 0, syncUrl: true })
        return
      }
      try {
        const decoded = Lab.decode(clean)
        Lab.create(decoded)
        app.hashError = null
        const practice = clean.startsWith('#aim=')
        app.selectedPad = practice ? decoded.towers[0].pad : null
        app.towerChoice = null
        app.boardMode = 'build'
        if (practice) setActiveTab('defenses')
        applyScenario(decoded, { seekFrame: 0, syncUrl: true })
        if (practice) {
          showToast('Try all three targets. Can you save 20 shields?')
          return
        }
        const count = decoded.actions?.length || 0
        showToast(count ? 'Loaded shared link · ' + count + (count === 1 ? ' timed input' : ' timed inputs') : 'Loaded shared challenge')
      } catch (err) {
        app.hashError = (err?.message || 'Invalid or incompatible lab link.') + ' Loaded Hero Drill instead.'
        app.selectedPad = null
        app.towerChoice = null
        app.boardMode = 'build'
        applyScenario(Lab.preset(), { seekFrame: 0, preserveBadHash: true, syncUrl: false })
      }
    }

    function openShareDialog() {
      if (app.validationError || !app.scenario) {
        showToast('Fix the scenario before sharing.')
        return
      }
      syncHash(true)
      const url = currentShareUrl()
      const dialog = byId('shareDialog')
      const urlInput = byId('shareUrl')
      const feedback = byId('shareFeedback')
      const sc = app.scenario
      const res = app.instant
      const verdictText = res
        ? (res.perfect ? 'Perfect (' + res.shields + '/' + RULES.lives + ' shields)' : res.shields + '/' + RULES.lives + ' shields · leak at ' + formatSeconds(res.firstLeak))
        : ''
      writeText(byId('shareSummary'),
        'Wave ' + sc.wave + ' · ' + sc.budget + ' cr · ' + summarizeTowers(sc.towers, RULES) +
        (sc.hero ? ' · Soldier on' : '') +
        (sc.actions.length ? ' · ' + sc.actions.length + ' timed ' + (sc.actions.length === 1 ? 'input' : 'inputs') : '') +
        (verdictText ? ' · ' + verdictText : '')
      )
      urlInput.value = url
      urlInput.hidden = false
      writeText(feedback, '')
      byId('shareNativeBtn').hidden = !navigator.share
      if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal()
      Invite.copy(urlInput, feedback, 'Link copied! Paste in another browser profile to test.')
    }


    function renderHashBanner() {
      const banner = byId('hashBanner')
      banner.hidden = !app.hashError
      if (app.hashError) writeText(byId('hashBannerText'), app.hashError)
    }

    function renderVerdictBar() {
      const bar = byId('verdictBar')
      const sc = app.scenario
      const res = app.instant
      const spent = totalSpent(sc.towers, RULES)
      if (app.validationError || !res) {
        bar.dataset.state = 'error'
        writeText(byId('verdictBadge'), spent > sc.budget ? 'Over budget' : 'Invalid')
        writeText(byId('verdictShields'), '—')
        writeText(byId('verdictLeak'), 'Fix setup')
        writeText(byId('verdictBudget'), spent + ' / ' + sc.budget)
        writeText(byId('verdictKills'), '—')
        byId('jumpLeakBtn').hidden = true
        byId('pinBtn').disabled = true
        byId('quickSearchBtn').disabled = true
        byId('shareBtn').disabled = true
      } else {
        bar.dataset.state = res.perfect ? 'perfect' : 'leaked'
        writeText(byId('verdictBadge'), res.perfect ? 'Perfect defense' : 'Leaked')
        writeText(byId('verdictShields'), res.shields + '/' + RULES.lives)
        writeText(byId('verdictLeak'), res.firstLeak === null ? 'No leaks' : 'Leak ' + formatSeconds(res.firstLeak))
        writeText(byId('verdictBudget'), res.spent + ' / ' + sc.budget)
        writeText(byId('verdictKills'), res.kills + ' kills')
        byId('jumpLeakBtn').hidden = res.firstLeak === null
        byId('pinBtn').disabled = false
        byId('quickSearchBtn').disabled = false
        byId('shareBtn').disabled = false
      }
      writeText(byId('nextStep'), describeNextStep(sc, res, app.validationError, RULES))
      if (byId('waveSelect').value !== String(sc.wave)) byId('waveSelect').value = String(sc.wave)
      if (byId('setupWaveSelect').value !== String(sc.wave)) byId('setupWaveSelect').value = String(sc.wave)
    }

    function renderLiveHud() {
      const s = app.session
      if (!s) return
      const g = s.game
      const left = g.enemies.length + g.queue.length
      writeText(byId('liveShields'), g.lives)
      writeText(byId('liveLeft'), left)
      const rankEl = byId('liveRank')
      rankEl.hidden = !s.hero
      if (s.hero) {
        writeText(rankEl, s.hero.rank
          ? '★ ' + Drill.ranks[1].name
          : Drill.ranks[0].name + ' · ' + s.hero.kills + '/' + Drill.promotionKills)
      }
      const ready = isStrikeReady()
      const chargeEl = byId('liveCharge')
      chargeEl.classList.toggle('ready', ready)
      writeText(chargeEl, ready ? 'Strike READY' : 'Strike ' + g.charge + '/' + g.weapon.charge)
      writeText(byId('strikeChargeText'), ready ? 'Ready' : g.charge + '/' + g.weapon.charge)
      const strikeBtn = byId('modeStrike')
      strikeBtn.disabled = !ready
      strikeBtn.classList.toggle('strikeReady', ready)

      const maxFrame = app.instant ? app.instant.frames : 0
      const scrubber = byId('scrubber')
      const nextMax = String(Math.max(1, maxFrame))
      const nextDisabled = Boolean(app.validationError) || maxFrame === 0
      const nextVal = String(Math.min(s.frame || 0, maxFrame))
      if (scrubber.max !== nextMax) scrubber.max = nextMax
      if (scrubber.disabled !== nextDisabled) scrubber.disabled = nextDisabled
      if (scrubber.value !== nextVal) scrubber.value = nextVal
      writeText(byId('timeReadout'), formatSeconds(s.frame || 0) + ' / ' + formatSeconds(maxFrame))

      const calloutEl = byId('callout')
      let msg = ''
      if (callout.until > animTime) msg = callout.text
      else if (s.done || g.phase !== 'running') {
        msg = g.waveDamage === 0 && g.lives === RULES.lives
          ? 'Perfect replay! All ' + RULES.lives + ' shields saved'
          : (RULES.lives - g.lives) + ' shields lost'
      }
      writeText(calloutEl, msg)

      const targetEl = byId('targetCount')
      if (app.boardMode === 'strike' && app.aimPoint && ready) {
        const hits = Game.strikeCount(g, app.aimPoint)
        targetEl.hidden = false
        writeText(targetEl, hits ? 'Tap to hit ' + hits + (hits === 1 ? ' ship' : ' ships') : 'No ships in blast')
      } else {
        targetEl.hidden = true
      }
    }

    function renderTransport() {
      const btn = byId('playBtn')
      const finished = Boolean(app.session && (app.session.done || app.session.game.phase !== 'running'))
      btn.disabled = Boolean(app.validationError)
      btn.classList.toggle('isPlaying', app.playing)
      writeText(byId('playLabel'), app.playing ? 'Pause' : finished ? 'Replay' : (app.session?.frame > 0 ? 'Resume' : 'Watch replay'))
      byId('restartBtn').disabled = Boolean(app.validationError)
      writeText(byId('speedBtn'), app.speed + '×')
    }

    function renderBoardModes() {
      boardEl.dataset.mode = app.boardMode
      byId('modeBuild').setAttribute('aria-pressed', String(app.boardMode === 'build'))
      const moveBtn = byId('modeMove')
      moveBtn.hidden = !app.scenario?.hero
      moveBtn.disabled = !app.scenario?.hero || Boolean(app.validationError)
      moveBtn.setAttribute('aria-pressed', String(app.boardMode === 'move'))
      byId('modeStrike').setAttribute('aria-pressed', String(app.boardMode === 'strike'))

      const tag = app.boardMode === 'move'
        ? 'Move soldier · Tap map'
        : app.boardMode === 'strike'
          ? 'Orbital strike · Tap map'
          : 'Build mode · Tap a pad'
      writeText(byId('boardModeTag'), tag)
    }

    function renderTimelineAndActions() {
      const sc = app.scenario
      const maxFrame = Math.max(1, app.instant?.frames || 1)
      const markersEl = byId('timelineMarkers')
      markersEl.replaceChildren()
      for (const action of sc.actions) {
        const mark = document.createElement('span')
        mark.className = 'timelineMarker ' + action.kind
        mark.style.left = clamp(action.frame / maxFrame * 100, 0, 100) + '%'
        markersEl.append(mark)
      }
      if (app.instant && app.instant.firstLeak !== null) {
        const leakMark = document.createElement('span')
        leakMark.className = 'timelineMarker leak'
        leakMark.style.left = clamp(app.instant.firstLeak / maxFrame * 100, 0, 100) + '%'
        markersEl.append(leakMark)
      }

      const list = byId('actionsList')
      list.replaceChildren()
      byId('clearActionsBtn').hidden = sc.actions.length === 0
      writeText(byId('actionsHint'), sc.actions.length
        ? sc.actions.length + (sc.actions.length === 1 ? ' timed input' : ' timed inputs') + ' · tap one to jump there'
        : sc.hero
          ? 'Tap the map during play or in Move mode to record timed soldier orders.'
          : 'Orbital strikes you fire during replay are recorded here.')

      const currentFrame = app.session?.frame || 0
      sc.actions.forEach((action, index) => {
        const chip = document.createElement('span')
        chip.className = 'actionChip ' + action.kind + (action.frame === currentFrame ? ' active' : '')
        const jump = document.createElement('button')
        jump.type = 'button'
        jump.textContent = formatSeconds(action.frame) + ' ' + (action.kind === 'strike' ? 'Strike' : 'Move') + ' (' + action.x + ', ' + action.y + ')'
        jump.title = 'Jump to ' + formatSeconds(action.frame)
        jump.onclick = () => seekToFrame(action.frame)
        const del = document.createElement('button')
        del.type = 'button'
        del.className = 'delAction'
        del.textContent = '×'
        del.setAttribute('aria-label', 'Remove input at ' + formatSeconds(action.frame))
        del.onclick = () => {
          applyScenario(removeActionAt(app.scenario, index), {
            seekFrame: Math.min(app.session?.frame || 0, action.frame),
            syncUrl: true
          })
        }
        chip.append(jump, del)
        list.append(chip)
      })
    }

    function renderDefensesPanel() {
      const sc = app.scenario
      const spent = totalSpent(sc.towers, RULES)
      const left = sc.budget - spent
      const pct = sc.budget > 0 ? Math.min(100, Math.round(spent / sc.budget * 100)) : 100
      writeText(byId('budgetText'), spent + ' / ' + sc.budget + ' cr')
      writeText(byId('budgetLeftText'), left >= 0 ? left + ' credits left' : 'Over budget by ' + Math.abs(left) + ' credits')
      const fill = byId('budgetMeterFill')
      fill.style.width = pct + '%'
      fill.classList.toggle('over', left < 0)
      byId('clearTowersBtn').disabled = sc.towers.length === 0

      const alertEl = byId('overbudgetAlert')
      alertEl.hidden = left >= 0
      if (left < 0) {
        writeText(byId('overbudgetText'), 'Over budget by ' + Math.abs(left) + ' cr. Downgrade, remove, or trim towers.')
      }

      for (let i = 0; i < padCoords.length; i++) {
        const btn = byId('labPad' + i)
        if (!btn) continue
        const tower = sc.towers.find(t => t.pad === i)
        btn.dataset.built = String(Boolean(tower))
        if (tower?.target) btn.dataset.aim = TARGETS[tower.target].name
        else delete btn.dataset.aim
        btn.setAttribute('aria-label', tower
          ? 'Pad ' + (i + 1) + ' · ' + RULES.towers[tower.type].name + ' level ' + tower.level + ' · aims at ' + TARGETS[tower.target || 'first'].name
          : 'Pad ' + (i + 1) + ' · Empty')
      }

      const insp = byId('padInspector')
      insp.replaceChildren()
      if (app.selectedPad === null) {
        const p = document.createElement('p')
        p.className = 'padEmpty'
        p.textContent = app.towerChoice
          ? 'Selected ' + RULES.towers[app.towerChoice].name + ' (' + RULES.towers[app.towerChoice].cost + ' cr). Tap any empty + pad on the map to build.'
          : 'Tap any pad on Vega Rift to build, upgrade (Lv 1–3), or remove a tower.'
        insp.append(p)
      } else {
        const pad = app.selectedPad
        const tower = sc.towers.find(t => t.pad === pad)
        if (!tower) {
          const p = document.createElement('p')
          p.className = 'padEmpty'
          p.textContent = 'Pad ' + (pad + 1) + ' is empty. Choose a tower below to build here.'
          insp.append(p)
        } else {
          const stats = Game.stats({ type: tower.type, level: tower.level }, app.session?.game)
          const nextStats = tower.level < 3
            ? Game.stats({ type: tower.type, level: tower.level + 1 }, app.session?.game)
            : null
          const upgradeCost = RULES.towers[tower.type].cost

          const head = document.createElement('div')
          head.className = 'padInspectorHead'
          const portrait = document.createElement('span')
          portrait.className = 'portrait'
          portrait.append(icon(tower.type))
          const meta = document.createElement('div')
          meta.className = 'padMeta'
          const title = document.createElement('b')
          title.textContent = stats.name + ' · Lv ' + tower.level + ' (Pad ' + (pad + 1) + ')'
          const line = document.createElement('span')
          line.textContent = 'Dmg ' + stats.damage + (nextStats ? ' -> ' + nextStats.damage : '') +
            ' · Range ' + stats.range + (nextStats ? ' -> ' + nextStats.range : '') +
            ' · Cost ' + towerCost(tower, RULES) + ' cr'
          meta.append(title, line)
          head.append(portrait, meta)

          const btns = document.createElement('div')
          btns.className = 'padActions'

          const upBtn = document.createElement('button')
          upBtn.type = 'button'
          upBtn.className = 'primary miniBtn'
          if (tower.level < 3) {
            upBtn.textContent = 'Upgrade (+' + upgradeCost + ' cr)'
            upBtn.disabled = left < upgradeCost
            upBtn.onclick = () => {
              const out = upgradeTower(app.scenario, pad, RULES)
              if (!out.ok) return showToast(out.reason)
              applyScenario(out.scenario, { seekFrame: 0, syncUrl: true })
              showToast(stats.name + ' upgraded to Lv ' + (tower.level + 1))
            }
          } else {
            upBtn.textContent = 'Max Lv 3'
            upBtn.disabled = true
          }

          const downBtn = document.createElement('button')
          downBtn.type = 'button'
          downBtn.className = 'miniBtn'
          downBtn.textContent = tower.level > 1 ? '−1 Lv' : 'Remove'
          downBtn.onclick = () => {
            const out = downgradeTower(app.scenario, pad)
            if (!out.ok) return
            if (tower.level === 1) app.selectedPad = null
            applyScenario(out.scenario, { seekFrame: 0, syncUrl: true })
          }

          const delBtn = document.createElement('button')
          delBtn.type = 'button'
          delBtn.className = 'miniBtn warnBtn'
          delBtn.textContent = 'Remove'
          delBtn.hidden = tower.level === 1
          delBtn.onclick = () => {
            const out = removeTower(app.scenario, pad)
            if (!out.ok) return
            app.selectedPad = null
            applyScenario(out.scenario, { seekFrame: 0, syncUrl: true })
          }

          btns.append(upBtn, downBtn, delBtn)
          insp.append(head, btns)
        }
      }

      const selectedTower = app.selectedPad !== null ? sc.towers.find(t => t.pad === app.selectedPad) : null
      const refundForReplace = selectedTower ? towerCost(selectedTower, RULES) : 0
      writeText(byId('shopHeading'), app.selectedPad !== null
        ? (selectedTower ? 'Switch tower on Pad ' + (app.selectedPad + 1) : 'Build on Pad ' + (app.selectedPad + 1))
        : 'Build towers')
      for (const type of TOWER_TYPES) {
        const card = byId('shop_' + type)
        if (!card) continue
        const affordable = RULES.towers[type].cost <= left + refundForReplace
        card.setAttribute('aria-pressed', String(app.towerChoice === type))
        card.setAttribute('aria-disabled', String(!affordable))
      }

      const placed = byId('placedList')
      placed.replaceChildren()
      if (!sc.towers.length) {
        const none = document.createElement('span')
        none.className = 'hintInline'
        none.textContent = 'No towers placed yet.'
        placed.append(none)
      } else {
        for (const t of sc.towers) {
          const chip = document.createElement('button')
          chip.type = 'button'
          chip.className = 'placedChip'
          chip.setAttribute('aria-pressed', String(app.selectedPad === t.pad))
          chip.append(icon(t.type), document.createTextNode('P' + (t.pad + 1) + ' · ' + RULES.towers[t.type].name + ' Lv' + t.level + aimSuffix(t, ' · ')))
          chip.onclick = () => {
            app.boardMode = 'build'
            app.towerChoice = null
            app.selectedPad = app.selectedPad === t.pad ? null : t.pad
            renderBoardModes()
            renderDefensesPanel()
          }
          placed.append(chip)
        }
      }
      renderAimDock()
    }

    function renderAimDock() {
      const pad = app.boardMode === 'build' ? app.selectedPad : null
      const tower = pad !== null && app.scenario.towers.find(t => t.pad === pad)
      byId('aimDock').hidden = !tower
      if (!tower) return
      const stats = Game.stats(tower, app.session?.game)
      writeText(byId('aimTitle'), stats.name + ' on Pad ' + (pad + 1) + ' aims at')
      for (const id of Object.keys(TARGETS)) {
        byId('aim_' + id).setAttribute('aria-pressed', String((tower.target || 'first') === id))
      }
      const spread = stats.splash ? 'Splash lands around that ship.' : stats.chain ? 'Lightning jumps on from that ship.'
        : stats.slow ? 'That ship gets slowed.' : ''
      writeText(byId('aimNote'), ('Picks among ships in range. ' + spread).trim())
    }

    function renderSetupPanel() {
      const sc = app.scenario
      const budgetInput = byId('budgetInput')
      if (document.activeElement !== budgetInput) budgetInput.value = String(sc.budget)
      for (const btn of document.querySelectorAll('.budgetPresets button')) {
        btn.setAttribute('aria-pressed', String(Number(btn.dataset.budget) === sc.budget))
      }
      byId('heroOnBtn').setAttribute('aria-pressed', String(sc.hero))
      byId('heroOffBtn').setAttribute('aria-pressed', String(!sc.hero))
      byId('waveMinusBtn').disabled = sc.wave <= 1
      byId('wavePlusBtn').disabled = sc.wave >= RULES.waves.length

      const totalShips = sc.groups.reduce((sum, g) => sum + g.count, 0)
      const maxGroups = Lab.limits?.groups ?? 10
      const maxShips = Lab.limits?.ships ?? 200
      const maxCount = Lab.limits?.count ?? 99
      const minGap = Lab.limits?.gap?.[0] ?? 0.1
      const maxGap = Lab.limits?.gap?.[1] ?? 5
      writeText(byId('fleetSummary'), totalShips + (totalShips === 1 ? ' ship' : ' ships') + ' · ' + sc.groups.length + (sc.groups.length === 1 ? ' group' : ' groups'))
      byId('addGroupBtn').disabled = sc.groups.length >= maxGroups || totalShips >= maxShips
      byId('addBlinkBtn').disabled = sc.groups.length >= maxGroups || totalShips >= maxShips

      const list = byId('groupsList')
      list.replaceChildren()
      sc.groups.forEach((group, idx) => {
        const row = document.createElement('div')
        row.className = 'groupRow'
        row.append(icon(group.type))

        const select = document.createElement('select')
        select.setAttribute('aria-label', 'Ship type for group ' + (idx + 1))
        for (const type of shipTypes) {
          const opt = document.createElement('option')
          opt.value = type
          opt.textContent = SHIP_NAMES[type]
          if (type === group.type) opt.selected = true
          select.append(opt)
        }
        select.onchange = () => {
          const next = cloneScenario(app.scenario)
          next.groups[idx].type = select.value
          applyScenario(next, { seekFrame: 0, syncUrl: true })
        }

        const countInput = document.createElement('input')
        countInput.type = 'number'
        countInput.min = '1'
        countInput.max = String(Math.min(maxCount, Math.max(1, maxShips - (totalShips - group.count))))
        countInput.step = '1'
        countInput.value = String(group.count)
        countInput.title = 'Ship count'
        countInput.setAttribute('aria-label', 'Count for group ' + (idx + 1))
        countInput.onchange = () => {
          const otherShips = app.scenario.groups.reduce((s, g, i) => i === idx ? s : s + g.count, 0)
          const cap = Math.min(maxCount, Math.max(1, maxShips - otherShips))
          const val = clamp(Math.round(Number(countInput.value) || 1), 1, cap)
          const next = cloneScenario(app.scenario)
          next.groups[idx].count = val
          applyScenario(next, { seekFrame: 0, syncUrl: true })
        }

        const gapInput = document.createElement('input')
        gapInput.type = 'number'
        gapInput.min = String(minGap)
        gapInput.max = String(maxGap)
        gapInput.step = '0.05'
        gapInput.value = String(group.gap)
        gapInput.title = 'Gap between ships (seconds)'
        gapInput.setAttribute('aria-label', 'Gap seconds for group ' + (idx + 1))
        gapInput.onchange = () => {
          const val = Math.round(clamp(Number(gapInput.value) || 0.5, minGap, maxGap) * 100) / 100
          const next = cloneScenario(app.scenario)
          next.groups[idx].gap = val
          applyScenario(next, { seekFrame: 0, syncUrl: true })
        }

        const delBtn = document.createElement('button')
        delBtn.type = 'button'
        delBtn.className = 'delGroup'
        delBtn.textContent = '×'
        delBtn.disabled = sc.groups.length <= 1
        delBtn.setAttribute('aria-label', 'Remove group ' + (idx + 1))
        delBtn.onclick = () => {
          if (app.scenario.groups.length <= 1) return
          const next = cloneScenario(app.scenario)
          next.groups.splice(idx, 1)
          applyScenario(next, { seekFrame: 0, syncUrl: true })
        }

        row.append(select, countInput, gapInput, delBtn)
        list.append(row)
      })
    }

    function renderSearchPanel() {
      const s = app.search
      const running = s.status === 'running'
      byId('searchRunBtn').disabled = running || Boolean(app.validationError)
      writeText(byId('searchRunBtn'), running ? 'Searching…' : s.status === 'done' || s.status === 'stopped' ? 'Search again' : 'Find best defense')
      byId('searchStopBtn').hidden = !running

      const progressBox = byId('searchProgressBox')
      progressBox.hidden = !(running || s.status === 'error')
      if (s.status === 'error') {
        writeText(byId('searchProgressText'), s.error || 'Search unavailable')
        writeText(byId('searchProgressPct'), '')
        byId('searchProgressFill').style.width = '0%'
        writeText(byId('searchBestSoFar'), '')
      } else if (running) {
        const pct = s.total ? Math.round(s.covered / s.total * 100) : 0
        writeText(byId('searchProgressText'), 'Covered ' + s.covered + ' / ' + s.total + ' (' + s.tested + ' simulated)')
        writeText(byId('searchProgressPct'), pct + '%')
        byId('searchProgressFill').style.width = pct + '%'
        writeText(byId('searchBestSoFar'), s.bestResult
          ? 'Best so far: ' + s.bestResult.shields + '/' + RULES.lives + ' shields · ' + s.bestResult.spent + ' cr · ' + summarizeTowers(s.bestScenario.towers, RULES)
          : 'Evaluating candidate layouts…')
      }

      const card = byId('searchResultCard')
      const hasWinner = (running || s.status === 'done' || s.status === 'stopped') && s.bestResult && s.bestScenario
      card.hidden = !hasWinner
      if (!hasWinner) return

      const badge = byId('searchCoverageBadge')
      badge.classList.toggle('exhaustive', s.exhaustive)
      writeText(badge, s.exhaustive
        ? 'All ' + s.total + ' plans covered · ' + s.tested + ' simulated'
        : (running ? 'Live · ' : 'Stopped · ') + s.covered + '/' + s.total + ' (' + s.tested + ' sim)')

      const res = s.bestResult
      writeText(byId('searchWinnerSummary'),
        (res.perfect ? 'Perfect! ' : '') +
        res.shields + '/' + RULES.lives + ' shields · ' +
        (res.firstLeak === null ? 'No leaks' : 'Leak ' + formatSeconds(res.firstLeak)) +
        ' · ' + res.spent + '/' + s.bestScenario.budget + ' cr')

      const towersEl = byId('searchWinnerTowers')
      towersEl.replaceChildren()
      if (!s.bestScenario.towers.length) {
        const span = document.createElement('span')
        span.className = 'hintInline'
        span.textContent = 'No towers needed.'
        towersEl.append(span)
      } else {
        for (const t of s.bestScenario.towers) {
          const chip = document.createElement('span')
          chip.className = 'winnerTowerChip'
          chip.append(icon(t.type), document.createTextNode('Pad ' + (t.pad + 1) + ' · ' + RULES.towers[t.type].name + ' Lv' + t.level + aimSuffix(t, ' · ')))
          towersEl.append(chip)
        }
      }

      const deltas = compareResults(res, app.instant || s.baseResult)
      writeText(byId('searchWinnerDelta'), 'Vs current setup: ' + deltas.map(d => d.text).join(' · '))
    }

    function renderPinsPanel() {
      const countEl = byId('pinCount')
      countEl.hidden = app.pins.length === 0
      writeText(countEl, app.pins.length)
      byId('pinAddBtn').disabled = Boolean(app.validationError) || !app.instant
      byId('pinClearBtn').hidden = app.pins.length === 0
      byId('pinsEmpty').hidden = app.pins.length > 0

      const list = byId('pinsList')
      list.replaceChildren()
      for (const pin of app.pins) {
        const card = document.createElement('article')
        card.className = 'pinCard' + (pin.result.perfect ? ' perfect' : '')

        const head = document.createElement('div')
        head.className = 'pinHead'
        const title = document.createElement('strong')
        title.textContent = pin.label
        const shieldBadge = document.createElement('span')
        shieldBadge.className = 'coverageBadge' + (pin.result.perfect ? ' exhaustive' : '')
        shieldBadge.textContent = pin.result.perfect ? 'Perfect' : pin.result.shields + '/' + RULES.lives
        head.append(title, shieldBadge)

        const stats = document.createElement('div')
        stats.className = 'pinStats'
        stats.textContent =
          (pin.result.firstLeak === null ? 'No leaks' : 'Leak ' + formatSeconds(pin.result.firstLeak)) +
          ' · ' + pin.result.spent + '/' + pin.scenario.budget + ' cr · ' +
          (pin.scenario.hero ? 'Soldier' : 'Towers only') +
          (pin.scenario.actions.length ? ' · ' + pin.scenario.actions.length + (pin.scenario.actions.length === 1 ? ' order' : ' orders') : '')

        const deltasEl = document.createElement('div')
        deltasEl.className = 'pinDeltas'
        for (const item of compareResults(pin.result, app.instant)) {
          const pill = document.createElement('span')
          pill.className = 'deltaPill ' + item.tone
          pill.textContent = item.text
          deltasEl.append(pill)
        }

        const btns = document.createElement('div')
        btns.className = 'pinBtns'
        const loadBtn = document.createElement('button')
        loadBtn.type = 'button'
        loadBtn.textContent = 'Load'
        loadBtn.onclick = () => {
          app.selectedPad = null
          app.towerChoice = null
          applyScenario(pin.scenario, { seekFrame: 0, syncUrl: true })
          showToast('Loaded ' + pin.label)
        }
        const watchBtn = document.createElement('button')
        watchBtn.type = 'button'
        watchBtn.className = 'accentBtn'
        watchBtn.textContent = 'Watch'
        watchBtn.onclick = () => {
          app.selectedPad = null
          app.towerChoice = null
          applyScenario(pin.scenario, { seekFrame: 0, syncUrl: true })
          startPlayback()
        }
        const delBtn = document.createElement('button')
        delBtn.type = 'button'
        delBtn.className = 'delPin warnBtn'
        delBtn.textContent = '×'
        delBtn.setAttribute('aria-label', 'Delete pin ' + pin.label)
        delBtn.onclick = () => {
          app.pins = app.pins.filter(p => p.id !== pin.id)
          renderPinsPanel()
        }
        btns.append(loadBtn, watchBtn, delBtn)

        card.append(head, stats, deltasEl, btns)
        list.append(card)
      }
    }

    const waveKey = sc => JSON.stringify([sc.wave, sc.budget, sc.groups])

    function renderArsenal() {
      const { trial, wave, site } = app.arsenal
      if (wave && wave !== waveKey(app.scenario)) {
        endArsenal('Your wave or budget changed. Compare again.')
        return
      }
      byId('arsenalPad').value = site ?? app.scenario.towers[0]?.pad ?? Drill.tesla.pad
      const testing = Boolean(trial) && trial.rows.length < trial.total
      writeText(byId('arsenalRunBtn'), testing ? 'Stop ' + trial.rows.length + '/' + trial.total : 'Compare my wave')
      byId('arsenalResult').hidden = !trial || testing
      const { budget, groups, wave: number } = trial?.scenario || app.scenario
      const ships = groups.reduce((sum, g) => sum + g.count, 0)
      writeText(byId('arsenalScope'), (trial && !wave ? 'Armor example' : 'Wave ' + number) + ' · ' + ships + (ships === 1 ? ' ship' : ' ships') + ' · ' + budget + ' cr cap')
    }

    function endArsenal(message) {
      app.arsenal = { trial: null, wave: null, site: app.arsenal.site }
      writeText(byId('arsenalVerdict'), message)
      renderArsenal()
    }

    function startArsenal(scenario, wave) {
      const site = Number(byId('arsenalPad').value)
      let trial
      try {
        trial = LabArsenal.create(scenario, site)
      } catch (err) {
        endArsenal(err.message)
        return
      }
      app.arsenal = { trial, wave, site }
      writeText(byId('arsenalVerdict'), '')
      function test() {
        if (app.arsenal.trial !== trial) return
        if (trial.advance(12)) showArsenal(trial)
        else requestAnimationFrame(test)
        renderArsenal()
      }
      test()
    }

    function showArsenal(trial) {
      const { ranked, classic, experimental, text } = LabArsenal.verdict(trial.rows)
      const shields = r => r.shields + '/' + RULES.lives + (r.shields ? '' : ' · ' + r.kills + (r.kills === 1 ? ' kill' : ' kills'))
      const leak = r => r.firstLeak === null ? 'No leaks' : formatSeconds(r.firstLeak) + ' ' + SHIP_NAMES[r.leaker]
      const make = (tag, text, className = '') => Object.assign(document.createElement(tag), { textContent: text, className })
      const route = r => r.path.length > 1 ? [make('small', r.path.join(' › '))] : []

      writeText(byId('arsenalVerdict'), text)
      byId('arsenalBest').replaceChildren(...[['Classic', classic], ['Experimental', experimental]].map(([side, r]) => {
        const card = make('div', '', 'arsenalCard' + (r?.perfect ? ' perfect' : ''))
        card.append(make('small', 'Best ' + side), make('strong', r ? r.name : 'Nothing fits'))
        if (r) card.append(...route(r), make('span', shields(r)), make('span', r.spent + ' cr spent'), make('span', leak(r)))
        return card
      }))
      const [next] = trial.over
      writeText(byId('arsenalOver'), (next ? trial.over.length + ' more cost over ' + trial.scenario.budget + ' cr. The cheapest is ' + (next.side === 'classic' ? 'Classic' : 'Experimental') + '\'s ' + next.name + ' at ' + next.spent + ' cr. ' : '') +
        'Experimental has its own ships, and the last step of each path unlocks after wave 5.')
      writeText(byId('arsenalCount'), 'See all ' + ranked.length + ' results')
      byId('arsenalCount').parentElement.hidden = !ranked.length
      byId('arsenalRows').replaceChildren(...ranked.map(r => {
        const row = make('tr', '', r.side)
        const name = make('td', r.name)
        name.append(make('small', r.path.length > 1 ? r.path.join(' › ') : r.side === 'classic' ? 'Classic' : 'Experimental'))
        row.append(name, make('td', r.spent + ' cr'), make('td', shields(r)), make('td', leak(r)))
        return row
      }))
    }

    function renderAll() {
      renderHashBanner()
      renderVerdictBar()
      renderLiveHud()
      renderTransport()
      renderBoardModes()
      renderTimelineAndActions()
      renderDefensesPanel()
      renderSetupPanel()
      renderSearchPanel()
      renderPinsPanel()
      renderArsenal()
    }


    function textSize(size) {
      return Math.max(size, smallestText * unitsPerPixel)
    }

    function drawLabel(text, x, y, color, size = 16) {
      const c = pen
      c.font = '800 ' + textSize(size) + 'px Oxanium, sans-serif'
      c.textAlign = 'center'
      c.lineWidth = 4 * zoom
      c.strokeStyle = ink
      c.strokeText(text, x, y)
      c.fillStyle = color
      c.fillText(text, x, y)
    }

    function drawWarp() {
      const c = pen
      const [x1, y1] = Drill.warp.from
      const [x2, y2] = Drill.warp.to
      const mid = (y1 + y2) / 2
      c.save()
      c.globalAlpha = .72 + .18 * Math.sin(sway * 3)
      const arc = new Path2D()
      arc.moveTo(x1, y1)
      arc.quadraticCurveTo(x1 + 74, mid, x2, y2 + 10)
      c.setLineDash([8, 7])
      c.lineDashOffset = -sway * 26
      shape(c, arc, null, pink, 3 * zoom)
      c.setLineDash([])
      shape(c, 'M' + (x2 - 9) + ' ' + (y2 + 20) + 'L' + x2 + ' ' + (y2 + 8) + 'L' + (x2 + 10) + ' ' + (y2 + 18), null, pink, 3 * zoom)
      oval(c, x1, y1, 11, 6, '#f48cff30', pink, 2)
      oval(c, x2, y2, 15, 8, '#f48cff30', pink, 2)
      const size = textSize(14)
      drawLabel('BLINK WARP', x1 + 44 + 3 * size, mid + 6, '#ffc9ff', 14)
      c.restore()
    }

    function drawRallyCue() {
      const s = app.session
      if (!s?.hero || s.frame > 0 || app.playing) return
      if (Drill.rallied(s).length) return
      if (app.scenario.actions.some(a => a.kind === 'move' && a.frame === 0)) return
      const padIdx = s.game.towers.findIndex(Boolean)
      if (padIdx < 0) return
      const [x, y] = padCoords[padIdx]
      const c = pen
      c.save()
      c.globalAlpha = .58 + .2 * Math.sin(sway * 2.5)
      c.setLineDash([6, 8])
      c.lineDashOffset = -sway * 12
      oval(c, x, y - 4, 62, 62, null, gold, 2 * zoom)
      c.setLineDash([])
      drawLabel('RALLY HERE', x, y - 44 - textSize(13), '#ffe9a8', 13)
      c.restore()
    }

    function drawRing(hero) {
      const c = pen
      const r = Drill.ring(hero)
      oval(c, hero.x, hero.y, r, r, '#ffd35c17')
      c.setLineDash([12, 9])
      c.lineDashOffset = -sway * 18
      oval(c, hero.x, hero.y, r, r, null, '#ffd35cd0', 2.4 * zoom)
      c.setLineDash([])
      if (hero.rank) oval(c, hero.x, hero.y, r + 6, r + 6, null, '#ffd35c60', 1.6 * zoom)

      for (const pad of Drill.rallied(app.session)) {
        const [x, y] = padCoords[pad]
        softGlow(c, x, y - 8, 66 + 5 * Math.sin(sway * 7), '#ffd35c70')
        c.setLineDash([4 * zoom, 6 * zoom])
        c.lineDashOffset = -sway * 30
        shape(c, 'M' + hero.x + ' ' + (hero.y - 30 * zoom) + 'L' + x + ' ' + (y - 24), null, '#ffd35caa', 2.2 * zoom)
        c.setLineDash([])
        drawLabel('RALLY ×' + Drill.ranks[hero.rank].rally, x, y - 44 - textSize(14), gold, 14)
      }

      const pendingMove = !hero.target && app.scenario.actions.find(
        a => a.kind === 'move' && a.frame === (app.session.frame || 0)
      )
      const dest = hero.target || (pendingMove ? [pendingMove.x, pendingMove.y] : null)
      if (dest) {
        const [x, y] = dest
        const bounce = Math.abs(Math.sin(sway * 5)) * 5
        oval(c, x, y, 14, 5.5, '#ffd35c24', gold, 2 * zoom)
        shape(c, 'M' + (x - 7) + ' ' + (y - 20 - bounce) + 'L' + x + ' ' + (y - 11 - bounce) + 'L' + (x + 7) + ' ' + (y - 20 - bounce), null, gold, 3 * zoom)
      }
    }

    function drawPendingStrike() {
      const frame = app.session?.frame || 0
      const pending = app.scenario?.actions?.find(a => a.kind === 'strike' && a.frame === frame)
      if (!pending) return
      const r = app.session?.game?.weapon?.radius || RULES.strike.radius
      const c = pen
      c.save()
      c.setLineDash([8, 6])
      oval(c, pending.x, pending.y, r, r, '#ff57ee20', '#ffa4ff', 2.4 * zoom)
      c.setLineDash([])
      drawLabel('STRIKE QUEUED', pending.x, Math.max(26, pending.y - r - 8), '#ffd0ff', 13)
      c.restore()
    }

    function drawAim() {
      const pad = app.boardMode === 'build' ? app.selectedPad : null
      const g = app.session?.game
      const tower = pad !== null && g?.towers[pad]
      if (!tower) return
      const [x, y] = padCoords[pad]
      const c = pen
      Game.aimedAt(g, pad).forEach((ship, i) => {
        c.setLineDash([5 * zoom, 6 * zoom])
        c.lineDashOffset = -sway * 24
        shape(c, 'M' + x + ' ' + (y - 12) + 'L' + ship.x + ' ' + ship.y, null, '#b6ff5c99', 2 * zoom)
        c.setLineDash([])
        oval(c, ship.x, ship.y, 27, 27, '#b6ff5c1c', lime, 2.5 * zoom)
        if (!i) drawLabel(TARGETS[tower.target || 'first'].name.toUpperCase(), ship.x, ship.y - 42, lime, 13)
      })
    }

    function drawSoldier(hero) {
      const c = pen
      const walking = Boolean(hero.target)
      const swing = walking ? Math.sin(pose.stride) : 0
      const bob = walking ? Math.abs(Math.cos(pose.stride)) * 2.4 : Math.sin(sway * 2.2) * .7
      const sergeant = hero.rank > 0
      const trim = sergeant ? gold : '#b6ff5c'
      c.save()
      c.translate(hero.x, hero.y)
      c.scale(zoom, zoom)
      softGlow(c, 0, -28, 38, '#ffd35c38')
      oval(c, 0, 0, 20, 7, '#060a1ca8', gold, 2)
      c.scale(pose.facing, 1)
      drawLeg(-4, -swing * 6)
      drawLeg(5, swing * 6)
      c.translate(0, -bob)
      shape(c, 'M-18 -39H-7V-21H-18Z', gradient(c, -39, -21, '#41598a', '#1b2747'), ink, 2.5)
      shape(c, 'M-14 -39L-17 -52', null, ink, 2.5)
      oval(c, -17, -53, 2.6, 2.6, Math.sin(sway * 5) >= 0 ? '#ff6b8b' : '#5a2440')
      shape(c, 'M-11 -41Q0 -45 11 -41L13 -22Q0 -16 -13 -22Z', gradient(c, -45, -16, '#f2faff', '#91aacf', '#334973'), ink, 2.6)
      shape(c, 'M-8 -32H9', null, trim, 3)
      shape(c, 'M-12 -22Q0 -17 12 -22', null, ink, 3)
      if (sergeant) for (const y of [-38, -34]) shape(c, 'M-11 ' + y + 'l4 3l4 -3', null, gold, 2.2)
      oval(c, 1, -51, 10.5, 10, gradient(c, -61, -41, '#e9f4ff', '#7790bd', '#26365e'), ink, 2.6)
      shape(c, 'M1 -54H11Q13 -50 10 -47H1Z', gradient(c, -54, -47, '#effeff', '#4cefff'), ink, 1.8)
      if (sergeant) shape(c, 'M-7 -61L1 -65L9 -61', null, gold, 3)
      c.save()
      c.translate(3, -33)
      c.rotate(pose.aim)
      const rifle = new Path2D()
      rifle.roundRect(-5, -3.5, 30, 7, 2.5)
      shape(c, rifle, gradient(c, -4, 4, '#e8f4ff', '#5d7299', '#1d2a4a'), ink, 2.2)
      shape(c, 'M1 0H19', null, trim, 2)
      shape(c, 'M5 3L3 9', null, ink, 3.5)
      if (pose.flash > 0) {
        softGlow(c, 30, 0, 14, '#fff3a8')
        shape(c, 'M26 0L37 -5L34 0L37 5Z', '#fff8c8')
      }
      c.restore()
      c.restore()

      function drawLeg(hip, stride) {
        const path = 'M' + hip + ' -22L' + (hip + stride) + ' -3'
        shape(c, path, null, ink, 7.5)
        shape(c, path, null, '#4b6490', 4)
        oval(c, hip + stride + 2, -2.5, 5, 3, '#1a2440', ink, 2)
      }
    }

    function drawPromotion(spark, t) {
      const c = pen
      const still = reducedMotion.matches
      c.globalAlpha = .28 * Math.max(0, 1 - t * 3)
      c.fillStyle = gold
      c.fillRect(0, 0, BOARD_W, BOARD_H)
      c.globalAlpha = 1 - t
      const y = spark.y - 30 * zoom
      if (!still) {
        for (let i = 0; i < 3; i++) {
          const r = (40 + i * 34) * Math.sqrt(t) + 12
          oval(c, spark.x, y, r, r, null, i === 1 ? '#fff' : gold, 5 * (1 - t))
        }
        for (let i = 0; i < 10; i++) {
          const angle = i * Math.PI / 5 + t
          const d = 30 + 120 * Math.sqrt(t)
          drawLabel('★', spark.x + Math.cos(angle) * d, y + Math.sin(angle) * d + 6, i % 2 ? '#fff6c8' : gold, 16)
        }
      } else {
        softGlow(c, spark.x, y, 90, '#ffd35c80')
      }
      const size = textSize(26)
      const rise = still ? 0 : 30 * t
      const above = spark.y - 96 * zoom - rise
      drawLabel(Drill.ranks[1].name.toUpperCase() + '!', spark.x, above > 100 + size ? above : spark.y + 14 * zoom + size + rise, gold, 26)
    }

    function drawSparks(dt) {
      const c = pen
      let keep = 0
      for (const spark of sparks) {
        spark.age += dt
        if (spark.age >= spark.duration) continue
        sparks[keep++] = spark
        const t = spark.age / spark.duration
        c.globalAlpha = 1 - t
        if (spark.kind === 'bolt') {
          const path = 'M' + spark.from.x + ' ' + spark.from.y + 'L' + spark.x + ' ' + spark.y
          shape(c, path, null, '#ffd35c99', (6 * (1 - t) + 1) * zoom)
          shape(c, path, null, '#fff', 1.6 * zoom)
          softGlow(c, spark.x, spark.y, 14, '#ffe58ccc')
        } else {
          drawPromotion(spark, t)
        }
      }
      sparks.length = keep
      c.globalAlpha = 1
    }

    function handleStepEvents(events) {
      if (!events || !events.length) return
      const engine = []
      const hero = app.session?.hero
      for (const ev of events) {
        if (ev.kind === 'bolt' && hero) {
          pose.facing = ev.x < hero.x ? -1 : 1
          pose.aim = clamp(Math.atan2(ev.y - (hero.y - 33 * zoom), Math.abs(ev.x - hero.x)), -1.1, 1.1)
          pose.hold = .5
          pose.flash = .08
          const reach = 30
          sparks.push({
            kind: 'bolt',
            x: ev.x,
            y: ev.y,
            age: 0,
            duration: .16,
            from: {
              x: hero.x + pose.facing * (3 + Math.cos(pose.aim) * reach) * zoom,
              y: hero.y + (Math.sin(pose.aim) * reach - 33) * zoom
            }
          })
        } else if (ev.kind === 'promote') {
          sparks.push({ kind: 'promote', x: ev.x, y: ev.y, age: 0, duration: 1.8 })
          byId('liveRank').classList.add('promoted')
          showCallout('Sergeant! Wider ring, harder hits', 2.4)
        } else {
          engine.push(ev)
          if (ev.kind === 'warp') showCallout('Blink warped up the climb!', 1.6)
          if (ev.kind === 'leak') showCallout((SHIP_NAMES[ev.type] || ev.type) + ' leaked!', 1.8)
          if (ev.kind === 'strike') showCallout('Orbital strike impact!', 1.6)
        }
      }
      if (engine.length) field.animate(engine, app.session.game)
    }

    function animatePose(dt) {
      const hero = app.session?.hero
      if (!hero) return
      pose.hold = Math.max(0, pose.hold - dt)
      pose.flash = Math.max(0, pose.flash - dt)
      if (hero.target) {
        pose.stride += dt * 13
        if (!pose.hold && Math.abs(hero.target[0] - hero.x) > 2) pose.facing = Math.sign(hero.target[0] - hero.x)
      } else {
        pose.stride = 0
      }
      if (!pose.hold) pose.aim *= Math.max(0, 1 - dt * 6)
    }

    function frame(now) {
      requestAnimationFrame(frame)
      if (resizing) {
        field.resize()
        unitsPerPixel = BOARD_W / (canvas.clientWidth || BOARD_W)
        zoom = clamp(unitsPerPixel / 1.4, 1, 1.55)
        resizing = false
      }
      const dt = lastRaf === null ? 0 : Math.min(.1, Math.max(0, now - lastRaf) / 1000)
      lastRaf = now

      if (app.playing && app.session && !app.validationError) {
        const rate = app.boardMode === 'strike' && isStrikeReady() ? .25 : app.speed
        accum += dt * rate
        let stepped = false
        while (accum >= TICK && app.playing) {
          accum -= TICK
          if (app.session.done || app.session.game.phase !== 'running') {
            app.playing = false
            renderTransport()
            renderBoardModes()
            break
          }
          const events = Lab.step(app.session)
          saveCheckpoint(app.session)
          handleStepEvents(events)
          stepped = true
          if (app.session.done || app.session.game.phase !== 'running') {
            app.playing = false
            renderTransport()
            renderBoardModes()
            break
          }
        }
        if (stepped) {
          renderLiveHud()
        }
      } else {
        accum = 0
      }

      const liveDt = app.playing ? dt : 0
      animTime += dt
      sway = reducedMotion.matches ? 0 : animTime
      animatePose(liveDt * app.speed)

      if (app.session?.game) {
        const buildFocus = app.boardMode === 'build' ? (app.selectedPad ?? app.hoverPad) : null
        const buildChoice = app.boardMode === 'build' ? app.towerChoice : null
        const aimingStrike = app.boardMode === 'strike' && isStrikeReady()
        field.draw(app.session.game, buildFocus, buildChoice, liveDt, aimingStrike, app.aimPoint)
        if (hasBlinkThreat(app.scenario, app.session.game)) drawWarp()
        drawPendingStrike()
        drawAim()
        if (app.session.hero) {
          drawRallyCue()
          drawRing(app.session.hero)
          drawSoldier(app.session.hero)
        }
        drawSparks(liveDt || dt * .5)
      }
      renderLiveHud()
    }


    function setupStaticControls() {
      byId('logo').append(icon('blue'))
      document.querySelector('link[rel=icon]').href = Art.red.toDataURL()
      for (const el of document.querySelectorAll('[data-art]')) el.append(icon(el.dataset.art))

      for (const selId of ['waveSelect', 'setupWaveSelect']) {
        const sel = byId(selId)
        for (let w = 1; w <= RULES.waves.length; w++) {
          const opt = document.createElement('option')
          opt.value = String(w)
          const boss = Game.wavePlan(w, 'vega').find(g => RULES.enemies[g.type].barrier)
          opt.textContent = boss ? 'Wave ' + w + ' · ' + SHIP_NAMES[boss.type] : 'Wave ' + w
          sel.append(opt)
        }
      }

      const padsEl = byId('pads')
      padCoords.forEach(([x, y], i) => {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.id = 'labPad' + i
        btn.style.left = (x / BOARD_W * 100) + '%'
        btn.style.top = (y / BOARD_H * 100) + '%'
        btn.onclick = () => {
          if (app.boardMode !== 'build') return
          setActiveTab('defenses')
          const occupied = app.scenario.towers.some(t => t.pad === i)
          if (app.towerChoice && !occupied) {
            const out = placeTower(app.scenario, i, app.towerChoice, RULES)
            if (!out.ok) return showToast(out.reason)
            app.selectedPad = i
            app.towerChoice = null
            applyScenario(out.scenario, { seekFrame: 0, syncUrl: true })
            showToast(RULES.towers[out.scenario.towers.find(t => t.pad === i).type].name + ' built on Pad ' + (i + 1))
            return
          }
          app.towerChoice = null
          app.selectedPad = app.selectedPad === i ? null : i
          renderDefensesPanel()
        }
        btn.onpointerenter = e => { if (e.pointerType === 'mouse') app.hoverPad = i }
        btn.onpointerleave = () => { if (app.hoverPad === i) app.hoverPad = null }
        btn.onfocus = () => { if (btn.matches(':focus-visible')) app.hoverPad = i }
        btn.onblur = () => { if (app.hoverPad === i) app.hoverPad = null }
        padsEl.append(btn)
      })

      for (const [id, { name, desc }] of Object.entries(TARGETS)) {
        const option = document.createElement('button')
        option.type = 'button'
        option.id = 'aim_' + id
        const label = document.createElement('b')
        label.textContent = name
        const hint = document.createElement('small')
        hint.textContent = desc
        option.append(label, hint)
        option.onclick = () => aimTower(app.selectedPad, id)
        byId('aimPicker').append(option)
      }

      const shopEl = byId('towerShop')
      TOWER_TYPES.forEach((type, i) => {
        const spec = RULES.towers[type]
        const card = document.createElement('button')
        card.type = 'button'
        card.className = 'towerCard'
        card.id = 'shop_' + type
        card.dataset.type = type

        const portrait = document.createElement('span')
        portrait.className = 'portrait'
        portrait.append(icon(type))

        const meta = document.createElement('span')
        meta.className = 'meta'
        const name = document.createElement('span')
        name.className = 'tName'
        name.textContent = spec.name
        const desc = document.createElement('span')
        desc.className = 'tDesc'
        desc.textContent = TOWER_DESCS[type]
        const price = document.createElement('span')
        price.className = 'cardPrice'
        price.append(icon('coin'), document.createTextNode(String(spec.cost)))
        meta.append(name, desc, price)

        const key = document.createElement('kbd')
        key.setAttribute('aria-hidden', 'true')
        key.textContent = String(i + 1)

        card.append(portrait, meta, key)
        card.onclick = () => selectTowerChoice(type)
        shopEl.append(card)
      })
    }

    function selectTowerChoice(type) {
      setActiveTab('defenses')
      app.boardMode = 'build'
      if (app.selectedPad !== null) {
        const out = placeTower(app.scenario, app.selectedPad, type, RULES)
        if (!out.ok) {
          showToast(out.reason)
          return
        }
        app.towerChoice = null
        applyScenario(out.scenario, { seekFrame: 0, syncUrl: true })
        showToast(RULES.towers[type].name + ' placed on Pad ' + (app.selectedPad + 1))
        return
      }
      const left = app.scenario.budget - totalSpent(app.scenario.towers, RULES)
      if (RULES.towers[type].cost > left) {
        showToast('Need ' + (RULES.towers[type].cost - left) + ' more credits.')
        return
      }
      app.towerChoice = app.towerChoice === type ? null : type
      renderBoardModes()
      renderDefensesPanel()
    }

    function boardCoordsFromEvent(e) {
      const rect = canvas.getBoundingClientRect()
      return {
        x: (e.clientX - rect.left) / rect.width * BOARD_W,
        y: (e.clientY - rect.top) / rect.height * BOARD_H
      }
    }

    canvas.addEventListener('pointermove', e => {
      if (app.boardMode === 'strike' && isStrikeReady()) {
        app.aimPoint = boardCoordsFromEvent(e)
      }
    })
    canvas.addEventListener('pointerleave', () => {
      if (app.boardMode === 'strike') app.aimPoint = null
    })
    canvas.addEventListener('click', e => {
      const { x, y } = boardCoordsFromEvent(e)
      if (app.boardMode === 'move') {
        takeOverAtCurrentFrame('move', x, y)
      } else if (app.boardMode === 'strike') {
        takeOverAtCurrentFrame('strike', x, y)
      } else {
        app.selectedPad = null
        app.towerChoice = null
        renderDefensesPanel()
      }
    })

    byId('presetHeroBtn').onclick = loadPresetHero
    byId('setupHeroPresetBtn').onclick = loadPresetHero
    byId('waveSelect').onchange = e => loadStockWave(e.target.value)
    byId('setupWaveSelect').onchange = e => loadStockWave(e.target.value)
    byId('waveMinusBtn').onclick = () => loadStockWave(app.scenario.wave - 1)
    byId('wavePlusBtn').onclick = () => loadStockWave(app.scenario.wave + 1)
    byId('shareBtn').onclick = openShareDialog
    byId('hashBannerDismiss').onclick = () => {
      app.hashError = null
      syncHash(true)
      renderHashBanner()
    }

    byId('jumpLeakBtn').onclick = () => {
      if (!app.instant || app.instant.firstLeak === null) return
      const target = Math.max(0, app.instant.firstLeak - 90)
      seekToFrame(target)
      showToast('Jumped to ' + formatSeconds(target) + ' (before first leak)')
    }
    byId('pinBtn').onclick = () => pinScenario(app.scenario, app.instant)
    byId('quickSearchBtn').onclick = startSearch

    byId('playBtn').onclick = togglePlayback
    byId('restartBtn').onclick = rewindReplay
    byId('speedBtn').onclick = () => {
      app.speed = app.speed === 1 ? 2 : app.speed === 2 ? 4 : 1
      renderTransport()
    }
    byId('modeBuild').onclick = () => setBoardMode('build')
    byId('modeMove').onclick = () => setBoardMode('move')
    byId('modeStrike').onclick = () => {
      if (app.boardMode === 'strike') setBoardMode(app.scenario.hero ? 'move' : 'build')
      else setBoardMode('strike')
    }
    byId('scrubber').oninput = e => seekToFrame(e.target.valueAsNumber)
    byId('stepBackBtn').onclick = () => seekToFrame((app.session?.frame || 0) - FPS)
    byId('stepFwdBtn').onclick = () => seekToFrame((app.session?.frame || 0) + FPS)
    byId('clearActionsBtn').onclick = () => {
      const next = cloneScenario(app.scenario)
      next.actions = []
      applyScenario(next, { seekFrame: 0, syncUrl: true })
      showToast('Cleared timed inputs')
    }

    byId('tabDefenses').onclick = () => setActiveTab('defenses')
    byId('tabSetup').onclick = () => setActiveTab('setup')
    byId('tabSearch').onclick = () => setActiveTab('search')
    byId('tabPins').onclick = () => setActiveTab('pins')

    byId('clearTowersBtn').onclick = () => {
      const next = cloneScenario(app.scenario)
      next.towers = []
      app.selectedPad = null
      app.towerChoice = null
      applyScenario(next, { seekFrame: 0, syncUrl: true })
      showToast('Cleared all towers')
    }
    byId('trimTowersBtn').onclick = () => {
      app.selectedPad = null
      applyScenario(trimTowersToBudget(app.scenario, RULES), { seekFrame: 0, syncUrl: true })
      showToast('Trimmed towers to fit budget')
    }

    function updateBudget(value) {
      const parsed = Number(value)
      const maxBudget = Lab.limits?.budget ?? 5000
      const clean = clamp(Number.isFinite(parsed) ? Math.round(parsed) : 0, 0, maxBudget)
      const next = cloneScenario(app.scenario)
      next.budget = clean
      applyScenario(next, { seekFrame: 0, syncUrl: true })
    }
    byId('budgetInput').onchange = e => updateBudget(e.target.value)
    byId('budgetMinusBtn').onclick = () => updateBudget(app.scenario.budget - 50)
    byId('budgetPlusBtn').onclick = () => updateBudget(app.scenario.budget + 50)
    for (const btn of document.querySelectorAll('.budgetPresets button')) {
      btn.onclick = () => updateBudget(Number(btn.dataset.budget))
    }
    byId('heroOnBtn').onclick = () => {
      const { scenario: next } = setHeroEnabled(app.scenario, true)
      applyScenario(next, { seekFrame: 0, syncUrl: true })
    }
    byId('heroOffBtn').onclick = () => {
      const { scenario: next, clearedMoves } = setHeroEnabled(app.scenario, false)
      applyScenario(next, { seekFrame: 0, syncUrl: true })
      if (clearedMoves) showToast('Soldier off · cleared ' + clearedMoves + ' soldier ' + (clearedMoves === 1 ? 'move' : 'moves'))
    }
    byId('addGroupBtn').onclick = () => {
      const maxGroups = Lab.limits?.groups ?? 10
      const maxShips = Lab.limits?.ships ?? 200
      const totalShips = app.scenario.groups.reduce((s, g) => s + g.count, 0)
      if (app.scenario.groups.length >= maxGroups || totalShips >= maxShips) return
      const next = cloneScenario(app.scenario)
      next.groups.push({ type: 'red', count: Math.min(6, maxShips - totalShips), gap: 0.6 })
      applyScenario(next, { seekFrame: 0, syncUrl: true })
    }
    byId('addBlinkBtn').onclick = () => {
      const maxGroups = Lab.limits?.groups ?? 10
      const maxShips = Lab.limits?.ships ?? 200
      const totalShips = app.scenario.groups.reduce((s, g) => s + g.count, 0)
      if (app.scenario.groups.length >= maxGroups || totalShips >= maxShips) return
      const next = cloneScenario(app.scenario)
      next.groups.push({ type: 'blink', count: 1, gap: 1 })
      applyScenario(next, { seekFrame: 0, syncUrl: true })
      showToast('Added +1 Blink to wave')
    }
    byId('resetWaveGroupsBtn').onclick = () => {
      const stock = Lab.scenario(app.scenario.wave)
      const next = cloneScenario(app.scenario)
      next.groups = stock.groups.map(g => ({ ...g }))
      applyScenario(next, { seekFrame: 0, syncUrl: true })
      showToast('Restored stock Wave ' + next.wave + ' fleet')
    }

    byId('searchRunBtn').onclick = startSearch
    byId('searchStopBtn').onclick = stopSearch
    byId('adoptWatchBtn').onclick = () => adoptWinner(true)
    byId('adoptBtn').onclick = () => adoptWinner(false)
    byId('pinWinnerBtn').onclick = () => {
      if (!app.search.bestScenario || !app.search.bestResult) return
      pinScenario(
        app.search.bestScenario,
        app.search.bestResult,
        'Search winner · ' + summarizeTowers(app.search.bestScenario.towers, RULES)
      )
      setActiveTab('pins')
    }

    byId('pinAddBtn').onclick = () => pinScenario(app.scenario, app.instant)
    byId('pinClearBtn').onclick = () => {
      app.pins = []
      renderPinsPanel()
    }

    padCoords.forEach((_, i) => byId('arsenalPad').append(new Option('Pad ' + (i + 1), i)))
    byId('arsenalPad').onfocus = e => { app.hoverPad = Number(e.target.value) }
    byId('arsenalPad').onblur = () => { app.hoverPad = null }
    byId('arsenalPad').onchange = e => {
      const { trial, wave } = app.arsenal
      app.hoverPad = app.arsenal.site = Number(e.target.value)
      if (trial) startArsenal(trial.scenario, wave)
    }
    byId('arsenalRunBtn').onclick = () => {
      const { trial } = app.arsenal
      if (trial && trial.rows.length < trial.total) endArsenal('Stopped.')
      else startArsenal(app.scenario, waveKey(app.scenario))
    }
    byId('arsenalExampleBtn').onclick = () => startArsenal(LabArsenal.example(), null)
    byId('arsenalEditBtn').onclick = () => setActiveTab('setup')

    const shareDialog = byId('shareDialog')
    byId('shareCloseBtn').onclick = () => shareDialog.close()
    byId('shareUrl').onclick = e => e.target.select()
    byId('shareCopyBtn').onclick = () => {
      Invite.copy(byId('shareUrl'), byId('shareFeedback'), 'Link copied! Paste in a clean profile to play.')
    }
    byId('shareNativeBtn').onclick = () => {
      const url = byId('shareUrl').value
      Invite.send(
        { text: 'Try my Saucer Siege Lab challenge!', url },
        () => Invite.copy(byId('shareUrl'), byId('shareFeedback'), 'Link copied!')
      )
    }

    document.addEventListener('keydown', e => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return
      if (shareDialog.open) return
      if (e.target.closest?.('input,select,textarea')) return
      if (e.code === 'Space' && !e.target.closest?.('button,a')) {
        e.preventDefault()
        togglePlayback()
      } else if (e.code === 'KeyR') {
        rewindReplay()
      } else if (e.code === 'KeyM' && app.scenario?.hero) {
        setBoardMode(app.boardMode === 'move' ? 'build' : 'move')
      } else if (e.code === 'KeyQ' && isStrikeReady()) {
        if (app.boardMode === 'strike') fireStrikeAtLeader()
        else setBoardMode('strike')
      } else if (e.code === 'KeyT') {
        cycleAim()
      } else if (/^[1-4]$/.test(e.key)) {
        selectTowerChoice(TOWER_TYPES[Number(e.key) - 1])
      } else if (e.key === 'Escape') {
        app.selectedPad = null
        app.towerChoice = null
        if (app.boardMode === 'strike') app.boardMode = app.scenario?.hero ? 'move' : 'build'
        renderBoardModes()
        renderDefensesPanel()
      } else if (e.key === 'ArrowLeft') {
        seekToFrame((app.session?.frame || 0) - (e.shiftKey ? 1 : FPS))
      } else if (e.key === 'ArrowRight') {
        seekToFrame((app.session?.frame || 0) + (e.shiftKey ? 1 : FPS))
      }
    })

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && app.playing) pausePlayback()
    })

    window.addEventListener('hashchange', () => {
      if (location.hash === app.lastHash) return
      loadFromHash(location.hash)
    })

    window.addEventListener('resize', () => paintSky(byId('sky'), 'vega'))
    new ResizeObserver(() => { resizing = true }).observe(boardEl)

    setupStaticControls()
    field.setMap('vega')
    paintSky(byId('sky'), 'vega')
    loadFromHash(location.hash)
    requestAnimationFrame(frame)
  }

  if (typeof document !== 'undefined') {
    initBrowser()
  }

  return {
    FPS,
    TOWER_TYPES,
    TARGETS,
    SHIP_NAMES,
    cloneScenario,
    towerCost,
    totalSpent,
    formatSeconds,
    clampMove,
    clampStrike,
    placeTower,
    upgradeTower,
    downgradeTower,
    removeTower,
    setTowerTarget,
    trimTowersToBudget,
    recordTakeoverAction,
    removeActionAt,
    setHeroEnabled,
    summarizeTowers,
    compareResults,
    describeNextStep,
    createSearchRunner,
    hasBlinkThreat,
    buildPreviewGame
  }
})()

if (typeof module !== 'undefined') module.exports = LabUI
