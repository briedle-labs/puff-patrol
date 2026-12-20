// Spore Hollow grows on a shelf of moss above a moonlit marsh.
function frond(c,x,y,size,tilt=0) {
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  c.rotate(tilt)
  const leaf = 'M0 0Q-18 -17 0 -46Q17 -24 0 0'
  for (const angle of [-1.2,1.2,-.7,.68,-.23,.36]) {
    c.save()
    c.rotate(angle)
    const length = 1.06 - Math.abs(angle)*.26
    c.scale(length,length)
    shape(c,leaf,gradient(c,-44,0,'#68ed9d','#138f84','#103c58'),'#0c2a40',1.8)
    shape(c,'M0 0Q-18 -17 0 -46Q-6 -21 0 0','#102d4555')
    shape(c,'M0 -3Q-5 -22 0 -40',null,'#77f9b88a',1.1)
    c.restore()
  }
  c.restore()
}

function bellcap(c,x,y,size,blue=false,tilt=0) {
  const [shine,light,mid,dark] = blue ? ['#b2eae9','#42dad1','#197fca','#173576'] :
    ['#ffe3bb','#ea88bb','#a943c2','#452b90']
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  oval(c,0,0,44,11,'#01192999')
  c.rotate(tilt)
  glow(c,0,-53,84,light+'37')
  shape(c,'M-20 0Q-5 -9 -8 -44L-4 -63L12 -59Q3 -32 20 0L9 -2L2 2L-4 -2Z',
    gradient(c,-56,0,mid,shine,'#76dabb','#165268'),'#102043',2.5)
  shape(c,'M-12 -5Q-2 -15 -5 -49L0 -53Q4 -18 -12 -5','#eeffdd80')
  c.save()
  c.translate(0,-54)
  oval(c,0,0,47,13,dark,'#101839',3)
  for (let i=-5; i<=5; i++) {
    shape(c,'M0 -6L'+i*8+' '+(12-i*i*.25),null,light,2.3)
  }
  shape(c,'M-48 0C-40 -16 -25 -51 0 -51S41 -17 48 -1Q48 6 39 4Q0 -7 -39 5Q-49 7 -48 0Z',
    gradient(c,-51,4,shine,light,mid,dark),'#11204a',2.5)
  shape(c,'M-44 -1C-28 -22 -14 -49 9 -49Q-16 -59 -44 -1','#fffcec7a')
  shape(c,'M-44 2Q-3 -10 44 1',null,light,4)
  shape(c,'M-33 -10Q-19 -39 0 -44',null,shine+'8a',2.7)
  for (const [dx,dy,r] of [[-20,-26,5],[1,-36,5.5],[19,-24,8],[-7,-15,7],[29,-12,3],[-31,-11,2],[11,-12,2]]) {
    oval(c,dx,dy+1,r*1.2,r*.92,dark+'52')
    oval(c,dx,dy,r,r*.8,shine)
    softGlow(c,dx,dy,r*2.5,shine+'84')
  }
  for (const offset of [-37,35]) {
    shape(c,'M'+offset+' 4q-3 6 0 13',null,light,1.4)
    oval(c,offset,17,2.3,3.6,shine)
    softGlow(c,offset,17,9,light+'b5')
  }
  c.restore()
  for (const [dx,dy] of [[-34,-40],[27,-74],[-38,-91],[11,-120],[43,-60]]) {
    softGlow(c,dx,dy,7,light+'c7')
    oval(c,dx,dy,1.65,1.65,shine)
  }
  c.restore()
}

function moonPool(c,x,y) {
  c.save()
  c.translate(x,y)
  c.scale(1,.72)
  const pool = 'M-126 10Q-145 -22 -100 -42Q-76 -70 -19 -55Q62 -85 116 -38Q166 1 103 27Q86 61 20 58Q-34 70 -65 45Q-116 40 -126 10Z'
  shape(c,pool,'#136454','#328577',12)
  shape(c,pool,gradient(c,-50,53,'#122849','#065b75','#038e8a'),'#093547',5)
  shape(c,'M-117 18Q-70 42 -40 41M26 50Q83 50 99 26M101 -37Q130 -25 123 -7',
    null,'#52f8db91',3)
  for (const [px,py,r] of [[-73,-14,16],[58,15,20],[84,-21,13],[-27,27,9]]) {
    oval(c,px,py,r*1.8,r*.84,null,'#7afafa4a',1.3)
    oval(c,px,py+2,r,r*.65,'#063b52')
    oval(c,px,py,r,r*.65,'#59b66d','#99ed8d',1.6)
    glow(c,px,py-4,22,'#ff8eb6a8')
    for(let i=-1;i<2;i++) oval(c,px+i*5,py-3,4,6-i*i*3,'#ffa7ce')
    oval(c,px,py-5,2.8,3.3,'#fff3aa')
  }
  c.restore()
}

