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

function lily(c,x,y,r) {
  oval(c,x,y,r*1.8,r*.84,null,'#7afafa4a',1.3)
  oval(c,x,y+2,r,r*.65,'#063b52')
  oval(c,x,y,r,r*.65,'#59b66d','#99ed8d',1.6)
  glow(c,x,y-4,22,'#ff8eb6a8')
  for(let i=-1;i<2;i++) oval(c,x+i*5,y-3,4,6-i*i*3,'#ffa7ce')
  oval(c,x,y-5,2.8,3.3,'#fff3aa')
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
  for (const args of [[-73,-14,16],[58,15,20],[84,-21,13],[-27,27,9]]) lily(c,...args)
  c.restore()
}

// A closed curve that bends near each point.
function coast(points) {
  const path = new Path2D()
  const middle = ([ax,ay],[bx,by]) => [(ax+bx)/2,(ay+by)/2]
  path.moveTo(...middle(points.at(-1),points[0]))
  points.forEach((point,i) => path.quadraticCurveTo(...point,...middle(point,points[(i+1)%points.length])))
  return path
}

function marsh(c, plan, { x:left, y:top, w, h }) {
  const random = randomSequence(4417)
  const [mx] = plan.moon
  c.save()
  c.beginPath()
  c.rect(left,plan.marsh,w,top+h-plan.marsh)
  c.clip()
  c.fillStyle = gradient(c,plan.marsh,900,'#1c9a9400','#167f86','#0b6276','#0b4c67','#0a3f5c','#0e3052','#141f47')
  c.fillRect(left,top,w,h)
  glow(c,mx,plan.marsh,240,'#8dffe28f')
  for (let i=0; i<w*h/2100; i++) {
    const x=left+random()*w, y=plan.marsh+random()*(top+h-plan.marsh), r=random()*17+5
    shape(c,'M'+(x-r)+' '+y+'q'+r+' 3 '+r*2+' 0',null,i%3 ? '#62f5dc3b' : '#06284a66',1.6)
  }
  for (const [x,y,r] of plan.pads) lily(c,x,y,r)
  c.restore()
}

const bloomWide = {
  moon: [130,20], beam: [98,21,265], trees: 30, stars: 160,
  shelf: ({ x,y,w,h }) => new Path2D('M'+(x-10)+' 32Q18 72 81 78T176 62Q235 21 294 59Q375 93 423 55T583 86Q650 89 716 53Q810 26 '+(x+w+10)+' 51V'+(y+h+20)+'H'+(x-10)+'Z'),
  light: [45,575], pool: [786,253],
  caps: [[790,153,.98,false,.18],[867,146,.72,true,-.12],[714,155,.75,true,-.23],
    [51,105,.85,true,-.23],[238,83,.54],[288,94,.81,false,.29],[492,129,.75,true,.27],
    [554,142,.52,false,-.1],[650,137,.84,false,.19],[43,368,.84],[52,505,.84,true,-.1],
    [110,555,.7],[244,566,.39,true],[379,569,.45],[603,575,.52,true,.18],
    [821,553,.84,false,.24],[880,542,.73,true,-.18]],
  fronds: [[5,249,.83],[32,302,.7],[43,565,1.48],[151,565,1.32],[437,589,1.7],
    [689,572,.85],[785,577,1.2],[893,318,1.17],[881,207,1.04],[711,181,.83],[332,111,.55],
    [331,299,.88],[253,416,.7],[495,281,.6],[467,416,.61],[873,576,1.6]]
}
// The campaign keeps plants off its larger pads and clear of the road.
const bloomField = {
  ...bloomWide, pool: [932,254],
  caps: [[790,153,.98,false,.18],[867,146,.72,true,-.12],[714,155,.75,true,-.23],
    [40,80,.66,true,-.14],[238,81,.54],[286,82,.78,false,.2],[492,129,.75,true,.27],
    [554,142,.52,false,-.1],[650,137,.84,false,.19],[16,372,.8],[22,502,.84,true,-.1],
    [96,562,.62],[244,566,.39,true],[379,569,.45],[603,575,.52,true,.18],
    [821,553,.84,false,.24],[880,542,.73,true,-.18],
    [-52,300,.7,true,.1],[-66,470,.9,false,-.1],[956,150,.9,false,.1],[958,430,.86,true,.12],[950,600,.9,false,-.1],[-48,608,.8,true,.1],[500,652,.58,true,.1],[734,650,.56]],
  fronds: [[2,236,.75],[24,290,.6],[43,565,1.3],[151,585,1.2],[437,589,1.5],
    [689,572,.85],[785,577,1.2],[908,316,.9],[881,207,1.04],[711,181,.83],[332,105,.55],
    [253,416,.7],[495,281,.6],[467,416,.61],[873,576,1.6],[-40,390,.9],[966,520,1],[944,226,.7],
    [200,644,.9],[312,640,1],[590,638,.9],[822,644,.8]]
}
const bloomUpright = {
  moon: [158,14], beam: [150,10,265], trees: 24, stars: 90, marsh: 62,
  shelf: ({ x,y,h }) => coast([
    [-4,112],[56,44],[150,56],[236,38],[318,58],[338,-24],[336,y-60],[512,y-60],[552,20],[536,96],[584,176],
    [530,276],[582,350],[528,440],[572,520],[594,640],[574,742],[640,800],[720,y+h+60],[-60,y+h+60],
    [-10,830],[34,756],[-18,660],[26,572],[-14,480],[28,396],[-16,310],[34,216]
  ]),
  light: [45,900], pool: [446,850],
  pads: [[566,268,13],[566,430,10],[-34,352,11],[-52,240,16],[-60,560,20],[636,262,17],[628,420,21],[612,640,14],[-40,790,14]],
  caps: [[72,86,.46,false,.14],[36,130,.74,true,-.12],[232,51,.4,true,-.16],[272,55,.6,false,.16],
    [519,92,.48,false,-.1],[532,168,.76,true,.12],[543,356,.5,false,.16],[506,578,1,false,-.12],[548,636,.84,true,.14],
    [464,652,.62,true,-.14],[518,712,.6,false,.1],[14,296,.46,true,.1],[16,456,.62,false,.06],[16,634,.6,true,-.1],
    [169,454,.38,true,.1],[558,808,.66,true,.1],[272,868,.44,false,.1],[44,872,.8,false,-.12],[112,886,.48,true,.14]],
  fronds: [[6,170,.8],[30,196,.5],[522,300,.7],[492,320,.45],[440,470,.6],[172,258,.55],[212,262,.5],[176,404,.42],
    [312,490,.56],[24,540,.7],[34,690,.75],[14,730,.9],[420,700,.62],[262,722,.6],[388,808,.6],[300,828,.5],[566,730,.8],[128,820,.55],[70,800,.5],[40,958,.9],[236,962,1],[392,964,1.05],[540,960,.9]]
}

