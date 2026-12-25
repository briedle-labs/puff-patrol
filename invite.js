const Invite = (() => {
  const home = 'https://briedle-labs.github.io/saucer-siege/'
  const classic = home + '?campaign=classic'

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

  async function send(message, fallback) {
    try {
      const payload = message.url.startsWith(lab())
        ? {text:message.text + '\n' + message.url}
        : {text:message.text, url:message.url}
      await navigator.share({ title:'Saucer Siege', ...payload })
    } catch (error) {
      if (error.name !== 'AbortError') fallback()
    }
  }

  function messages(play, lab) {
    return [
      { label:play === classic ? 'Play the game' : 'Play this remix', url:play,
        text:'Try Saucer Siege! Pick a tower, tap a + and hit Start wave.' },
      { label:'Build together', url:lab,
        text:'Play Saucer Siege 👾\n' + play +
          '\nSend me your GitHub username to build it with me.\nConfigure the Cannon 👇' }
    ]
  }

  return { home, classic, lab, copy, send, messages }
})()

function shareGame() {
  const settings = Remix.read(location.hash)
  const play = settings ? Invite.home + Remix.hash(settings) : Invite.classic
  const together = Invite.lab(settings?.radius)
  const choices = Invite.messages(play,together)
  const copy = () => Invite.copy(field,notice,'Invitation copied. Paste it into a message.')
  const buttons = [['Copy invitation',copy]]
  if (navigator.share) buttons.push(['Share…',() => Invite.send(current,copy)])
  buttons.push(['Draft email','mailto:'],['Cannon lab & guide',together])
  popup('Invite a friend',
    '<div id="inviteChoices"></div><textarea id="inviteText" aria-label="Invitation" readonly></textarea>' +
    '<p id="shareNote" role="status"></p>',buttons)
  modal.classList.add('inviting')
  const field = byId('inviteText')
  const notice = byId('shareNote')
  const email = byId('actions').querySelector('a')
  email.removeAttribute('target')
  let current
  // How many lines the links wrap onto depends on the reader's fonts, so the box takes its height from the text.
  const fit = () => {
    field.style.height = 'auto'
    field.style.height = field.scrollHeight + field.offsetHeight - field.clientHeight + 'px'
  }
  window.addEventListener('resize',fit)
  modal.addEventListener('close',() => window.removeEventListener('resize',fit),{once:true})
  field.onclick = () => field.select()
  for (const option of choices) {
    const tab = document.createElement('button')
    tab.textContent = option.label
    tab.onclick = () => {
      current = option
      for (const button of byId('inviteChoices').children) button.setAttribute('aria-pressed',button === tab)
      field.value = current.text + '\n' + current.url
      fit()
      email.href = 'mailto:?subject=Saucer%20Siege&body=' + encodeURIComponent(field.value)
      notice.textContent = current === choices[1]
        ? 'Includes both links. Only invited teammates can push changes.'
        : 'Shares the published game. Your progress and local code stay here.'
    }
    byId('inviteChoices').append(tab)
  }
  byId('inviteChoices').firstElementChild.click()
}
