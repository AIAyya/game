import { drawPirate, loadArt } from './art.js'
import { drawIsland } from './island.js'
import { gradient, shadows, paint } from './scenery.js'

const title = 'Пиратский вестник · Курс на 2027-й'
const ink = '#102d40', gold = '#ffcb54', paper = '#fff5ce'

function frame(g) {
  g.lineJoin = 'round'
  for (const [offset, color, width] of [[0,ink,25],[12,gold,5],[19,ink,5],[22,paper,2]]) {
    g.strokeStyle = color
    g.lineWidth = width
    g.strokeRect(offset,offset,1440-2*offset,900-2*offset)
  }
  for (const [x,y] of [[21,21],[1419,21],[21,879],[1419,879]]) {
    const diamond = r => [[x-r,y],[x,y-r],[x+r,y],[x,y+r]]
    paint(g,ink,diamond(21))
    paint(g,gold,diamond(16))
    paint(g,ink,diamond(10))
    paint(g,paper,diamond(6))
  }

  g.textAlign = 'center'
  g.font = '900 55px Slab, serif'
  g.strokeStyle = ink
  g.lineWidth = 13
  g.strokeText(title,720,111)
  g.strokeText(title,720,104)
  g.fillStyle = '#b15728'
  g.fillText(title,720,110)
  g.fillStyle = gradient(g,60,106,paper,'#ffe381',gold)
  g.fillText(title,720,104)

  // Folded red pennant under the masthead.
  for (const side of [-1,1]) {
    g.save()
    g.translate(720,0)
    g.scale(side,1)
    paint(g,ink,[[145,146],[251,146],[236,170],[251,192],[148,192]])
    paint(g,'#ae3025',[[148,150],[243,150],[231,170],[243,188],[148,188]])
    paint(g,'#642227',[[140,157],[198,172],[149,189]])
    g.restore()
  }
  g.fillStyle = ink
  g.fillRect(518,126,404,53)
  g.fillStyle = gradient(g,130,175,'#f46739','#b8201d')
  g.fillRect(522,130,396,45)
  g.fillStyle = paper
  g.font = '900 24px Slab, serif'
  g.fillText('Два брига. Один экипаж.',720,160)
  g.font = '700 17px Rubik, sans-serif'
  g.lineWidth = 5
  g.strokeText('ШЕСТОЙ ПРИЧАЛ    •    ИТОГИ 2026',720,861)
  g.fillText('ШЕСТОЙ ПРИЧАЛ    •    ИТОГИ 2026',720,861)
}

// Preserve the full label, including long nicknames without word breaks.
function caption(g, card, x, y, width, size) {
  g.font = '700 '+size+'px Rubik, sans-serif'
  const text = card.nick || card.name
  const lines = [text]
  if (g.measureText(text).width > width*1.1) {
    const chars = Array.from(text)
    let cut = Math.ceil(chars.length/2)
    for (let j=0; j<chars.length/5; j++) {
      if (chars[cut+j]===' ') { cut+=j; break }
      if (chars[cut-j]===' ') { cut-=j; break }
    }
    lines.splice(0,1,chars.slice(0,cut).join('').trim(),chars.slice(cut).join('').trim())
  }
  const w = Math.min(width,Math.max(...lines.map(line=>g.measureText(line).width))+18)
  g.beginPath()
  g.roundRect(x-w/2,y,w,size*lines.length+10,8)
  g.fillStyle = card.team ? '#165682' : '#953629'
  g.fill()
  g.lineWidth = 2
  g.strokeStyle = paper
  g.stroke()
  g.fillStyle = 'white'
  lines.forEach((line,i)=>g.fillText(line,x,y+size*(i+.9)+4,w-10))
}

function lineup(g,people) {
  // Stage a new group photo, independent of screen size and in-game collisions.
  const n = people.length
  const rows = n<=5 ? 1 : n<=14 ? 2 : Math.ceil(Math.sqrt(n/2.5))
  const dy = 456/rows
  const dx = Math.min(196,950/Math.ceil(n/rows))
  const size = Math.min(dx*.85,dy*.58)
  for (let r=0; r<rows; r++) {
    const first = Math.floor(r*n/rows), last = Math.floor((r+1)*n/rows)
    for (let i=first; i<last; i++) {
      const card = people[i]
      const x = 720+(i-(last+first-1)/2)*dx
      const y = 247+dy*(r+.5)+size*.26+14*(1-((x-720)/475)**2)
      shadows(g,x,y,size*.38,size*.085)
      drawPirate(g,{...card,x,y,height:size,time:i*.19,angle:x>720?Math.PI:0,pose:'salute'})
      caption(g,card,x,y+9,dx-6,Math.min(18,dy*.106))
    }
  }
}

export async function savePortrait(state) {
  if (state.stage!=='finale') return
  const active = state.crew.filter(c=>c.status==='online'||c.status==='held')
  const people = active.length ? active : state.crew.filter(c=>state.authors?.includes(c.id))
  await Promise.all([loadArt(),document.fonts.load('900 55px Slab',title),
    document.fonts.load('700 18px Rubik','Аa')])
  const image = document.createElement('canvas')
  image.width = 2160
  image.height = 1350
  const g = image.getContext('2d',{alpha:false})
  g.scale(1.5,1.5)
  // Use the sand clearing without the bonfire, leaving room for the second row.
  drawIsland(g,1,'practice')
  frame(g)
  lineup(g,people)
  const blob = await new Promise(resolve=>image.toBlob(resolve,'image/png'))
  if (!blob) throw Error('Не удалось создать общий снимок.')
  const link = document.createElement('a')
  link.download = 'pirates-2026.png'
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
