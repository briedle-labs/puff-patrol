const Invite = (() => {
  const home = 'https://briedle-labs.github.io/saucer-siege/'

  function lab(radius) {
    return home + 'build.html' + (radius ? '#splash=' + radius : '')
  }

  async function copy(field, notice, success) {
    try {
      await navigator.clipboard.writeText(field.value)
      notice.textContent = success
      return true
    } catch {
      const details = field.closest('details')
      if (details) details.open = true
      field.hidden = false
      field.focus()
      field.select()
      notice.textContent = 'Select and copy the text here.'
      return false
    }
  }

  async function send(text, url, fallback) {
    try {
      await navigator.share({ title:'Saucer Siege', text, url })
    } catch (error) {
      if (error.name !== 'AbortError') fallback()
    }
  }

  return { home, lab, copy, send }
})()

function shareGame() {
  const settings = Remix.read(location.hash)
  const play = Invite.home + (settings ? Remix.hash(settings) : '')
  const together = Invite.lab(settings?.radius)
  const choices = [
    [settings ? 'Play this remix' : 'Play the game', play,
      'Try Saucer Siege! Can you defend all three maps from the aliens?'],
    ['Build together', together,
      'Want to build Saucer Siege with me? Try the Cannon and send me your GitHub username so I can invite you.']
  ]
  const copy = () => Invite.copy(field,notice,'Invitation copied. Paste it into a message.')
  const buttons = [['Copy invitation',copy]]
  if (navigator.share) buttons.push(['Share…',() => Invite.send(current[2],current[1],copy)])
  buttons.push(['Draft email','mailto:'],['Open the team guide',together])
  popup('Invite a friend',
    '<div id="inviteChoices"></div><textarea id="inviteText" aria-label="Invitation" readonly></textarea>' +
    '<p id="shareNote" role="status"></p>',buttons)
  modal.classList.add('inviting')
  const field = byId('inviteText')
  const notice = byId('shareNote')
  const email = byId('actions').querySelector('a')
  email.removeAttribute('target')
  let current
  field.onclick = () => field.select()
  for (const option of choices) {
    const tab = document.createElement('button')
    tab.textContent = option[0]
    tab.onclick = () => {
      current = option
      for (const button of byId('inviteChoices').children) button.setAttribute('aria-pressed',button === tab)
      field.value = current[2] + '\n' + current[1]
      field.scrollTop = 0
      email.href = 'mailto:?subject=Saucer%20Siege&body=' + encodeURIComponent(field.value)
      notice.textContent = current === choices[1]
        ? 'Includes the team guide. Only invited GitHub accounts can push changes.'
        : 'Shares the published game. Your progress and local code stay here.'
    }
    byId('inviteChoices').append(tab)
  }
  byId('inviteChoices').children[settings ? 0 : 1].click()
}