function bloomTerrain(c) {
  const rand = randomSequence(20781)
  c.fillStyle = gradient(c,0,235,'#14164a','#104b6c','#15887b')
  c.fillRect(0,0,900,576)
  glow(c,98,21,265,'#019dd695')
  stars(c,900,160,420)
  glow(c,130,20,108,'#9dffe9a4')
  oval(c,130,20,48,48,gradient(c,-25,64,'#effffd','#52e8e2','#116f9d'),'#ccfff3',2)
  for (const [x,y,r] of [[142,2,12],[158,17,5],[110,32,8],[124,44,4]]) oval(c,x,y,r,r,'#0a7a9244')
  shape(c,'M-10 23Q183 35 285 9Q160 43 -10 31Z','#83ffe5ab')
  for (let i=0;i<85;i++) {
    const x=rand()*930, y=30+rand()*60, size=9+rand()*29
    const color = i<40 ? '#10466abd' : '#0b3552df'
    shape(c,'M'+x+' '+y+'l-6 79h15Z',color)
    oval(c,x,y,size,size*.46,color)
  }
  const shelf = new Path2D('M-10 32Q18 72 81 78T176 62Q235 21 294 59Q375 93 423 55T583 86Q650 89 716 53Q810 26 910 51V596H-10Z')
  shape(c,shelf,gradient(c,45,575,'#174957','#10423e','#073842','#213857'),'#43a398',6)
  c.save()
  c.clip(shelf)
  for (let i=0;i<1150;i++) {
    const x=rand()*900, y=rand()*580, r=rand()**4*34+1.5
    oval(c,x,y,r,r*.48,i%2 ? '#63c9ae13' : '#08194329')
  }
  for (let i=0;i<140;i++) {
    const x=rand()*900,y=rand()*576
    shape(c,'M'+x+' '+y+'q2 -8 9 -8q-2 6 -9 8M'+x+' '+y+'l-5 -9 6 3Z','#7af8824d')
  }
  moonPool(c,786,253)
  c.restore()
  for (let i=0;i<34;i++) {
    const x=rand()*960-30
    frond(c,x,584+rand()*13,rand()*.9+.48,rand()-.5)
  }
  for (const args of [[790,153,.98,false,.18],[867,146,.72,true,-.12],[714,155,.75,true,-.23],
    [51,105,.85,true,-.23],[238,83,.54],[288,94,.81,false,.29],[492,129,.75,true,.27],
    [554,142,.52,false,-.1],[650,137,.84,false,.19],[43,368,.84],[52,505,.84,true,-.1],
    [110,555,.7],[244,566,.39,true],[379,569,.45],[603,575,.52,true,.18],
    [821,553,.84,false,.24],[880,542,.73,true,-.18]]) {
    bellcap(c,...args)
    frond(c,args[0]+10,args[1]+4,args[2]*.55)
  }
  for(const [x,y,size] of [[5,249,.83],[32,302,.7],[43,565,1.48],[151,565,1.32],[437,589,1.7],
    [689,572,.85],[785,577,1.2],[893,318,1.17],[881,207,1.04],[711,181,.83],[332,111,.55],
    [331,299,.88],[253,416,.7],[495,281,.6],[467,416,.61],[873,576,1.6]]) {
    frond(c,x,y,size)
  }
  for (let i=0;i<165;i++) {
    const x=rand()*900,y=rand()*576
    softGlow(c,x,y,6+rand()*4,'#8fff8685')
    oval(c,x,y,rand()*1.2+.5,1.4,'#e0ffb8')
  }
}
