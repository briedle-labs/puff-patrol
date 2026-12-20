const Remix = (() => {
  const rules = typeof module === 'undefined' ? RULES : require('./rules.js')
  const defaults = { sector:rules.firstSector, gold:rules.gold, lives:rules.lives, charge:rules.strike.charge }

  const baseSplash = rules.towers.cannon.splash

  function valid({ sector, gold, lives, charge, radius }) {
    const between = (v,min,max) => Number.isInteger(v) && v >= min && v <= max
    return typeof sector === 'string' && Object.hasOwn(rules.sectors,sector) &&
      between(gold,60,1000) && between(lives,1,20) && between(charge,3,24) &&
      (radius === undefined || between(radius,40,250))
  }

  function hash(values) {
    if (!valid(values)) throw new Error('Choose valid settings')
    const fields = [values.sector, values.gold, values.lives, values.charge]
    if (values.radius !== undefined) fields.push(values.radius)
    return '#remix=' + fields.join('.')
  }

  function read(fragment) {
    const match = /^#remix=([a-z][a-z0-9_]{0,31})\.(\d{1,4})\.(\d{1,2})\.(\d{1,2})(?:\.(\d{2,3}))?$/.exec(fragment)
    if (!match) return null
    const result = { sector:match[1], gold:Number(match[2]), lives:Number(match[3]), charge:Number(match[4]) }
    if (match[5]) result.radius = Number(match[5])
    return valid(result) ? result : null
  }

  function apply(values) {
    rules.firstSector = values.sector
    rules.gold = values.gold
    rules.lives = values.lives
    rules.strike.charge = values.charge
    rules.towers.cannon.splash = values.radius ?? baseSplash
  }

  // Change only the selected settings. Preserve comments and other edits.
  function source(text, values) {
    if (!valid(values)) throw new Error('Choose valid settings')
    const replacements = [
      [/^(\s*gold:\s*)\d+/m,values.gold],
      [/^(\s*lives:\s*)\d+/m,values.lives],
      [/^(\s*firstSector:\s*)'[^']*'/m,"'" + values.sector + "'"],
      [/^(\s*strike:\s*\{\s*charge:\s*)\d+/m,values.charge]
    ]
    if (values.radius !== undefined) {
      replacements.push([/^(\s*cannon:\s*\{[^}\n]*\bsplash:\s*)\d+/m,values.radius])
    }
    for (const [pattern,value] of replacements) {
      if (!pattern.test(text)) throw new Error('Could not find the starting rules in this copy')
      text = text.replace(pattern, (_,key) => key + value)
    }
    return text
  }

  return { defaults, hash, read, apply, source }
})()

if (typeof module !== 'undefined') module.exports = Remix
