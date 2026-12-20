// The second and third fleets have distinct silhouettes even at phone size.
function raider(type, light, paint) {
  return surface(100,100,c => {
    c.translate(50,51)
    const armor = steel(c)
    const shell = gradient(c,-35,30,'#fff8cf',light,paint,'#242449')
    const wing = (path, color=shell) => shape(c,path,color,ink,3)
    glow(c,0,7,48,light+'88')
    mirrored(c,() => {
      oval(c,18,25,11,14,ink)
      oval(c,18,27,7,10,light)
      oval(c,18,27,4,6,'#fff')
      if (type === 'blink') {
        wing('M13 -3L43 -35L40 1L25 35L12 11Z')
        shape(c,'M20 -2L37 -23L30 4L19 15Z','#fff1fd')
        wing('M29 12L49 -9L42 17L26 29Z',armor)
      } else if (type === 'reaver') {
        wing('M18 -1L32 -36Q54 -2 35 31L17 40L29 14Z')
        shape(c,'M33 -21Q47 6 29 23L35 6Z','#ffec8d')
      } else if (type === 'mender') {
        wing('M16 -10L28 -31L45 -21L38 1L18 13Z')
        wing('M15 3L37 0L45 16L26 28L13 17Z',armor)
        shape(c,'M26 8L36 6L39 13L29 20Z',light)
      } else {
        wing('M11 -17L30 -27L46 -10V15L29 27L7 21Z')
        shape(c,'M32 -15L39 -6V13L30 18L24 -11Z','#574059',ink)
        shape(c,'M29 -6L36 -3M30 1L37 4M31 8L37 11',null,'#ffe46d',2.7)
      }
    })
    wing('M-27 -17Q-24 -37 0 -37Q24 -37 27 -17V10L15 25H-15L-27 10Z',armor)
    oval(c,0,-9,23,23,gradient(c,-31,14,'#52679d','#151830','#071029'),ink,3)
    if (type === 'bulwark') {
      wing('M-29 -12L-21 -33L0 -42L21 -33L29 -12L0 -18Z')
      shape(c,'M-16 -8L0 -4L16 -8L10 0H-10Z','#9afaff')
      wing('M-29 4H29L20 23L0 36L-20 23Z')
      shape(c,'M-15 10L0 17L15 10L11 19L0 26L-11 19Z','#fff2a4')
    } else {
      shape(c,'M-17 -10Q-17 -25 0 -25Q17 -25 17 -10Q17 1 0 9Q-17 1 -17 -10Z',
        gradient(c,-24,9,'#fff',light,paint))
      mirrored(c,() => {
        shape(c,'M3 -1L4 -12Q17 -13 13 -5L6 -1Z',ink)
        oval(c,9,-9,1.7,1.6,'#fff')
      })
      shape(c,'M-17 -22L-10 -28',null,'#fff',2.5)
      if (type === 'mender') {
        oval(c,0,21,17,17,'#0c715f',ink,3)
        shape(c,'M-5 9H5V16H12V26H5V33H-5V26H-12V16H-5Z','white')
      } else if (type === 'blink') {
        wing('M-16 11L0 15L16 11L0 40Z')
        shape(c,'M0 20L6 17L0 30L-6 17Z','white')
        shape(c,'M-10 -34L0 -46L10 -34L0 -29Z',light,ink)
      } else {
        wing('M-23 7L0 12L23 7L18 20L0 32L-18 20Z')
        shape(c,'M-13 13L-6 20L0 15L6 20L13 13',null,'#fff2b4',3)
        wing('M-15 -32L-26 -42L-23 -21L-5 -24L0 -35L5 -24L23 -21L26 -42L15 -32Z')
      }
    }
  })
}

function flagship(titan) {
  return surface(128,128,c => {
    c.translate(64,62)
    const light = titan ? '#ff693e' : '#ba81ff'
    const gold = gradient(c,-42,39,'#fff5bb','#ffcb54','#cc603a','#723351')
    const dark = gradient(c,-43,43,'#7984bb','#30254f','#101127')
    const power = gradient(c,-26,20,'#fff5f5',light,titan?'#c71d54':'#5026d4')
    const shell = titan ? dark : gold
    glow(c,0,0,62,light+'9c')
    mirrored(c,() => {
      oval(c,34,27,14,23,ink)
      oval(c,34,34,9,16,light)
      oval(c,34,32,5,11,'#fff6cc')
      if (titan) {
        shape(c,'M10 14Q48 -4 55 -51L61 -19L52 6L61 19L45 38L17 28Z',dark,ink,4)
        shape(c,'M36 7L55 -27L44 11L52 19L39 27L26 19Z',gold,ink,2)
        shape(c,'M36 -12L31 -42L16 -55L21 -17Z',power,ink,3)
      } else {
        shape(c,'M21 -16L58 -35L49 -9L60 7L46 29L23 21Z',gold,ink,4)
        shape(c,'M36 -7L48 -21L43 6L33 15Z',power,ink,2.4)
      }
      for (const x of [41,50]) oval(c,x,13+(x-41)*.3,3,4,'#fff',light,2)
    })
    shape(c,'M-44 11L-31 -12H31L44 11L28 36L0 54L-28 36Z',shell,ink,4)
    shape(c,'M-31 14L0 25L31 14L21 32L0 45L-21 32Z',ink,light,3)
    oval(c,0,-6,35,36,steel(c),ink,4)
    oval(c,0,-6,30,31,gradient(c,-36,17,'#2e2869','#0e1536','#2f1851'),ink,2)
    if (titan) {
      shape(c,'M-28 -5Q-7 -33 0 -25Q7 -33 28 -5L16 15L0 22L-16 15Z',power,ink,3)
      shape(c,'M-24 -9L-10 -4L0 -10L10 -4L24 -9L19 3L0 15L-19 3Z',ink)
      oval(c,0,1,11,12,'#fff394',light,2)
      oval(c,0,0,4,10,ink)
      shape(c,'M-26 -33L-2 -54L0 -43L2 -54L26 -33L0 -21Z',gold,ink,3)
      shape(c,'M-14 -35L0 -44L14 -35L0 -30Z','#fff6cc')
    } else {
      shape(c,'M-23 -9Q-23 -30 0 -30Q23 -30 23 -9Q23 5 0 16Q-23 5 -23 -9Z',power,ink,2)
      mirrored(c,() => {
        shape(c,'M4 2Q2 -9 18 -11Q19 1 4 2Z',ink)
        oval(c,11,-7,2,2,'#fff')
      })
      shape(c,'M-24 -25L-33 -49L-12 -40L0 -58L12 -40L33 -49L24 -25Q0 -34 -24 -25Z',gold,ink,3)
      shape(c,'M0 -50L7 -40L0 -34L-7 -40Z',light,ink,2)
    }
    mirrored(c,() => shape(c,'M17 20L36 8L25 27L10 34Z',gold,ink,2.5))
    shape(c,'M-10 31L0 24L10 31L0 42Z',light,'#fff5ce',2)
  })
}

Object.assign(Art, {
  bulwark: raider('bulwark','#ffd752','#c16d30'),
  mender: raider('mender','#3bfcca','#199b83'),
  blink: raider('blink','#f48cff','#9036fa'),
  reaver: raider('reaver','#ff7973','#eb274b'),
  regent: flagship(false), titan: flagship(true)
})
