const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const starterPrompt = require('./starter.js')

function clipboard(writeText, share) {
  const source = fs.readFileSync(__dirname + '/invite.js','utf8')
  return vm.runInNewContext(source + '\nInvite', { navigator: { clipboard: {writeText}, share } })
}

test('the first invite opens the game and both versions lead with play', () => {
  const invite = clipboard()
  for (const remix of [null, {radius:210}]) {
    const play = invite.home + (remix ? '#remix=vega.500.20.12.210' : '?campaign=classic')
    const lab = invite.lab(remix?.radius)
    const [game, team] = invite.messages(play, lab)
    assert.equal(game.url,play)
    assert.equal(game.label,remix ? 'Play this remix' : 'Play the game')
    assert.doesNotMatch(game.text,/build\.html/)
    assert.equal(team.text.split('\n')[1],play)
    assert.match(team.text,/configure.*Cannon/i)
    assert.match(team.text,/GitHub username/)
    assert.equal(team.url,lab)
  }
})

test('the phone share sheet gets the playable link first for either invitation', async () => {
  const sent = []
  const invite = clipboard(null, async message => { sent.push(message) })
  const [game, team] = invite.messages(invite.classic,invite.lab())
  await invite.send(game,assert.fail)
  await invite.send(team,assert.fail)
  assert.equal(sent[0].url,invite.classic)
  assert.equal(sent[1].text.split('\n')[1],invite.classic)
  assert.ok(sent[1].text.endsWith(invite.lab()))
  assert.equal(sent[1].url,undefined)
})

test('one copy contains the selected idea, a local playtest and instructions for an explicit publish reply', async () => {
  let copied
  const invite = clipboard(async text => { copied = text })
  const field = {value:starterPrompt('Give all Meteor ships a red trail.')}
  const notice = {}
  assert.ok(await invite.copy(field,notice,'Copied'))
  assert.equal(notice.textContent,'Copied')
  assert.equal(copied,field.value)
  assert.match(copied,/Give all Meteor ships a red trail/)
  assert.match(copied,/github\.com\/briedle-labs\/saucer-siege\.git/)
  assert.match(copied,/ZIP[\s\S]*localhost[\s\S]*Download game/)
  assert.match(copied,/Only if I reply “publish”[\s\S]*fresh clone[\s\S]*noreply/)
  assert.match(copied,/Do not commit or push[\s\S]*Only if I reply “publish”[\s\S]*push to main/)
})

test('when clipboard access is unavailable the prompt opens and stays selected for manual copying', async () => {
  const invite = clipboard(async () => { throw new Error('Clipboard permission denied') })
  const panel = {open:false}
  let selection
  const field = {
    value:starterPrompt('Try a 240 px Cannon.'),
    closest: () => panel,
    focus() { assert.equal(panel.open,true) },
    select() { selection = this.value }
  }
  const notice = {}
  assert.equal(await invite.copy(field,notice,'Copied'),false)
  assert.equal(selection,field.value)
  assert.equal(field.hidden,false)
  assert.match(notice.textContent,/select and copy/i)
})
