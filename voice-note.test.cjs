const test = require('node:test')
const assert = require('node:assert/strict')

class Recognizer {
  static made = []
  calls = []
  constructor() { Recognizer.made.push(this) }
  start() { this.calls.push('start') }
  stop() { this.calls.push('stop') }
  abort() { this.calls.push('abort') }
  say(...phrases) { this.onresult({ results:phrases.map(transcript => [{ transcript }]) }) }
}

// Each visit loads the file afresh, because a refusal lasts for the visit.
function visit(typed = '', Recognition = Recognizer) {
  delete require.cache[require.resolve('./voice-note.js')]
  globalThis.webkitSpeechRecognition = Recognition
  Recognizer.made = []
  const VoiceNote = require('./voice-note.js')
  const field = Object.assign(new EventTarget(),{ value:typed, maxLength:400 })
  const dialog = new EventTarget(), view = new EventTarget(), page = Object.assign(new EventTarget(),{ hidden:false })
  const seen = { previews:[] }
  field.addEventListener('input',() => seen.previews.push(field.value))
  const { toggle, quit } = VoiceNote.dictation(field,dialog,state => Object.assign(seen,state),{ page, view })
  const listen = () => {
    toggle()
    const recognition = Recognizer.made.at(-1)
    recognition.onstart()
    return recognition
  }
  return { VoiceNote, field, dialog, view, page, seen, toggle, quit, listen }
}

test('nothing listens until the tap, and the state is clear from tap to end', () => {
  const { toggle, seen } = visit()
  assert.equal(Recognizer.made.length,0)
  toggle()
  const [recognition] = Recognizer.made
  assert.deepEqual(recognition.calls,['start'])
  assert.deepEqual([seen.listening,seen.message],[true,'Starting the microphone…'])
  recognition.onstart()
  assert.deepEqual([seen.listening,seen.message],[true,'Listening. Tap again to stop.'])
  recognition.say('hello')
  recognition.onend()
  assert.deepEqual([seen.listening,seen.message],[false,''])
})

test('spoken words follow the typed ones and reach the preview as typing does', () => {
  const { field, seen, listen } = visit('Wave 5:')
  const recognition = listen()
  recognition.say('the boss')
  recognition.say('the boss is great')
  assert.equal(field.value,'Wave 5: the boss is great')
  assert.deepEqual(seen.previews,['Wave 5: the boss','Wave 5: the boss is great'])
  recognition.onend()
  listen().say('and loud')
  assert.equal(field.value,'Wave 5: the boss is great and loud')
})

test('typed line breaks stay as the player left them', () => {
  const { VoiceNote } = visit()
  assert.equal(VoiceNote.add('One\n','two',400),'One\ntwo')
  assert.equal(VoiceNote.add('','two',400),'two')
})

test('final results that come again are written once', () => {
  const { field, listen } = visit()
  const recognition = listen()
  for (let i = 0; i < 3; i++) recognition.say('too many ships')
  recognition.say('too many ships','too many ships')
  assert.equal(field.value,'too many ships')
  recognition.say('Too many ships','too many ships, but fun','too many ships but fun at the end')
  assert.equal(field.value,'too many ships but fun at the end')
  recognition.say('I like it','the boss is slow','the boss is slow today')
  assert.equal(field.value,'I like it the boss is slow today')
  recognition.say('the art','is','island themed')
  assert.equal(field.value,'the art is island themed')
})

test('a blank last result keeps the words already there', () => {
  const { field, listen } = visit('Hi')
  const recognition = listen()
  recognition.say('there')
  recognition.say('')
  assert.equal(field.value,'Hi there')
})

test('a second tap stops, and the last words still arrive', () => {
  const { field, seen, toggle, listen } = visit()
  const recognition = listen()
  recognition.say('nearly')
  toggle()
  assert.deepEqual(recognition.calls,['start','stop'])
  assert.equal(seen.listening,false)
  recognition.say('nearly there')
  recognition.onend()
  assert.equal(field.value,'nearly there')
  assert.equal(seen.message,'')
})

test('tapping again before the last words arrive starts over cleanly', () => {
  const { field, seen, toggle, listen } = visit()
  const first = listen()
  first.say('one')
  toggle()
  const second = listen()
  assert.deepEqual(first.calls,['start','stop','abort'])
  first.say('one late')
  first.onend()
  assert.equal(seen.listening,true)
  second.say('two')
  assert.equal(field.value,'one two')
})

