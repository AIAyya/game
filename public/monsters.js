// Local coordinates are in hundredths of the creature's standing height.
// Each moving part has its own pivot. Lighting comes from above and the left.
const ink = '#232339'
const bone = ['#fff8d6','#e4cda1','#af846c']
const gold = ['#ffefa1','#ffbc39','#c57121']
const coral = ['#ffb060','#f34e35','#ac2340']
const dark = ['#485476','#263150','#171933']
const brass = ['#ffd174','#e78526','#9c4130']
const metal = ['#a0d4df','#537496','#2f3d63']
const violet = ['#eb95fa','#9850ca','#5e2e95']
const jade = ['#69f9cd','#0fa299','#075270']
const rose = ['#ffb5a7','#fa6480','#b62465']
const {sin, cos, PI} = Math

function face(c, color, ...points) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(points[0],points[1])
  for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1])
  c.closePath()
  c.fill()
}

function block(c, colors, x, y, w, h, z=2) {
  const [light,mid,shadow] = colors
  c.fillStyle=mid
  c.fillRect(x,y,w,h)
  face(c,light,x,y,x+z,y-z*.65,x+w+z,y-z*.65,x+w,y)
  face(c,shadow,x+w,y,x+w+z,y-z*.65,x+w+z,y+h-z*.65,x+w,y+h)
}

function diamond(c,x,y,r,color) {
  face(c,color,x-r,y,x,y-r,x+r,y,x,y+r)
}

function both(c, draw) {
  for (const sign of [-1,1]) {
    c.save()
    c.scale(sign,1)
    draw(sign)
    c.restore()
  }
}

function skull(c,x,y,size) {
  c.save()
  c.translate(x,y)
  c.scale(size/18,size/18)
  face(c,bone[0],-8,-4,-4,-8,4,-8,8,-4,8,2,4,4,4,8,-4,8,-4,4,-8,2)
  c.fillStyle=ink
  c.fillRect(-6,-3,4,5)
  c.fillRect(2,-3,4,5)
  c.fillRect(-1,2,2,2)
  c.restore()
}

function crab(c,t) {
  // Feet scuttle in opposing pairs while the heavy shell rocks more slowly.
  both(c,s=>{
    for (let i=0;i<3;i++) {
      let x=40-i*7, y=14+i*10
      const lift=sin(t*12+s*2+i*2)
      c.save()
      c.translate(x-16,y)
      c.rotate(lift*.14)
      face(c,coral[2],-4,9,13,-8,20,-7,26,10,19,7,13,0,3,14)
      face(c,coral[1],-4,3,13,-11,20,-8,26,10,12,-4,1,7)
      face(c,coral[0],-4,3,13,-11,20,-8,12,-8)
      c.restore()
    }
  })
  c.translate(0,sin(t*6)*2)
  both(c,s=>{
    c.translate(32,12)
    c.rotate(.13*sin(t*5+s))
    block(c,coral,-4,-17,13,18,4)
    c.translate(17,-22)
    const snap=.18*sin(t*7+s)
    c.rotate(snap)
    face(c,coral[2],-12,7,-9,-7,3,-6,10,-16,10,-26,19,-20,22,-4,14,8,2,14)
    face(c,coral[1],-12,6,-13,-10,2,-10,9,-18,7,-27,16,-20,18,-6,11,3,-1,9)
    face(c,coral[0],9,-18,7,-27,16,-20,18,-6)
    face(c,bone[0],7,-27,13,-23,10,-18,7,-18)
    c.rotate(-snap*2)
    face(c,coral[2],-15,4,-25,-11,-20,-24,-14,-13,-5,-11,-4,3)
    face(c,coral[1],-13,2,-21,-14,-20,-24,-14,-16,-4,-12,0,-5)
    face(c,bone[0],-21,-16,-20,-24,-14,-16,-15,-13)
    face(c,coral[0],-21,-14,-15,-13,-9,-8,-16,-6)
    diamond(c,-6,-2,3,'#ffb24d')
  })
  face(c,coral[2],-34,-4,-18,-19,20,-20,37,-3,29,25,11,35,-19,33,-34,18)
  face(c,brass[0],-23,19,25,20,19,29,7,33,-12,32,-21,27)
  face(c,coral[1],-36,-6,-17,-23,18,-22,35,-7,27,17,5,26,-23,21,-34,12)
  face(c,coral[0],-36,-6,-17,-23,18,-22,35,-7,9,-14,-12,-13)
  face(c,'#ff7741',-36,-6,-12,-13,-23,21,-34,12)
  face(c,coral[2],35,-7,27,17,5,26,15,12)
  face(c,ink,-13,7,12,5,5,16,-6,16)
  face(c,'#fff6dd',-11,7,-4,6,-7,11,3,6,9,6,6,11)
  both(c,()=>{
    block(c,coral,8,-28,9,22,3)
    block(c,bone,4,-32,15,18,3)
    block(c,dark,5,-29,10,13,1)
    c.fillStyle='white'
    c.fillRect(6,-28,4,5)
    face(c,ink,1,-29,21,-41,22,-34,3,-24)
    diamond(c,21,5,3,'#ff9b55')
    diamond(c,26,-1,2,'#ffbd55')
  })
}

