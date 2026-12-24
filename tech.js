const techColors = {
  split:'#c38aff', winter:'#64f6ff', battery:'#d7fc5f',
  shatter:'#65cfff', repair:'#5effba', nova:'#ff9c4f',
  drive:'#ffbf62', scope:'#9fff6d', pierce:'#ff87bf',
  plasma:'#ff7a45', anchor:'#4dffc3', ward:'#8fa2ff', alloy:'#ffd76b'
}

function drawTechIcon(id) {
  const tint = techColors[id]
  return surface(92,92,c => {
    c.translate(46,46)
    glow(c,0,0,46,tint+'6e')
    const rim = 'M-9 -39H9L35 -23L39 -16V16L35 23L9 39H-9L-35 23L-39 16V-16L-35 -23Z'
    shape(c,rim,steel(c),ink,4)
    c.scale(.88,.88)
    shape(c,rim,gradient(c,-34,33,'#334264',ink,'#16203f'),ink,4)
    shape(c,rim,null,tint,2)
    glow(c,0,0,38,tint+'4d')
    const bright = gradient(c,-22,25,'#fff',tint,tint)
    if (id === 'winter') {
      for (let n=0; n<6; n++) {
        shape(c,'M0 0V-27M-8 -20L0 -13L8 -20',null,bright,4)
        c.rotate(Math.PI/3)
      }
      oval(c,0,0,6,6,'white',tint,2)
    } else if (id === 'battery') {
      c.rotate(.3)
      for (const x of [-12,12]) {
        c.save()
        c.translate(x,0)
        shape(c,'M-5 -23V-27H5V-23M-9 -21H9V21H-9Z',steel(c),ink,2)
        shape(c,'M-7 -14H7V14H-7Z',tint,ink,2)
        shape(c,'M1 -11L-5 2H-1V11L6 -2H1Z',ink)
        c.restore()
      }
    } else if (id === 'repair') {
      mirrored(c, () => {
        shape(c,'M12 -12L26 -19L32 -6L28 12L18 16Z',steel(c),ink,2.8)
        shape(c,'M24 -12L27 -6L24 6',null,tint,3)
      })
      oval(c,0,0,21,21,'#152942',tint,3)
      shape(c,'M-6 -15H6V-6H15V6H6V15H-6V6H-15V-6H-6Z',bright)
    } else if (id === 'nova') {
      glow(c,0,0,34,tint)
      oval(c,0,0,16,16,bright,'#ffffe3',2)
      c.rotate(-.45)
      oval(c,0,0,32,8,null,'#fff3ac',3)
      shape(c,'M0 -30L5 -7L13 0L4 7L0 30L-4 7L-13 0L-4 -7Z','#fff')
    } else if (id === 'scope') {
      oval(c,0,0,20,20,null,tint,4)
      for (let n=0;n<4;n++) {
        shape(c,'M0 -11V-29',null,'white',4)
        c.rotate(Math.PI/2)
      }
      oval(c,0,0,6,6,bright)
    } else if (id === 'split') {
      mirrored(c, () => shape(c,'M2 28L5 -1H13L9 -19H2L23 -29L29 -7L20 -13L24 7H14Z',bright,ink,2))
    } else if (id === 'shatter') {
      shape(c,'M-2 -30L18 -8L4 -11L-5 3L-21 -6ZM19 0L1 30L-10 11L2 10L7 -3Z',bright)
      shape(c,'M-27 2L-16 6L-21 17ZM19 -20L25 -23L28 -11ZM19 16L27 9L25 20Z','#efffff')
    } else if (id === 'drive') {
      for (const y of [-15,3]) {
        c.translate(0,y)
        shape(c,'M-22 16L0 -3L22 16V1L0 -16L-22 1Z',bright,ink,2)
        c.translate(0,-y)
      }
      shape(c,'M-7 13L0 7L7 13L0 30Z','#fff')
    } else if (id === 'plasma') {
      shape(c,'M1 -31C5 -17 21 -13 21 7C21 21 12 29 0 29S-21 21 -21 7C-21 -4 -12 -7 -11 -18C-5 -15 -3 -11 -3 -6C2 -12 3 -21 1 -31Z',bright,ink,2)
      shape(c,'M1 -2C3 5 11 7 11 15C11 22 6 26 0 26S-11 22 -11 15C-11 9 -5 7 1 -2Z','#fff3c4')
    } else if (id === 'anchor') {
      oval(c,0,-22,6,6,null,'white',4)
      shape(c,'M0 -15V26M-11 -8H11',null,bright,5)
      shape(c,'M-24 4Q-21 25 0 27Q21 25 24 4M-30 10L-24 3L-17 9M30 10L24 3L17 9',null,bright,5)
    } else if (id === 'ward') {
      shape(c,'M0 -30L25 -20V-1Q22 20 0 30Q-22 20 -25 -1V-20Z',bright,ink,2)
      shape(c,'M4 -17L-11 4H-2L-5 19L11 -4H2Z',ink)
    } else if (id === 'alloy') {
      for (const [x, y] of [[-14,10],[14,10],[0,-13]]) {
        c.save()
        c.translate(x,y)
        shape(c,'M-8 -9H8L14 9H-14Z',bright,ink,2)
        shape(c,'M-6 -6H6',null,'#fff',2)
        c.restore()
      }
    } else {
      shape(c,'M-22 -16L0 -23L22 -16V2Q20 18 2 28L7 12L0 7L7 -3H0L-12 11L-3 14L-7 24Q-22 12 -22 2Z',bright)
      shape(c,'M-28 6L2 -9L-2 -16L31 -17L11 7L8 -1Z','white',ink,2)
    }
  })
}

