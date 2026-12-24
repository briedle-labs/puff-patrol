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

test('spoken words follow typed text and line breaks and reach the preview', () => {
  const { VoiceNote, field, seen, listen } = visit('Wave 5:')
  const recognition = listen()
  recognition.say('the boss')
  recognition.say('the boss is great')
  assert.equal(field.value,'Wave 5: the boss is great')
  assert.deepEqual(seen.previews,['Wave 5: the boss','Wave 5: the boss is great'])
  recognition.onend()
  listen().say('and loud')
  assert.equal(field.value,'Wave 5: the boss is great and loud')
  assert.equal(VoiceNote.add('One\n','two',400),'One\ntwo')
})

test('repeated or blank final results are written once', () => {
  const { field, listen } = visit()
  const recognition = listen()
  recognition.say('too many ships','too many ships')
  assert.equal(field.value,'too many ships')
  recognition.say('Too many ships','too many ships, but fun','too many ships but fun at the end')
  assert.equal(field.value,'too many ships but fun at the end')
  recognition.say('I like it','the boss is slow','the boss is slow today')
  assert.equal(field.value,'I like it the boss is slow today')
  recognition.say('')
  assert.equal(field.value,'I like it the boss is slow today')
})

test('a second tap stops while keeping late words, and restarting aborts the old run', () => {
  const { field, seen, toggle, listen } = visit()
  const first = listen()
  first.say('nearly')
  toggle()
  assert.deepEqual(first.calls,['start','stop'])
  assert.equal(seen.listening,false)
  first.say('nearly there')
  first.onend()
  assert.equal(field.value,'nearly there')

  const second = listen()
  second.say('one')
  toggle()
  const third = listen()
  assert.deepEqual(second.calls,['start','stop','abort'])
  second.say('one late')
  second.onend()
  assert.equal(seen.listening,true)
  third.say('two')
  assert.equal(field.value,'nearly there one two')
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
    hide:({ page }) => { page.hidden = true; page.dispatchEvent(new Event('visibilitychange')) },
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

test('a refusal disables speech for the visit while a network, stopping or start error stays retryable', () => {
  const unsupported = visit('',null)
  assert.equal(unsupported.VoiceNote.available(),false)
  assert.equal(unsupported.VoiceNote.around(unsupported.field),unsupported.field)

  const refused = visit('Typed')
  assert.equal(refused.VoiceNote.available(),true)
  refused.toggle()
  Recognizer.made[0].onerror({ error:'not-allowed' })
  Recognizer.made[0].onend()
  assert.deepEqual([refused.field.value,refused.seen.listening,refused.VoiceNote.available()],['Typed',false,false])
  assert.match(refused.seen.message,/not allowed/)
  assert.equal(refused.VoiceNote.around(refused.field),refused.field)

  const net = visit()
  const r = net.listen()
  r.say('so far')
  r.onerror({ error:'network' })
  r.onend()
  assert.deepEqual([net.field.value,net.seen.listening,net.VoiceNote.available()],['so far',false,true])
  assert.match(net.seen.message,/stopped working/)

  const stopping = visit()
  const sr = stopping.listen()
  sr.say('kept')
  stopping.toggle()
  sr.onerror({ error:'network' })
  assert.equal(stopping.field.value,'kept')
  assert.match(stopping.seen.message,/stopped working/)

  const throws = visit('',class extends Recognizer { start() { throw new Error('busy') } })
  throws.toggle()
  assert.equal(throws.seen.listening,false)
  assert.match(throws.seen.message,/stopped working/)
})

test('silence offers another try', () => {
  const quiet = visit()
  quiet.listen().onerror({ error:'no-speech' })
  assert.match(quiet.seen.message,/No words heard/)
  const ended = visit()
  ended.listen().onend()
  assert.match(ended.seen.message,/No words heard/)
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