function skeleton(c,t) {
  both(c,s=>{
    c.translate(s*1+10,23)
    c.rotate(.36*sin(t*7)*s)
    block(c,bone,-3,0,6,19)
    block(c,dark,-8,13,15,8,3)
    block(c,brass,-7,11,13,3,2)
  })
  c.translate(0,sin(t*7)*1.6)
  block(c,dark,-15,-7,29,32,5)
  block(c,coral,-16,16,31,5,3)
  block(c,gold,-5,15,8,7)
  block(c,bone,-2,-9,3,24)
  for (let i=0;i<3;i++) block(c,bone,-10+i,i*6-3,19-2*i,3,1)
  both(c,s=>{
    c.translate(16,0)
    c.rotate(.28*sin(5*t+s))
    block(c,dark,-3,-5,12,14,3)
    block(c,gold,-5,-5,15,4)
    block(c,bone,0,10,15,6)
    block(c,bone,11,5,7,10)
    c.translate(14,9)
    if(s===1) {
      c.rotate(.45+.44*sin(5*t))
      block(c,gold,-9,-9,18,4,1)
      face(c,metal[0],-4,-9,-6,-32,0,-50,5,-54,3,-34,6,-9)
      face(c,'#efffff',5,-54,3,-34,6,-9,1,-9,-1,-30)
      block(c,gold,-3,7,7,4)
    } else {
      block(c,metal,-4,-8,8,7)
      face(c,metal[2],-2,-7,-7,-15,-1,-24,8,-24,12,-16,4,-16,3,-18,-2,-15,2,-7)
      face(c,'#ddfbff',-3,-7,-8,-16,-2,-25,7,-25,11,-17,6,-21,-1,-20,-5,-15)
    }
  })
  c.rotate(sin(t*3)*.07)
  face(c,coral[2],13,-31,34,-39,45,-35+4*sin(8*t),37,-27,34,-32,18,-23)
  block(c,bone,-18,-34,34,22,6)
  block(c,bone,-12,-13,23,9,4)
  block(c,coral,-20,-40,38,10,6)
  block(c,coral,-15,-46,28,6,4)
  block(c,gold,15,-32,7,7)
  block(c,gold,-21,-17,4,6)
  for(let i=0;i<3;i++) {
    c.fillStyle=bone[0]
    c.fillRect(-8+i*6,-10,4,6)
  }
  face(c,ink,-4,-13,-1,-18,2,-13)
  both(c,s=>{
    face(c,ink,2,-24,13,-28,14,-18,9,-15,3,-17)
    if(s===1) {diamond(c,8,-21,3.8,'#ff592c');diamond(c,7,-22,1.8,gold[0])}
    else face(c,ink,0,-26,18,-33,18,-29,0,-21)
  })
}

function machine(c,t) {
  both(c,s=>{
    c.translate(17,-Math.max(0,sin(t*6)*s)*6)
    block(c,metal,-6,19,12,21)
    block(c,dark,-12,31,24,16,5)
    block(c,brass,-10,28,18,6)
    for(let i=0;i<3;i++)block(c,metal,-8+6*i,39,4,6,1)
    block(c,dark,-1,-39,9,25)
    block(c,brass,-3,-40,13,6)
    const puff=(t*2+.45*s+1)%1
    c.globalAlpha=1-puff
    block(c,bone,2+6*puff,-43-9*puff,4+4*puff,3+5*puff)
    c.globalAlpha=1
    c.translate(12,1+6*s*sin(t*6))
    c.rotate(.22*sin(4*t+s))
    block(c,dark,-6,-6,21,14)
    block(c,brass,2,-14,18,23,4)
    block(c,metal,4,6,11,17,2)
    block(c,dark,-3,14,22,14,4)
    block(c,brass,-5,12,24,4,4)
    for(let i=0;i<3;i++)block(c,brass,-4+i*8,23,6,9)
  })
  c.translate(0,sin(t*6)*1.9)
  block(c,dark,-25,-21,46,46,6)
  block(c,brass,-29,-24,54,38,7)
  for(let i=0;i<5;i++)block(c,metal,-17+7*i,17,5,6,1)
  c.translate(-3,-5)
  c.save()
  c.rotate(t*1.6)
  for(let i=0;i<10;i++){
    c.rotate(PI/5)
    block(c,gold,-3,-21,7,7)
  }
  c.restore()
  for (const [r,color] of [[18,brass[2]],[16,gold[1]],[13,ink],[10,'#067c9a'],[8,'#20e4d5'],[4+2*sin(6*t),'#edffff']]) {
    c.fillStyle=color
    c.beginPath()
    c.arc(0,0,r,0,PI*2)
    c.fill()
  }
  both(c,()=>{
    face(c,ink,1,-6,18,-17,18,-10,1,-2)
    block(c,metal,20,10,3,3,1)
    block(c,metal,20,-14,3,3,1)
  })
  block(c,metal,-5,-32,10,10)
  block(c,[gold[0],sin(t*7)>0?coral[0]:coral[1],coral[2]],-7,-39,14,9,4)
}

