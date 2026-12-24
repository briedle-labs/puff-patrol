function magma(c, path, width) {
  shape(c,path,null,'#0c0d24',width+7)
  shape(c,path,null,'#872b31',width+2)
  shape(c,path,null,'#e94e24',width)
  shape(c,path,null,'#ff9e36',width*.51)
  shape(c,path,null,'#ffed80',width*.17)
}

function basalt(c,x,y,w,h) {
  c.save()
  c.translate(x,y)
  c.scale(w/30,h/42)
  oval(c,0,3,36,11,'#100b20ac')
  shape(c,'M-30 -34L-11 -45L14 -43L29 -32L26 0L10 6L-16 4L-26 -1Z',
    gradient(c,-34,4,'#413249','#271e37','#19152b'),'#181122',2)
  shape(c,'M-30 -34L-11 -45L14 -43L29 -32L11 -24L-14 -24Z','#715063')
  shape(c,'M-30 -34L-11 -45L14 -43L-8 -41L-26 -33Z','#b5706d')
  shape(c,'M-14 -24L11 -24L10 6L-16 4Z','#50344a')
  shape(c,'M-12 -23L-9 -24L-11 1Z','#b15646')
  shape(c,'M15 -24L28 -31L25 0L17 3Z','#1a1832')
  shape(c,'M-21 -33L-10 -40L9 -39L20 -33L9 -29L-10 -29Z','#503948')
  c.restore()
}

function furnace(c,x,y,size) {
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  oval(c,0,6,71,71,'#100d20')
  oval(c,0,0,66,66,gradient(c,-66,65,'#a66d6c','#5e526a','#25273d'),ink,4)
  oval(c,0,0,58,58,'#22172a',ink,4)
  oval(c,0,0,52,52,'#803528','#ff8d3a',3)
  for (let i=0;i<12;i++) {
    c.rotate(Math.PI/6)
    shape(c,'M-12 -54H12L16 -65L10 -70H-10L-16 -65Z',
      gradient(c,-70,-54,'#a78885','#635469','#31334f'),ink,2)
    oval(c,0,-61,3,3,'#251d34','#b09994',1)
    shape(c,'M-8 -49H8L2 -30L-12 -26Z',gradient(c,-50,-31,'#f29151','#ac4639','#411c30'),ink,2)
    shape(c,'M-7 -46H4L-3 -40Z','#ffe498')
  }
  const core = c.createRadialGradient(0,0,4,0,0,35)
  core.addColorStop(0,'#fffabf')
  core.addColorStop(.46,'#ffdc4d')
  core.addColorStop(1,'#fa5421')
  oval(c,0,0,31,31,core,'#291834',5)
  glow(c,0,0,62,'#ff5d2875')
  for (let i=0;i<3;i++) {
    c.rotate(Math.PI*2/3)
    shape(c,'M-4 -28L-11 -16L-4 -11L-5 4L-24 -19Z','#703134')
    shape(c,'M3 -28L12 -17L3 -10L-2 8L21 -18Z','#fff6ae')
  }
  oval(c,0,0,7,7,'#fffbe5')
  c.restore()
}

const emberWide = {
  sun: [797,40],
  floor: ({ x,y,w,h }) => 'M'+(x-12)+' 94L46 74L106 88L138 39L208 28L300 50L379 29L452 56L489 88L534 63L570 32L680 26L740 53L796 111L875 82L'+(x+w+11)+' 93V'+(y+h+27)+'H'+(x-11)+'Z',
  light: [60,576],
  rivers: ({ x,y,w,h }) => [
    'M'+(x-11)+' 295L66 289L147 261L212 302L266 288L320 302L387 278L510 287L574 305L637 272L701 293L784 249L'+(x+w+19)+' 212',
    'M316 -10L327 120L248 218L266 288L215 391L255 463L196 532L201 '+(y+h+16),
    'M650 -10L616 93L681 144L639 222L659 279L627 322L681 448L628 520L643 '+(y+h+14),
    'M'+(x-17)+' 536L110 499L215 525L322 499L439 525L518 492L630 528L719 487L760 527L'+(x+w+4)+' 501'
  ],
  heat: [[0,290],[377,284],[593,323],[852,491],[645,156],[49,513]],
  columns: [[32,142,1],[66,172,.62],[101,95,.77],[389,63,.66],[550,67,.53],
    [875,158,.86],[844,123,.56],[773,136,.72],[36,497,1],[64,560,1.17],[755,527,1.13],
    [819,542,.84],[888,478,1.05],[369,574,.62],[566,560,.51],[183,51,.48],[530,155,.52]],
  front: [120,213,306,399,492,585,678],
  furnaces: [[260,288,.57],[567,288,.48]]
}
// The campaign keeps columns off its larger pads and clear of the road.
const emberField = {
  ...emberWide,
  columns: [[-52,142,1.1],[183,42,.46],[70,92,.6],[32,140,1],[66,150,.6],[389,46,.6],[524,56,.53],
    [846,92,.45],[792,108,.6],[886,132,.86],[958,190,.8],[22,500,.78],[-58,506,.9],[64,560,1.17],[-50,600,1.2],
    [369,582,.62],[566,572,.51],[812,560,.8],[888,508,.96],[960,430,1.1],[950,610,1.2]]
}
const emberUpright = {
  sun: [508,34],
  floor: ({ x,y,w,h }) => 'M'+(x-12)+' 104L-30 82L22 94L70 76L112 84L140 52L132 14L150 -30L142 '+(y-20)+'H436L424 -34L444 8L434 48L462 82L508 90L556 74L610 96L'+(x+w+12)+' 84V'+(y+h+27)+'H'+(x-12)+'Z',
  light: [60,900],
  rivers: ({ x,y,w }) => [
    'M'+(x-12)+' 322L24 304L70 286L142 303L214 296L288 250L344 298L420 300L500 276L540 296L'+(x+w+12)+' 270',
    'M282 '+(y-20)+'L300 10L280 70L298 140L272 176L288 250L280 330L304 384L278 470L288 567L300 630L282 690',
    'M'+(x-12)+' 540L34 524L88 516L168 522L238 548L288 567L344 540L412 516L480 520L540 506L'+(x+w+12)+' 528',
    'M'+(x-12)+' 776L48 786L108 838L148 878L230 890L340 886L424 876L470 800L540 778L'+(x+w+12)+' 792'
  ],
  heat: [[0,310],[288,290],[540,290],[60,520],[520,515],[288,600],[90,830],[470,820]],
  columns: [[98,82,.5],[40,122,.72],[4,190,.8],[458,82,.46],[560,132,.74],[570,214,.6],[2,400,.62],[568,418,.76],
    [10,484,.5],[572,470,.5],[8,640,.8],[574,650,.84],[22,752,.9],[552,748,.8],[96,884,.62],[20,874,1.05],[486,880,.6],[552,876,1.1],
    [-74,268,.9],[-78,600,1.1],[652,236,.76],[648,560,1.15],[-70,870,.8],[656,880,.9],[206,974,.6],[392,978,.66]],
  front: [-75,12,98,478,566,652],
  furnaces: [[288,250,.57],[288,567,.48]]
}

