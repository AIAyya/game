import {drawPirate,drawMonster} from './art.js'
import {drawIsland} from './island.js'
import {barrel,oval,glow} from './scenery.js'
import {labelLines} from './enemy-label.js'

const canvas=document.querySelector('#island')
const g=canvas.getContext('2d',{alpha:false})
const tau=2*Math.PI
let sx,sy,tx,ty,clock=0,previous=0
const positions=new Map()
const kinds=['crab','skeleton','octopus','machine']

export function cursor(x,y){return [(x-tx)/sx,(y-ty)/sy]}
function scale(cover,battle){
  const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio,1.75)
  const rw=Math.round(w*dpr),rh=Math.round(h*dpr)
  if(canvas.width!==rw || canvas.height!==rh){canvas.width=rw;canvas.height=rh}
  g.setTransform(dpr,0,0,dpr,0,0)
  g.fillStyle='#0c70a5';g.fillRect(0,0,w,h)
  if(cover){
    sy=h/900;sx=Math.max(sy*.88,w/1440)
    tx=(w-1440*sx)*(w<=h?.1:.275)
    ty=0
  }else{
    sx=sy=Math.min(w/1120,h/805,Math.max(w/1440,h/900))
    tx=(w-1440*sx)/2;ty=(h-900*sy)/2
    // At spawn the highest label starts at 235 - 61 - 4 - 48 = 122.
    // Crop less off the top on short screens, keeping the cursor in sync.
    if(battle && ty<0)ty=Math.min(0,Math.max(ty,82-122*sy))
  }
  g.translate(tx,ty);g.scale(sx,sy)
}
function tag(text,x,y,bg='#102c43e0',fg='#ffffff',size=16,maxWidth=196){
  g.font='600 '+size+'px Rubik'
  g.textAlign='center';g.textBaseline='middle'
  const w=Math.min(maxWidth,g.measureText(text).width+18)
  g.fillStyle=bg;g.beginPath();g.roundRect(x-w/2,y-size*.85,w,size*1.7,7);g.fill()
  g.fillStyle=fg;g.fillText(text,x,y+1,w-14)
}
function cookie(x,y,t){
  y+=4*Math.sin(t*3)
  glow(g,x,y,45,42,'255,226,76',.8)
  oval(g,x,y+3,18,18,'#8e491b')
  oval(g,x,y,18,18,'#ffc450')
  for(const [u,v] of [[-8,-7],[6,-10],[3,2],[9,9],[-8,7]])oval(g,x+u,y+v,3,3,'#783523')
}
function celebration(t){
  for(let i=0;i<110;i++){
    const x=(i*127+32*Math.sin(i+t*2))%1440,y=(i*357+t*(70+i%76))%915
    g.fillStyle=['#ffd54e','#fd6642','#fff5a8','#01b197','#d29eff'][i%5]
    g.fillRect(x,y,5+Math.cos(i+t*5)*4,9)
  }
}
function pirate(p,card,state,dt){
  if(!card)return
  const here=state.me===p.id
  let pos=positions.get(p.id)
  if(!pos||Math.hypot(pos.x-p.x,pos.y-p.y)>60)pos={x:p.x,y:p.y}
  const move=1-Math.exp(-dt*30)
  pos.x+=(p.x-pos.x)*move;pos.y+=(p.y-pos.y)*move;positions.set(p.id,pos)
  const {x,y}=pos
  const speaking=state.speaker===p.id, boss=state.boss
  const important=here||speaking||boss?.carrier===p.id
  const h=state.players.length>7?54:72
  oval(g,x,y-3,h*.39,h*.12,'#71342463')
  if(important){
    g.beginPath();g.ellipse(x,y-2,h*.46,h*.17,0,0,tau)
    g.lineWidth=4;g.strokeStyle=speaking?'#ffe253':'white';g.stroke()
  }
  const striking=boss?.death>0 && boss.death<.45 && boss.striker===p.id
  let pose=striking?'sword':p.firing?'fire':p.moving?'walk':state.stage==='finale'||state.award?.id===p.id?'salute':'idle'
  drawPirate(g,{...card,x,y:y-(p.hurt?6:0),time:clock,height:h,pose,moving:p.moving,angle:striking?Math.atan2(boss.y-y,boss.x-x):p.angle,progress:striking?boss.death/.45:undefined})
  if(p.hurt)tag('Ай!',x,y-h-46,'#b53528')
  const label=card.nick||card.name
  tag((here?'◆ ':'')+label,x,y-h-16,here?'#ffdf67':card.team?'#174b7bf2':'#882f22ed',here?'#302511':'white',important?16:14,116)
  if(boss?.carrier===p.id)cookie(x,y-h-55,clock)
  if(speaking){
    glow(g,x,y-h-50,56,48,'255,189,33',.95)
    g.fillStyle='#472927';g.fillRect(x-9,y-h-66,18,29)
    g.fillStyle='#ffde65';g.fillRect(x-6,y-h-61,12,19)
  }
}
const labels=new Map()
document.fonts.addEventListener('loadingdone',()=>labels.clear())
function enemyLabel(e){
  let layout=labels.get(e.name)
  if(!layout){
    const limit=227,measure=text=>g.measureText(text).width
    let size=18
    g.font='700 '+size+'px Rubik'
    const lines=labelLines(e.name,measure,limit)
    let width=Math.max(...lines.map(measure))
    if(width>limit){
      size=Math.max(1,Math.floor(size*limit/width))
      g.font='700 '+size+'px Rubik'
      width=Math.max(...lines.map(measure))
    }
    layout={lines,size,width:Math.ceil(width)+18}
    labels.set(e.name,layout)
  }
  const {lines,size,width}=layout
  const bar=e.y-61,leading=size+2,height=lines.length*leading+8
  const top=bar-4-height
  g.beginPath()
  g.roundRect(e.x-width/2,top,width,height,9)
  g.fillStyle='#0d2b40f7'
  g.fill()
  g.font='700 '+size+'px Rubik'
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle='#fff9e6'
  lines.forEach((text,i)=>g.fillText(text,e.x,top+5+(i+.5)*leading))
  g.fillStyle='#3c1f24';g.fillRect(e.x-60,bar,120,11)
  g.fillStyle=e.hit?'#fff5b0':'#ff5840';g.fillRect(e.x-58,bar+2,116*e.hp/e.maxHp,7)
}
function drawEnemies(state){
  for(const e of state.enemies){
    if(e.hp<=0)continue
    if(state.remaining<=5 && state.phase==='fight')glow(g,e.x,e.y,90,90,'255,92,24',.86)
    const kind=kinds[Math.floor(state.wave/4)]
    drawMonster(g,{...e,kind,height:94,time:clock+e.id*.3})
    if(e.satellites)for(const d of [-1,1])drawMonster(g,{x:e.x+d*67,y:e.y+20,height:42,kind:'crab',time:clock})
  }
  const b=state.boss
  if(b){
    if(b.cookie)cookie(b.cookie.x,b.cookie.y,clock)
    if(b.note)tag('Cookie_not_found',510,700,'#ffe4a8','#482513')
    if(b.death<1)drawMonster(g,{...b,kind:'boss',height:215,time:clock})
    if(!b.death)tag(b.hit?'0 · Не берёт!':b.tame?'Покормлен':'Кракен IV квартала  ∞',b.x,b.y-138,'#3b1b42','#ffdf77',19)
  }
}
export function frame(now,state,cover){
  const dt=Math.min(.08,(now-previous)/1000)
  previous=now
  if(!state?.paused||cover)clock+=dt
  scale(cover,state?.stage==='battle')
  drawIsland(g,clock,cover?'lobby':state.stage==='lobby'?'practice':state.stage)
  if(cover)return
  if(state.stage==='practice'){
    barrel(g,720+(state.barrelHit?6:0),430,1.75)
    tag(state.barrelHit?'Попадание!':'Мишень',720,326)
  }
  drawEnemies(state)
  const people = new Map(state.crew.map(c=>[c.id,c]))
  for(const p of [...state.players].sort((a,b)=>a.y-b.y))pirate(p,people.get(p.id),state,dt)
  for(const b of state.bullets){
    oval(g,b.x,b.y,8,8,'#533632')
    oval(g,b.x-1,b.y-1,5,5,'#ffb01c')
    oval(g,b.x-2,b.y-2,3,3,'#fffada')
  }
  // Keep the epic title and health readable even when a pirate crosses its lane.
  for(const e of state.enemies)if(e.hp>0)enemyLabel(e)
  if(state.boss?.death>.4||state.stage==='finale')celebration(clock)
}

export {savePortrait} from './portrait.js'