// Taper an arm along articulated links. Its far half is shaded and its
// suckers turn with the segment, including the curled tips.
function tentacle(c,palette,x,y,angles,t,size) {
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  const [light,mid,shadow]=palette
  for(let i=0;i<angles.length;i++){
    const a=angles[i]+(.08+i*.022)*sin(t*3-i*.55)
    const r=10-i*1.25, l=15-i*.66
    c.save()
    c.rotate(a)
    face(c,shadow,-r,-r+2,l,-r+1,l+3,r-1,0,r+1,-r,r-2)
    face(c,mid,-r,-r+2,l,-r+1,l+2,1,l-1,r-4,-r,r-5)
    face(c,light,-r,-r+2,l,-r+1,l,-r+3,0,-r+4)
    if(i>0) {
      diamond(c,l*.32,r*.6,r*.47,rose[0])
      diamond(c,l*.32,r*.6,r*.23,rose[2])
    }
    c.restore()
    c.translate(l*cos(a),l*sin(a))
  }
  c.restore()
}

function tricorn(c,t) {
  const sway=sin(t*3)*2
  face(c,coral[2],16,-29,26,-42,37+sway,-52,38+sway,-43,32,-35,31,-38,24,-33)
  face(c,coral[1],16,-29,25,-45,39+sway,-53,31+sway,-45,24,-39)
  face(c,ink,-32,-26,-21,-44,3,-50,21,-45,31,-26)
  face(c,dark[0],-32,-26,-21,-44,3,-50,21,-45,-6,-43)
  face(c,dark[1],-39,-38,-14,-32,1,-45,15,-32,39,-39,30,-21,1,-25,-31,-21)
  face(c,ink,-39,-38,-14,-32,-26,-25,-10,-29,2,-27,34,-32,30,-21,1,-25,-31,-21)
  face(c,gold[1],-39,-38,-33,-34,-29,-24,1,-28,28,-24,33,-35,39,-39,31,-20,1,-24,-32,-20)
  face(c,gold[0],-34,-25,0,-29,26,-25,3,-26,-31,-23)
  skull(c,0,-35,13)
}

function faceOfDeep(c,boss,t,tame,death) {
  const [light,main,shade]=boss?jade:violet
  face(c,shade,-31,-11,-30,-24,-16,-33,17,-32,33,-18,36,7,26,25,0,33,-23,24)
  face(c,main,-33,-11,-30,-24,-16,-33,17,-32,28,-18,25,10,9,24,-14,23,-29,14)
  face(c,light,-33,-11,-30,-24,-16,-33,17,-32,27,-19,10,-23,-22,-21,-26,-5)
  face(c,shade,27,-19,36,7,25,10)
  both(c,s=>{
    if(boss) {
      face(c,shade,24,1,39,-13,36,-1,42,-5,35,13,25,17)
      face(c,light,25,1,39,-13,33,-2,31,9)
      face(c,main,29,9,41,2,34,11)
      face(c,gold[0],30,-4,36,-10,32,-4)
    }
    if (death) {
      face(c,ink,5,-12,17,-4,15,-2,4,-10)
      face(c,ink,5,-2,17,-11,16,-13,4,-4)
    } else if (tame) {
      face(c,ink,4,-3,10,-11,17,-11,21,-4,13,-8)
      face(c,rose[1],10,-1,22,-4,20,1,10,3)
    } else {
      const dx=1.5*sin(t*2)
      const glow=boss?'#ffd352':bone[0]
      face(c,ink,2,-7,14,-16,26,-14,22,-3,14,1,4,0)
      face(c,glow,4,-6,16,-14,22,-13,19,-5,13,-1,6,-2)
      diamond(c,12+s*dx,-7,4.4,boss?'#ff571c':'#693673')
      diamond(c,12+s*dx,-7,2.4,ink)
      diamond(c,11+s*dx,-8,1.3,'white')
      face(c,ink,1,-7,19,-21,30,-20,20,-14,4,-4)
    }
    diamond(c,27,6,2.5,light)
    diamond(c,24,10,1.4,light)
  })
  if (death) {
    diamond(c,0,9,5,ink)
  } else if(tame){
    face(c,ink,-9,4,0,7,10,4,5,11,-4,11)
    face(c,rose[1],-6,9,1,8,7,9,4,12,-4,12)
    for (let i=0;i<2;i++) {
      const y=-18-12*i+sin(t*4+i)*3
      c.save()
      c.translate(i?45:37,y)
      if(!i)c.scale(.66,.66)
      face(c,rose[1],-7,-3,-4,-6,0,-3,4,-6,7,-3,7,0,0,7,-7,0)
      diamond(c,-4,-3,1.6,'white')
      c.restore()
    }
  } else if (boss) {
    c.save()
    c.translate(0,5)
    c.scale(1,.8+.16*sin(t*4))
    face(c,shade,-22,3,-9,-3,9,-3,22,3,14,19,0,24,-15,19)
    face(c,ink,-19,2,-4,-2,17,0,12,16,1,19,-12,16)
    face(c,'#a32e51',-12,9,11,8,7,17,1,19,-11,15)
    for(let i=0;i<6;i++) {
      const x=-18+i*6
      face(c,bone[0],x,1,x+6,0,x+3,i===0||i===5?11:6)
      face(c,bone[1],x+5,0,x+6,0,x+3,i===0||i===5?11:6)
    }
    for(let i=-2;i<=2;i++) {
      const x=i*5,y=18-Math.abs(i)*2
      face(c,bone[0],x-2,y,x,y-5,x+3,y)
    }
    c.restore()
  } else {
    block(c,rose,-9,3,16,13,4)
    block(c,dark,-6,6,10,7,1)
  }
  if(!boss){
    c.save()
    c.translate(-15,-29)
    c.rotate(-.35)
    face(c,gold[1],-12,-3,-3,-4,0,-12,4,-5,13,-5,6,2,9,10,1,6,-7,11,-5,2)
    face(c,gold[0],-12,-3,-3,-4,0,-12,1,1,13,-5,6,2,1,1,-7,11,-4,1)
    c.restore()
  }
}

