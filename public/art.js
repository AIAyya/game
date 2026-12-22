export { drawMonster } from './monsters.js'

export const PROFILES = ['Капитан', 'Канонир', 'Оружейница', 'Дозорный', 'Кок', 'Матрос',
  'Юнга в тельняшке', 'Юнга в косынке', 'Боцман', 'Картограф', 'Плотник', 'Рулевой']
export const COLORS = ['#ffedbc', '#db4351', '#179183', '#8953cf', '#257ade', '#ed9b27']

let crew, ships, loading
export function loadArt() {
  if (!loading) {
    crew = new Image()
    ships = new Image()
    crew.src = new URL('./assets/crew.png', import.meta.url)
    ships.src = new URL('./assets/ships.png', import.meta.url)
    loading = Promise.all([crew.decode(), ships.decode()]).catch(error => {
      loading = undefined
      throw error
    })
  }
  return loading
}

export function drawShip(ctx, { team = 0, x, y, width, time = 0, flip = false }) {
  if (!ships?.naturalWidth) return
  const swell = time * 1.8 + team * 2
  ctx.save()
  ctx.translate(x, y)
  ctx.scale((flip ? -1 : 1) * width / 288, width / 288)
  ctx.rotate(0.008 * Math.cos(swell))
  ctx.fillStyle = 'rgba(0,49,94,.22)'
  ctx.beginPath()
  ctx.ellipse(-4, 17, 132, 31, .23, 0, 2 * Math.PI)
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(218,255,255,.82)'
  for (let i = 0; i < 2; i++) {
    ctx.beginPath()
    ctx.ellipse(-4, 19, 132 + i * 7, 33 + i * 6 + Math.sin(swell + i) * 2, .23, .4 + i, 2.45 + i * .4)
    ctx.stroke()
  }
  // The brig without passengers is column 5 in the first row of each fleet.
  ctx.drawImage(ships, 5 * 448, team * 4 * 328, 448, 328, -218, -209 + Math.sin(swell) * 2, 448, 328)
  ctx.restore()
}

const FRAME = 144
// Neutral-lit material samples from the atlas. Match chromaticity rather than
// absolute RGB so highlights and shadows retain the original shape.
const materials = [
  ['3a475c','863b3b',42], ['fc726a','2d5b78',48], ['fffff5','8f6031',52],
  ['f0d471','2f6659',48], ['ffffff','5a684b',53], ['fea369','49496c',45],
  ['7398b9','447275',57], ['fe5358','a78042',55], ['6a607a','556086',44],
  ['c69f68','3e6d86',48], ['89727c','926e46',49], ['737492','3e5665',45]
]
const rgb = hex => hex.match(/../g).map(pair => parseInt(pair,16))
const cache = new Map()

function tintedFrame(profile, color, frame) {
  const key = (profile * COLORS.length + color) * 19 + frame
  if (cache.has(key)) return cache.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = FRAME
  const c = canvas.getContext('2d')
  c.drawImage(crew, frame*FRAME, profile*FRAME, FRAME, FRAME, 0, 0, FRAME, FRAME)
  const pixels = c.getImageData(0, 0, FRAME, FRAME)
  const d = pixels.data
  const [cap, coat, capBottom] = materials[profile]
  const target = rgb(COLORS[color].slice(1))
  const hat = rgb(cap), jacket = rgb(coat)
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i+3]) continue
    const px = (i/4) % FRAME, py = Math.floor(i / (4 * FRAME))
    const isHat = py < capBottom && px >= 29 && px <= 107
    if (!isHat && (py < 55 || py >= 112 || (py < 73 && px > 51 && px < 96))) continue
    const [r,g,b] = isHat ? hat : jacket
    const light = (d[i]+d[i+1]+d[i+2]) / (r+g+b)
    if (light < .28 || light > (isHat ? 1.3 : 1.85)) continue
    const dr = d[i]-r*light, dg = d[i+1]-g*light, db = d[i+2]-b*light
    if (dr*dr + dg*dg + db*db > 270) continue
    for (let k=0; k<3; k++) {
      const base = target[k] * (isHat ? 1.12 : .83)
      d[i+k] = light > 1 ? base + (255-base)*(light-1)*.86 : base*light
    }
  }
  c.putImageData(pixels, 0, 0)
  // About 16 MiB covers 20 players walking and the portraits in the lobby.
  if (cache.size >= 200) cache.delete(cache.keys().next().value)
  cache.set(key, canvas)
  return canvas
}