function bloomTerrain(c, plan = bloomWide, area = { x:0, y:0, w:900, h:576 }) {
  const { x:left, y:top, w, h } = area
  const share = w*h/(900*576), breadth = w/900
  const [mx,my] = plan.moon
  const rand = randomSequence(20781)
  c.fillStyle = gradient(c,0,235,'#14164a','#104b6c','#15887b')
  c.fillRect(left,top,w,h)
  glow(c,...plan.beam,'#019dd695')
  c.save()
  c.translate(left,top)
  stars(c,w,plan.stars-top,Math.round(420*w*(plan.stars-top)/144000))
  c.restore()
  glow(c,mx,my,108,'#9dffe9a4')
  c.save()
  c.translate(mx-130,my-20)
  oval(c,130,20,48,48,gradient(c,-25,64,'#effffd','#52e8e2','#116f9d'),'#ccfff3',2)
  for (const [x,y,r] of [[142,2,12],[158,17,5],[110,32,8],[124,44,4]]) oval(c,x,y,r,r,'#0a7a9244')
  c.restore()
  shape(c,'M'+(left-10)+' 23Q183 35 285 9Q160 43 '+(left-10)+' 31Z','#83ffe5ab')
  if (plan.marsh) marsh(c,plan,area)
  for (let i=0;i<85*breadth;i++) {
    const x=left+rand()*(w+30), y=plan.trees+rand()*60, size=9+rand()*29
    const color = i<40*breadth ? '#10466abd' : '#0b3552df'
    shape(c,'M'+x+' '+y+'l-6 79h15Z',color)
    oval(c,x,y,size,size*.46,color)
  }
  const shelf = plan.shelf(area)
  if (plan.marsh) {
    c.fillStyle = gradient(c,60,250,'#14707e00','#167c85','#14737f00')
    c.fillRect(left,60,w,190)
    c.save()
    c.translate(0,20)
    shape(c,shelf,'#082a3c','#5dffe02e',14)
    c.restore()
  }
  shape(c,shelf,gradient(c,...plan.light,'#174957','#10423e','#073842','#213857'),'#43a398',6)
  c.save()
  c.clip(shelf)
  for (let i=0;i<1150*share;i++) {
    const x=left+rand()*w, y=top+rand()*(h+4), r=rand()**4*34+1.5
    oval(c,x,y,r,r*.48,i%2 ? '#63c9ae13' : '#08194329')
  }
  for (let i=0;i<140*share;i++) {
    const x=left+rand()*w,y=top+rand()*h
    shape(c,'M'+x+' '+y+'q2 -8 9 -8q-2 6 -9 8M'+x+' '+y+'l-5 -9 6 3Z','#7af8824d')
  }
  moonPool(c,...plan.pool)
  c.restore()
  for (let i=0;i<34*breadth;i++) {
    const x=left+rand()*(w+60)-30
    frond(c,x,top+h+8+rand()*13,rand()*.9+.48,rand()-.5)
  }
  for (const args of plan.caps) {
    bellcap(c,...args)
    frond(c,args[0]+10,args[1]+4,args[2]*.55)
  }
  for (const [x,y,size] of plan.fronds) frond(c,x,y,size)
  for (let i=0;i<165*share;i++) {
    const x=left+rand()*w,y=top+rand()*h
    softGlow(c,x,y,6+rand()*4,'#8fff8685')
    oval(c,x,y,rand()*1.2+.5,1.4,'#e0ffb8')
  }
}