test('a second tap during the permission question never leaves the microphone on', () => {
  const { seen, toggle } = visit()
  toggle()
  toggle()
  const [recognition] = Recognizer.made
  assert.deepEqual(recognition.calls,['start','abort'])
  recognition.onstart()
  assert.deepEqual(recognition.calls,['start','abort','abort'])
  assert.equal(seen.listening,false)
})

test('closing the menu or leaving the page stops at once and ignores later words', () => {
  const ways = {
    close:({ dialog }) => dialog.dispatchEvent(new Event('close')),
    leave:({ view }) => view.dispatchEvent(new Event('pagehide')),
    hide:({ page }) => {
      page.hidden = true
      page.dispatchEvent(new Event('visibilitychange'))
    },
    replace:({ quit }) => quit()
  }
  for (const [name, away] of Object.entries(ways)) {
    const menu = visit()
    const recognition = menu.listen()
    recognition.say('kept')
    away(menu)
    assert.deepEqual(recognition.calls,['start','abort'],name)
    recognition.say('kept and more')
    assert.equal(menu.field.value,'kept',name)
    assert.deepEqual([menu.seen.listening,menu.seen.message],[false,''],name)
  }
})

test('typing takes over from speaking, so an edit is never overwritten', () => {
  const { field, seen, listen } = visit()
  const recognition = listen()
  recognition.say('to hard')
  field.value = 'too hard'
  field.dispatchEvent(new Event('input'))
  assert.deepEqual(recognition.calls,['start','abort'])
  recognition.say('to hard for me')
  assert.equal(field.value,'too hard')
  assert.equal(seen.listening,false)
})

test('a refusal keeps the text, says to type and turns speech off for the visit', () => {
  for (const error of ['not-allowed','service-not-allowed']) {
    const { VoiceNote, field, seen, toggle } = visit('Typed')
    assert.equal(VoiceNote.available(),true)
    toggle()
    const [recognition] = Recognizer.made
    recognition.onerror({ error })
    recognition.onend()
    assert.equal(field.value,'Typed')
    assert.deepEqual([seen.listening,seen.message],[false,'The microphone is not allowed. You can type instead.'])
    assert.equal(VoiceNote.available(),false)
    assert.equal(VoiceNote.around(field),field)
  }
})

test('a failed service or network keeps the text and can be tried again', () => {
  for (const error of ['network','audio-capture','language-not-supported']) {
    const { VoiceNote, field, seen, listen } = visit()
    const recognition = listen()
    recognition.say('so far')
    recognition.onerror({ error })
    recognition.onend()
    assert.equal(field.value,'so far')
    assert.deepEqual([seen.listening,seen.message],[false,'Listening stopped working. You can type instead.'])
    assert.equal(VoiceNote.available(),true)
  }
})

test('a failure after the second tap is still reported', () => {
  const { seen, toggle, listen } = visit()
  const recognition = listen()
  toggle()
  recognition.onerror({ error:'network' })
  assert.equal(seen.message,'Listening stopped working. You can type instead.')
})

test('a browser that throws on start is a plain failure', () => {
  const { seen, toggle } = visit('',class extends Recognizer { start() { throw new Error('busy') } })
  toggle()
  assert.deepEqual([seen.listening,seen.message],[false,'Listening stopped working. You can type instead.'])
})

test('silence offers another try', () => {
  const quiet = visit()
  quiet.listen().onerror({ error:'no-speech' })
  assert.equal(quiet.seen.message,'No words heard. Tap to try again, or type.')
  const ended = visit()
  ended.listen().onend()
  assert.equal(ended.seen.message,'No words heard. Tap to try again, or type.')
})

test('a browser without speech recognition gets the plain note box', () => {
  const { VoiceNote, field } = visit('',null)
  assert.equal(VoiceNote.available(),false)
  assert.equal(VoiceNote.around(field),field)
})

test('the note stops at its limit without splitting an emoji', () => {
  const { VoiceNote, field, seen, toggle, listen } = visit('x'.repeat(390))
  const recognition = listen()
  recognition.say('twelve letters and more')
  assert.equal(field.value,'x'.repeat(390) + ' twelve le')
  assert.deepEqual(recognition.calls,['start','abort'])
  assert.deepEqual([seen.listening,seen.message],[false,'Your note is full.'])
  toggle()
  assert.equal(Recognizer.made.length,1)
  assert.equal(VoiceNote.add('abc','👾',5),'abc ')
})