function flintlock(ctx, t) {
  ctx.translate(4 - Math.sin(Math.PI * t)*6, 0)
  ctx.fillStyle = '#522d36'
  ctx.fillRect(0, -6, 27, 11)
  ctx.fillRect(-2, 1, 10, 11)
  ctx.fillStyle = '#af5932'
  ctx.fillRect(0, -3, 26, 5)
  ctx.fillStyle = '#1c2847'
  ctx.fillRect(6,-10,35,10)
  ctx.fillStyle = '#9fb9ca'
  ctx.fillRect(7,-9,32,3)
  ctx.fillStyle = '#fabb43'
  ctx.fillRect(35,-11,5,12)
  ctx.fillRect(8,-13,4,8)
  ctx.fillRect(4,4,6,3)
  if (t >= .62) return
  ctx.translate(40,-5)
  ctx.scale(1-t,1-t)
  ctx.fillStyle = '#ff992a'
  ctx.fill(new Path2D('M0 0 L21 -16 L15 -5 L42 0 L14 5 L20 15 Z'))
  ctx.fillStyle = '#fff8be'
  ctx.fill(new Path2D('M0 0 L9 -7 L27 0 L10 7 Z'))
}

function cutlass(ctx, t) {
  ctx.rotate(-1.5 + t * 2.85)
  ctx.lineWidth = 7
  ctx.strokeStyle = 'rgba(255,255,223,.68)'
  ctx.beginPath()
  ctx.arc(0,0,66,-Math.min(1.65,t*4)-.2,-.25)
  ctx.stroke()
  ctx.fillStyle = '#663538'
  ctx.fillRect(-5,-4,20,8)
  ctx.fillStyle = '#ffbb31'
  ctx.fillRect(10,-12,6,22)
  ctx.fillRect(-6,4,18,6)
  ctx.fillStyle = '#6397aa'
  ctx.fill(new Path2D('M15 -7 L48 -8 L73 -20 L61 -2 L44 4 L15 4 Z'))
  ctx.fillStyle = '#f0ffff'
  ctx.fill(new Path2D('M15 -5 L48 -6 L73 -20 L57 -4 L42 0 L15 0 Z'))
}

export function drawPirate(ctx, {profile=0, color=0, x, y, height, time=0, pose='idle', angle=0, progress, moving=false}) {
  if (!crew?.naturalWidth) return
  const walking = pose === 'walk' || (pose === 'fire' && moving)
  const armed = pose === 'fire' || pose === 'sword'
  const side = walking || armed
  const phase = progress ?? (time * 2) % 1
  const frame = walking ? 1 + Math.floor(time*11)%6 : armed ? 1 : pose==='salute' ? 13 + Math.floor(time*7)%6 : 0
  // Feet in the three-quarter walking poses project slightly higher than in idle.
  const scale = height / ([112,96,100,106,105,107,86,88,103,96,97,102][profile] - (side ? 6 : 0))
  const flip = Math.cos(angle) < 0
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(flip ? -scale : scale, scale)
  if (!side) ctx.scale(1,1+Math.sin(time*3+profile)*.009)
  const dy = side ? -117 : -124
  if (color) ctx.drawImage(tintedFrame(profile,color,frame),-72,dy)
  else ctx.drawImage(crew,frame*FRAME,profile*FRAME,FRAME,FRAME,-72,dy,FRAME,FRAME)
  if (armed) {
    ctx.translate(22,-36)
    ctx.rotate(flip ? Math.PI-angle : angle)
    if (pose==='fire') flintlock(ctx, phase)
    else cutlass(ctx, phase)
  }
  ctx.restore()
}