function emberTerrain(c, plan = emberWide, area = { x:0, y:0, w:900, h:576 }) {
  const { x:left, y:top, w, h } = area
  const right = left+w, bottom = top+h
  const share = w*h/(900*576)
  const [sx,sy] = plan.sun
  const rand = randomSequence(60752)
  c.fillStyle = gradient(c,0,148,'#210f31','#922b44','#ff7e3b')
  c.fillRect(left,top,w,h)
  c.save()
  c.translate(left,top)
  stars(c,w,220-top,Math.round(550*w*(220-top)/198000))
  c.restore()
  glow(c,sx,sy,132,'#ff8635e7')
  oval(c,sx,sy,59,59,'#fff7b4')
  oval(c,sx-6,sy-5,58,58,gradient(c,sy-60,sy+59,'#221235','#361536','#eb5130'),'#ffae52',2)
  c.save()
  c.translate(sx-797,sy-40)
  shape(c,'M586 50Q729 44 770 55L'+Math.max(900,right)+' 30V36L772 62L570 54Z','#ffab6940')
  c.restore()
  for (let i=0;i<4;i++) {
    const ridge = new Path2D()
    ridge.moveTo(left,160)
    for (let x=left-15;x<right+60;x+=34) ridge.lineTo(x, 90+i*14-rand()*62)
    ridge.lineTo(right+20,160)
    shape(c,ridge,['#742644','#562039','#421934','#24152e'][i])
  }
  const floor = new Path2D(plan.floor(area))
  shape(c,floor,gradient(c,...plan.light,'#483246','#30253c','#342537','#4b293b'),'#ae504c',5)
  c.save()
  c.clip(floor)
  for (let i=0;i<570*share;i++) {
    const x=left+rand()*w, y=top+rand()*h, length=8+rand()**3*52
    c.save()
    c.translate(x,y)
    c.scale(length/36,length/36)
    shape(c,'M0 -7L15 -1L20 9L9 14L-21 11L-23 2L-12 -9Z',i%2 ? '#93627f18' : '#190e273f','#1c172d29',2)
    c.restore()
  }
  for (const path of plan.rivers(area)) magma(c,path,11)
  for (let i=0;i<65*share;i++) {
    let x=left+rand()*w,y=top+rand()*h
    const p=new Path2D()
    p.moveTo(x,y)
    for (let j=0;j<4;j++) {
      x += 8+rand()*18
      y += rand()*36-18
      p.lineTo(x,y)
    }
    shape(c,p,null,'#130c20',6)
    shape(c,p,null,'#923d3a',2.5)
    if (i%3===0) shape(c,p,null,'#ff8f4d',1.5)
  }
  for(const [x,y] of plan.heat) glow(c,x,y,99,'#f0602b77')
  for (let i=0;i<270*share;i++) {
    const x=left+rand()*w, y=top+rand()*h
    oval(c,x,y,rand()*5+1,rand()*3+1,'#190f29a6')
  }
  c.restore()
  for (const [x,y,r] of plan.columns) {
    basalt(c,x-25*r,y-9*r,26*r,56*r)
    basalt(c,x+6*r,y-14*r,32*r,83*r)
    basalt(c,x+37*r,y+18*r,22*r,41*r)
    basalt(c,x-9*r,y+16*r,24*r,32*r)
  }
  for (const x of plan.front) basalt(c,x,bottom+28-rand()*13,54,rand()*33+27)
  for (const args of plan.furnaces) furnace(c,...args)
  for (let i=0;i<150*share;i++) {
    const x=left+rand()*w, y=top+rand()*h
    softGlow(c,x,y,rand()*6+3,'#ff843999')
    oval(c,x,y,rand()+.5,rand()*1.9+.6,'#ffd376')
  }
}
