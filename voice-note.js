// Lets a player speak the note in "Tell the makers". The browser does the listening and nothing is recorded here.
const VoiceNote = (() => {
  const icons = {
    speak: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>'
  }
  const refused = ['not-allowed','service-not-allowed']
  const says = {
    starting: 'Starting the microphone…',
    listening: 'Listening. Tap again to stop.',
    full: 'Your note is full.',
    unheard: 'No words heard. Tap to try again, or type.',
    refused: 'The microphone is not allowed. You can type instead.',
    failed: 'Listening stopped working. You can type instead.'
  }

  let blocked = false
  let quitLast = () => {}

  const recognizer = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition
  const available = () => !blocked && !!recognizer()

  const plain = text => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu,'').replace(/\s+/g,' ').trim()

  function repeats(next, before) {
    const old = plain(before)
    return !!old && (plain(next) + ' ').startsWith(old + ' ')
  }

  // Phones can list a finished phrase again, alone or with the next words added. The later one replaces it.
  function spoken(results) {
    let phrases = []
    for (const result of Array.from(results)) {
      const next = (result[0]?.transcript ?? '').trim()
      if (!next) continue
      if (repeats(next,phrases.join(' '))) phrases = [next]
      else if (repeats(next,phrases.at(-1) ?? '')) phrases[phrases.length - 1] = next
      else phrases.push(next)
    }
    return phrases.join(' ')
  }

  // Cutting at the limit must not leave half an emoji.
  function add(typed, words, limit) {
    const gap = !typed || /\s$/.test(typed) ? '' : ' '
    return (typed + gap + words).slice(0,limit).replace(/[\uD800-\uDBFF]$/,'')
  }

  function dismiss(recognition) {
    try { recognition.abort() }
    catch { /* It had already ended. */ }
  }

  // `show` hears { listening, message } on every change. `toggle` belongs on the button.
  function dictation(field, dialog, show, { page = document, view = window } = {}) {
    let quit = null, finish = null

    function start() {
      quit?.()
      if (field.value.length >= field.maxLength) return show({ listening:false, message:says.full })
      const Recognition = recognizer()
      const recognition = new Recognition()
      const typed = field.value
      const events = new AbortController()
      let live = true, started = false, stopping = false, heard = false, writing = false

      function end(message = '') {
        if (!live) return
        live = false
        events.abort()
        quit = finish = null
        show({ listening:false, message })
      }
      function leave(message) {
        end(message)
        dismiss(recognition)
      }
      quit = () => leave()
      finish = () => {
        if (!started) return leave()
        // The last words arrive after this, so keep the text open until the browser says it is done.
        stopping = true
        finish = null
        show({ listening:false, message:'' })
        try { recognition.stop() }
        catch { leave() }
      }

      recognition.continuous = true
      recognition.interimResults = true
      recognition.lang = globalThis.navigator?.language || 'en-US'
      recognition.onstart = () => {
        // The permission question can be answered after the player has left.
        if (!live) return dismiss(recognition)
        started = true
        show({ listening:true, message:says.listening })
      }
      recognition.onresult = ({ results }) => {
        const words = live && spoken(results)
        if (!words) return
        heard = true
        const next = add(typed,words,field.maxLength)
        if (next !== field.value) {
          field.value = next
          writing = true
          field.dispatchEvent(new Event('input',{ bubbles:true }))
          writing = false
          field.scrollTop = field.scrollHeight
        }
        if (next.length >= field.maxLength) leave(says.full)
      }
      recognition.onerror = ({ error }) => {
        if (!live) return
        if (refused.includes(error)) blocked = true
        if (error === 'aborted') leave()
        else if (error === 'no-speech') leave(stopping ? '' : says.unheard)
        else leave(blocked ? says.refused : says.failed)
      }
      recognition.onend = () => end(heard || stopping ? '' : says.unheard)

      const { signal } = events
      dialog.addEventListener('close',quit,{ signal })
      view.addEventListener('pagehide',quit,{ signal })
      page.addEventListener('visibilitychange',() => page.hidden && quit(),{ signal })
      // Typing takes over, so later results cannot overwrite an edit.
      field.addEventListener('input',() => writing || quit(),{ signal })

      show({ listening:true, message:says.starting })
      try { recognition.start() }
      catch { leave(says.failed) }
    }

    return { toggle:() => finish ? finish() : start(), quit:() => quit?.() }
  }

  // Returns the note box, with a microphone beside it where the browser can listen.
  function around(field, dialog) {
    quitLast()
    if (!available()) return field
    const button = document.createElement('button')
    const status = document.createElement('output')
    const box = document.createElement('div')
    button.type = 'button'
    button.className = 'siege-mic'
    status.className = 'siege-hearing'
    box.className = 'siege-say'

    function show({ listening, message }) {
      const label = listening ? 'Stop listening' : 'Speak your note'
      if (button.getAttribute('aria-label') !== label) {
        button.setAttribute('aria-pressed',listening)
        button.setAttribute('aria-label',label)
        button.title = label
        button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[listening ? 'stop' : 'speak'] + '</svg>'
      }
      status.textContent = message
      if (blocked) {
        if (document.activeElement === button) field.focus({ preventScroll:true })
        button.hidden = true
      }
    }

    const { toggle, quit } = dictation(field,dialog,show)
    quitLast = quit
    button.onclick = toggle
    show({ listening:false, message:'' })
    box.append(field,button,status)
    return box
  }

  return { available, spoken, add, dictation, around }
})()

if (typeof module !== 'undefined') module.exports = VoiceNote
