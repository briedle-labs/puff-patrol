const Blitz = (() => {
  // A six-digit code is enough for two players to face the same ships.
  const sectors = ['vega','bloom','ember']
  const kits = {
    frost: { name:'Glacier', tech:['winter','shatter'], icon:'winter',
      brief:'Cannon and Cryo slow groups. Chilled ships take extra damage.' },
    fork: { name:'Voltage', tech:['split','scope','pierce'], icon:'split',
      brief:'Pulse and Tesla hit more targets. Extra range and armor damage.' },
    orbit: { name:'Meteor', tech:['battery','nova','drive'], icon:'nova',
      brief:'Bigger, faster strikes. Each one speeds up all towers.' }
  }
  const defenses = {
    vega:  { budget:540, hull:1.10, bossHull:.33 },
    bloom: { budget:480, hull:1.25, bossHull:.47 },
    ember: { budget:600, hull:1,    bossHull:.28 }
  }
  const windowSeconds = 1.5
  const perShield = 25
  const perExtraKill = 20

  function daily(date = new Date()) {
    return 100000 + Math.floor(date.getTime() / 86400000) % 900000
  }

  function hash(id, target = 0) {
    return '#blitz=' + id + (target ? '.' + target : '')
  }

  function read(fragment) {
    const code = /^#blitz=([1-9]\d{5})(?:\.(\d{1,5}))?$/.exec(fragment)
    return code ? { id:Number(code[1]), target:Number(code[2] || 0) } : null
  }

  function mission(id) {
    let seed = id
    function roll(n) {
      seed = seed * 16807 % 2147483647
      return seed % n
    }
    const sector = sectors[id % sectors.length]
    const opening = [
      { type:'red', count:14+roll(5), gap:.35 },
      { type:'blue', count:7+roll(3), gap:.58 },
      { type:'yellow', count:12+roll(5), gap:.25 }
    ]
    const middle = [
      { type:'green', count:3+roll(2), gap:.94 },
      { type:'carrier', count:4+roll(4), gap:.85 },
      { type:'blue', count:12+roll(4), gap:.37 }
    ]
    if (roll(2)) middle.reverse()
    const finale = [
      { type:'green', count:6+roll(3), gap:.62 },
      { type:'boss', count:1, gap:.75 },
      { type:'yellow', count:18+roll(6), gap:.24 },
      { type:'red', count:12+roll(6), gap:.21 }
    ]
    return {
      id, sector, fleet:[...opening,...middle,...finale],
      ...defenses[sector],
      score:0, strikePoints:0, chain:0, bestChain:0, multiplier:1, timeLeft:0
    }
  }

  function breakChain(b) {
    b.timeLeft = b.chain = 0
    b.multiplier = 1
  }

  function elapse(b, dt) {
    if (b.timeLeft > 0) {
      b.timeLeft -= dt
      if (b.timeLeft <= 0) breakChain(b)
    }
  }

  function kill(b) {
    b.timeLeft = windowSeconds
    b.chain++
    b.multiplier = Math.min(b.chain,5)
    b.bestChain = Math.max(b.bestChain,b.chain)
    b.score += 10 * b.multiplier
  }

  function strike(b, kills) {
    const bonus = Math.max(0,kills-1) * perExtraKill
    b.strikePoints += bonus
    b.score += bonus
    return bonus
  }

  return { daily, hash, read, mission, kits, elapse, kill, strike, breakChain, windowSeconds, perShield, perExtraKill }
})()

if (typeof module !== 'undefined') module.exports = Blitz
