const Art = (() => {
  const ink = '#181a34'
  const palette = {
    X: ink, W:'#fff9dc', w:'#ffffff', S:'#becde0', s:'#7783a7', i:'#444c71',
    b:'#5d342a', o:'#a55231', m:'#df8236', y:'#ffbf37', Y:'#ffed77',
    r:'#963052', R:'#ed4455', p:'#ff8766', L:'#bdfeff', C:'#55e5ff',
    c:'#0cabe8', B:'#3572d7', v:'#5e399c', V:'#a55bf4', P:'#e5acff'
  }
  const patterns = {
    heart: [
      '..XXX...XXX..',
      '.XppRXXXRRRX.',
      'XpwppRRRRRRrX',
      'XpwpRRRRRRRrX',
      'XpRRRRRRRRRrX',
      'XRRRRRRRRRrrX',
      '.XRRRRRRRrrX.',
      '..XRRRRRrrX..',
      '...XRRRrrX...',
      '....XRrrX....',
      '.....XrX.....',
      '......X......'
    ],
    coin: [
      '....XXXX....',
      '..XXYYYYXX..',
      '.XYWWyyyymX.',
      '.XYyymmyymX.',
      'XYWymYYmyymX',
      'XYYymYYmyymX',
      'XYyymYYmyymX',
      'XyyymYYmyomX',
      '.XyyymmyomX.',
      '.XmyyyyoomX.',
      '..XXmmmmXX..',
      '....XXXX....'
    ],
    flag: [
      '.XX..........',
      'XYYXXXXX.....',
      '.XSXppRRXXXX.',
      '.XSXRRRRRRRrX',
      '.XsXRRRRRRrrX',
      '.XsXrrrRRRrrX',
      '.XsXXXXXrrrX.',
      '.XsX....XXX..',
      '.XsX.........',
      '.XsX.........',
      '.XsX.........',
      '.XXX.........'
    ],
    dart: [
      '.................XX...',
      '................XWWX..',
      '...............XWSSX..',
      '..............XWSssX..',
      '.............XWssXX...',
      '.......XXX..XWsXX.....',
      '......XYmyXXymX...XX..',
      '......XYoyXymX...XYX..',
      '.....XoYmoymX...XYmX..',
      '....XyoXymomXXXXymX...',
      '...XYyoXommmmyyymX....',
      '...XymoXyyoXmmmXX.....',
      '....XoXyyyoXXXX.......',
      '.....XWWSSssX.........',
      '....XiiissiiiX........',
      '...XXooomooobXX.......',
      '...XyomyymommoX.......',
      '..XyoomymmoommoX......',
      '..XSSSWSSSSSsssX......',
      '.XWWSSSSSSSSSssiX.....',
      '.XssssssssssiiiiX.....',
      '..XXXXXXXXXXXXXX......'
    ],
    cannon: [
      '..............XXXX....',
      '.............XSSssX...',
      '............XWSiXisX..',
      '...........XWSiXXiisX.',
      '..........XSSSiXXiisX.',
      '........XXSsisiiiiiX..',
      '......XXWSsiissiiiX...',
      '....XXSWssiiiisXXX....',
      '...XWSssiiiiiiiX......',
      '..XWSssiiiiiiiX.......',
      '..XSsiXXXXiiiX........',
      '..XsiXyyymXXX.........',
      '...XXYyyymmX..........',
      '...XWYmXXmoX..........',
      '....XyyymmoX..........',
      '...XXmmooobXX.........',
      '..XSSXXXXXXssX........',
      '..XsRRpRRRRrsX........',
      '.XWSrrrrrrrrisX.......',
      '.XWSSSSSSSSsssX.......',
      'XSSssssssssiiiiX......',
      '.XXXXXXXXXXXXXX.......'
    ],
    frost: [
      '..........XX..........',
      '.........XwLX.........',
      '........XwwLCX........',
      '.......XwwLLCCX.......',
      '......XwwLLCCCcX......',
      '.....XwwLLLCCcccX.....',
      '.....XLLCCCCCcccX.....',
      '.....XCCCcccccBBX.....',
      '......XCCccccBBX......',
      '.......XcccBBBX.......',
      '....XX..XcBBBX..XX....',
      '...XLCX..XBBX..XLCX...',
      '...XwCcXXXXXXXCccBX...',
      '...XCCcBSSSSSBccBBX...',
      '....XBBBBCccBBBBBX....',
      '.....XSLCCccBBsiX.....',
      '.....XSSLCccBssiX.....',
      '....XLSsCCccBsisiX....',
      '....XWWSSSSSSSssiX....',
      '...XLLCCCCCCCCccBBX...',
      '...XCCcccccccccBBBX...',
      '....XXXXXXXXXXXXXX....'
    ],
    storm: [
      '..........XX..........',
      '.........XYX..........',
      '........XYYX..........',
      '.......XWYX...........',
      '......XWYYXXXX........',
      '.....XWYYYYyyX........',
      '.....XXXXYyyX.........',
      '........XyyX..........',
      '....XX.XyyX...XX......',
      '...XPVXXyX...XPVX.....',
      '...XPVVXXXXXXVVvX.....',
      '....XVPVVVVVVVvX......',
      '.....XvvPPPVvvX.......',
      '.....XSSsssiiiX.......',
      '.....XvPVVVvvvX.......',
      '.....XvPVVVvvvX.......',
      '....XWSSSSSSssiX......',
      '....XvVPVVPVVvvX......',
      '...XvVPVVVPVVvvvX.....',
      '...XWSSSSSSSSssiX.....',
      '..XssssssssssiiiiX....',
      '...XXXXXXXXXXXXXX.....'
    ],
    balloon: [
      '....XXXXX....',
      '..XXpppRRXX..',
      '.XpppRRRRRrX.',
      '.XpwRRRRRRrX.',
      'XpwRRRRRRRRrX',
      'XpwRRRRRRRRrX',
      'XpRRRRRRRRRrX',
      'XRRRXXRRRXXrX',
      'XRRRXXRRRXXrX',
      '.XRRRRRRRrrX.',
      '.XRRRRRRrrrX.',
      '..XRRRRrrrX..',
      '...XrrrrrX...',
      '....XXXXX....',
      '.....XrX.....',
      '....XXXXX....'
    ]
  }
  const shades = {
    red: {}, blue:{p:'#86eeff',R:'#299bf7',r:'#2d56b9'},
    green:{p:'#b8fc60',R:'#52cf46',r:'#218853'},
    yellow:{p:'#fff7a1',R:'#ffcd27',r:'#e48626'},
    boss:{p:'#eb9bff',R:'#b754e9',r:'#7b35a0'}
  }
  function make(rows, colors) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(...rows.map(row => row.length))
    canvas.height = rows.length
    const ctx = canvas.getContext('2d')
    rows.forEach((row, y) => [...row].forEach((key, x) => {
      if (key === '.') return
      ctx.fillStyle = colors[key] || palette[key]
      ctx.fillRect(x, y, 1, 1)
    }))
    return canvas
  }
  const images = {}
  for (const [key, rows] of Object.entries(patterns)) images[key] = make(rows, {})
  for (const [key, colors] of Object.entries(shades)) images[key] = make(patterns.balloon, colors)
  return images
})()