const techIcons = new Map()

function techIcon(id) {
  if (!techIcons.has(id)) techIcons.set(id,drawTechIcon(id))
  const master = techIcons.get(id)
  const badge = master.cloneNode()
  badge.getContext('2d').drawImage(master,0,0)
  badge.setAttribute('aria-hidden','true')
  return badge
}

// The cards read the same values as the simulation, including in an edited copy.
function techDescription(id) {
  const t = RULES.tech[id]
  const descriptions = {
    split: () => 'Pulse hits ' + t.pulseTargets + ' ships. Tesla jumps to ' + t.extraJumps + ' more.',
    winter: () => 'Cannon slows groups by ' + t.chill*100 + '%. Cryo chills nearby ships too.',
    battery: () => 'Charge strikes in ' + Game.batteryCharge() + ' kills instead of ' + RULES.strike.charge + '.',
    shatter: () => 'Chilled ships take ' + t.extraDamage*100 + '% more damage from every attack.',
    repair: () => 'Recover ' + t.shields + ' shields now and after each wave, up to ' + RULES.lives + '.',
    nova: () => 'Orbital strikes gain ' + t.extraDamage + ' damage and ' + t.extraRadius + ' blast radius.',
    drive: () => 'Every strike makes towers fire ' + t.speed + '× faster for ' + t.duration + ' seconds.',
    scope: () => 'Add ' + t.extraRange + ' range to all current and future towers.',
    pierce: () => 'Deal ' + t.extraDamage*100 + '% more damage to heavy ships and bosses. Ignore armor.'
  }
  return descriptions[id]()
}

function chooseTech() {
  const draft = Game.offer(state)
  if (!draft) return
  popup('Choose alien tech',
    '<p>Wave ' + draft.wave + ' salvage · Pick one free upgrade for the rest of this run.</p>',
    [['Decide later', resume]])
  modal.classList.add('draft')
  const cards = document.createElement('div')
  cards.id = 'research'
  for (const id of draft.choices) {
    const tech = RULES.tech[id]
    const card = document.createElement('button')
    card.className = 'techCard'
    card.dataset.tech = id
    card.innerHTML = '<span><b></b><span></span></span><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>'
    card.querySelector('b').textContent = tech.name
    card.querySelector('span span').textContent = techDescription(id)
    card.style.setProperty('--tint',techColors[id])
    card.prepend(techIcon(id))
    card.onclick = () => {
      if (!Game.discover(state, id)) return
      saved = progress.save(state)
      resume()
      refresh()
      chime([523,784,988,1319])
      toast(tech.name + ' online!')
    }
    cards.append(card)
  }
  byId('content').append(cards)
  cards.firstChild.focus({preventScroll:true})
}

function showLoadout() {
  for (const id of state.tech) {
    const item = document.createElement('p')
    const name = document.createElement('b')
    name.textContent = RULES.tech[id].name
    const text = document.createElement('span')
    text.append(name, ' · ' + techDescription(id))
    item.className = 'loadout'
    item.append(techIcon(id), text)
    byId('content').append(item)
  }
}
