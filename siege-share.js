const SiegeShare = (() => {
  const node = typeof module !== 'undefined'
  const forces = node ? require('./forces.js') : Forces
  const saves = node ? require('./siege-save.js') : SiegeSave

  const home = 'https://briedle-labs.github.io/saucer-siege/'
  const verdicts = ['Too easy','Just right','Too hard','Something broke']
  const limit = 16384

  // Links already sent were packed against this exact text. Changing it needs a new version.
  const version = '1'
  const primer = '"retries":0,"contracts":0,"contract":false,"nuked":false,"spent":0,"seed":' +
    '{"kind":"contract"},{"kind":"merge","pad":1,"from":2},{"kind":"tech","id":"salvage"},{"kind":"skill","id":"' +
    'signals","rally","weakest","last","first","rocket","mortar","marksman","sniper","railgun","chemical","science","tesla","gunner","minigun",' +
    '{"kind":"sell","pad":3},{"kind":"aim","pad":4,"id":"weakest"},{"kind":"move","x":300,"y":250},' +
    '{"kind":"upgrade","pad":5,"id":"gunner"},{"kind":"build","pad":0},{"kind":"build","pad":6}]}' +
    '{"start":{"rank":0,"merit":0,"skills":[],"hero":[184,270],"salvage":null,"towers":[["infantry"],["infantry"],' +
    'null,null,null,null,null,null,null,null],"wave":0,"gold":150,"lives":20,"pops":0,"charge":0,"strikes":0,' +
    '"totalDamage":0,"waveDamage":0,"bestShot":0,"waveBest":0},"plan":[{"kind":"build","pad":'
  const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  const reach = 2047
  const shortest = 3
  const longest = shortest + 31

  const { slot } = saves
  const bytes = text => [...new TextEncoder().encode(text)]

  function pack(text) {
    const past = bytes(primer)
    let at = past.length
    past.push(...bytes(text))
    let packed = '', held = 0, size = 0

    function put(value, width) {
      for (let i = width - 1; i >= 0; i--) {
        held = held << 1 | value >> i & 1
        if (++size < 6) continue
        packed += digits[held]
        held = size = 0
      }
    }

    while (at < past.length) {
      let best = 0, from = 0
      for (let i = Math.max(0,at - reach); i < at; i++) {
        let run = 0
        while (run < longest && at + run < past.length && past[i + run] === past[at + run]) run++
        if (run > best) [best, from] = [run, i]
      }
      if (best < shortest) {
        put(past[at++],9)
        continue
      }
      put(1,1)
      put(at - from,11)
      put(best - shortest,5)
      at += best
    }
    if (size) put(0,6 - size)
    return packed
  }

  function unpack(packed) {
    const past = bytes(primer)
    const start = past.length
    let at = 0

    function take(width) {
      let value = 0
      for (; width; width--, at++) value = value << 1 | digits.indexOf(packed[at / 6 | 0]) >> 5 - at % 6 & 1
      return value
    }

    // Fewer than nine bits left can only be padding.
    while (packed.length * 6 - at >= 9) {
      if (!take(1)) past.push(take(8))
      else {
        if (packed.length * 6 - at < 16) return null
        const back = take(11)
        if (!back || back > past.length) return null
        for (let run = take(5) + shortest; run; run--) past.push(past[past.length - back])
      }
      if (past.length - start > limit) return null
    }
    return new TextDecoder('utf-8',{ fatal:true }).decode(new Uint8Array(past.slice(start)))
  }

  function saved(text) {
    if (typeof text !== 'string' || text.length > limit) return false
    try {
      const { start, plan } = JSON.parse(text)
      return !!start && typeof start === 'object' && !Array.isArray(start) && Array.isArray(plan)
    } catch { return false }
  }

  // The way back to earlier waves stays on the device. It would make every link several times as long.
  function slim(text) {
    const run = JSON.parse(text)
    if (!('earlier' in run || 'falls' in run)) return text
    delete run.earlier
    delete run.falls
    return JSON.stringify(run)
  }

  // Without a run to share this is the plain campaign link. A run without a map is from Vega Rift, like every
  // link sent before there were three.
  function link(mode, text, map = 'vega') {
    const campaign = home + '?campaign=' + mode + (map === 'vega' ? '' : '&map=' + map)
    return saved(text) ? campaign + '#run=' + version + pack(slim(text)) : campaign
  }

  function read(hash) {
    const [, found, packed] = /^#run=(\d)([\w-]+)$/.exec(hash) || []
    if (found !== version || packed.length > limit * 1.5) return null
    try {
      const text = unpack(packed)
      return saved(text) ? text : null
    } catch { return null }
  }

  function current(mode, storage, map = 'vega', game = 'campaign') {
    try { return storage.getItem(slot(mode,map,game)) }
    catch { return null }
  }

  // Writes stay in memory. Reads of anything but the visiting run still see this device.
  function borrowed(mode, map, text, storage) {
    const own = new Map([[slot(mode,map),text]])
    return {
      getItem(key) {
        if (own.has(key)) return own.get(key)
        try { return storage.getItem(key) }
        catch { return null }
      },
      setItem:(key, value) => { own.set(key,String(value)) },
      removeItem:key => { own.set(key,null) }
    }
  }

  function arrive(mode, hash, storage, map = 'vega') {
    if (!hash.startsWith('#run=')) return { storage, visiting:null, unreadable:false }
    const text = read(hash)
    const visit = text && borrowed(mode,map,text,storage)
    const visiting = visit && saves.summary(mode,visit,map)
    return visiting ? { storage:visit, visiting, unreadable:false } : { storage, visiting:null, unreadable:true }
  }

  const plural = (count, word) => count + ' ' + word + (count === 1 ? '' : 's')
  const lines = (...parts) => parts.filter(Boolean).join('\n')

  function feedback({ verdict, note = '', mode, map, wave, shields, url }) {
    const place = [map && forces.rules().sectors[map].name, forces.modes[mode]?.name, wave && 'wave ' + wave, Number.isFinite(shields) && plural(shields,'shield') + ' left']
    return lines('Saucer Siege' + (verdicts.includes(verdict) ? ': ' + verdict : ' feedback'),
      place.filter(Boolean).join(', '), note.trim(), url)
  }

  function result({ mode, map = 'vega', won, shields, wave, medals = [], url }) {
    const { lives, sectors } = forces.rules(mode)
    const total = forces.waves(map).length
    const place = sectors[map].name + (mode === 'veteran' ? ' on Veteran' : '')
    const earned = medals.filter(({ state }) => state === 'earned').length
    const boast = wave > total
      ? 'I reached wave ' + wave + ' at ' + place + ', ' + (wave - total) + ' past the Rift Titan. Can you get further?'
      : won
      ? 'I held ' + place + ' with ' + (shields === lives ? 'all ' + lives : shields + ' of ' + lives) + ' shields' +
        (earned ? ' and ' + plural(earned,'medal') : '') + '. Your turn.'
      : 'I made it to wave ' + wave + ' of ' + total + ' at ' + place + '. Can you get further?'
    return lines(boast,url)
  }

  return { verdicts, link, read, current, arrive, feedback, result }
})()

if (typeof module !== 'undefined') module.exports = SiegeShare