function cephalopod(c,t,boss,tame,death) {
  const palette=boss?jade:violet
  const rest=tame?1:0
  const sway=sin(t*3)*2
  c.save()
  c.translate(0,18*death)
  c.scale(1,1-.74*death)
  both(c,s=>{
    const phase=t+s*1.36
    tentacle(c,palette,17,10,[.25,-.6,-1.23+rest*.46,-1.72,-1.6,-2.8,-3.85],phase,boss?.93:.83)
    tentacle(c,palette,18,14,[1,.45,-.08,-.9,-1.67,-2.87],phase+1,.9)
    tentacle(c,palette,4,15,[1.34,.73,.36,-.17,-1.4],phase+.3,.89)
  })
  c.restore()

  c.save()
  // The head and hat fall along separate arcs during the two-second finale.
  const p=Math.min(1,death*1.35)
  c.translate(p*46,sway+rest*4-35*sin(PI*p)+p*16)
  c.rotate(.035*sin(t*2)+p*2.15)
  faceOfDeep(c,boss,t,tame,death)
  if (boss && !death) tricorn(c,t)
  c.restore()
  if(death) {
    c.save()
    c.translate(-73*death,-35*sin(PI*death)+8*death)
    c.rotate(-death*PI*1.46)
    tricorn(c,t)
    c.restore()
    for(let i=0;i<12;i++){
      const a=i*PI/6
      diamond(c,cos(a)*65*p,6+sin(a)*41*p+16*p*p,6*(1-p),i%2?'#fff':gold[0])
    }
  }
  both(c,s=>tentacle(c,palette,4,22,[1.34,.76,-.28,-1.33,-2.32],t+s*.47,.75))
}

export function drawMonster(ctx, {kind,x,y,height,time=0,hit=false,tame=false,death=0}) {
  ctx.save()
  const scale=height/100
  ctx.translate(x,y)
  ctx.scale(scale,scale)
  ctx.fillStyle='rgba(28,30,69,.22)'
  ctx.beginPath()
  ctx.ellipse(1,43,kind==='skeleton'?22:47,9,.03,0,2*PI)
  ctx.fill()
  if (hit) ctx.translate(sin(time*60)*2.1,-1.8)
  ctx.save()
  switch(kind) {
    case 'crab': crab(ctx,time); break
    case 'skeleton': skeleton(ctx,time); break
    case 'machine': machine(ctx,time); break
    case 'octopus': cephalopod(ctx,time,false,false,0); break
    case 'boss': cephalopod(ctx,time,true,tame,death); break
  }
  ctx.restore()
  if (hit) {
    for(let i=0;i<4;i++) {
      const a=time*11+i*PI*.5
      const x=42*cos(a),y=34*sin(a)
      diamond(ctx,x,y,7,gold[1])
      diamond(ctx,x,y,4,'white')
    }
  }
  ctx.restore()
}
