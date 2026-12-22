const DAMAGE = 10
const SHOT_INTERVAL = 0.5

// Equal shares of the expected damage in a ten-second volley, in whole hits.
export function targetHealth(shooters, targets = 3) {
  const shots = shooters * 10 / SHOT_INTERVAL
  return DAMAGE * Math.max(1, Math.round(shots * 0.6 / targets))
}

const SPEED = 235
const SHOT_SPEED = 850
const LANES = [425, 720, 1015]
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

export const cookieSpawn = () => ({ x: 302, y: 457 })
export const spawnBoss = note => ({
  x: 720, y: 388, tame: false, carrier: null, cookie: cookieSpawn(), hint: false,
  note, death: 0, hitTime: 0, strikeDelay: 0
})

export function spawnEnemy(name, lane, wave, maxHp) {
  return {
    id: wave * 3 + lane, x: LANES[lane], y: 235, hp: maxHp, maxHp, name,
    hitTime: 0, satellites: wave === 15 && lane === 2
  }
}

export function spawnPlayer(id, slot) {
  return {
    id, x: 720 + (((slot * 3 + 3) % 7) - 3) * 124, y: [607, 520, 694][Math.floor(slot / 7)],
    angle: -Math.PI / 2, moving: false, firing: false, hurtTime: 0,
    cooldown: 0, shots: 0, input: null
  }
}

export function seatAroundFire(players) {
  players.forEach((p, i) => {
    const angle = 2 * Math.PI * i / players.length + Math.PI / 2
    p.x = Math.round(720 + 345 * Math.cos(angle))
    p.y = Math.round(510 + 155 * Math.sin(angle))
    p.angle = angle + Math.PI
  })
}

export function clearInput(p) {
  p.input = null
  p.moving = p.firing = false
}

export function setInput(p, { dx, dy, angle, fire }) {
  if (![dx, dy, angle].every(Number.isFinite)) return
  const factor = Math.max(1, Math.hypot(dx, dy))
  p.input = { dx: dx / factor, dy: dy / factor, angle: angle % (2 * Math.PI), fire: fire === true, ttl: 0.5 }
}

export function interact(p, boss) {
  if (!boss || boss.death) return
  if (boss.cookie && distance(p, boss.cookie) <= 95) {
    boss.cookie = null
    boss.carrier = p.id
  } else if (distance(p, boss) <= 165) {
    if (boss.carrier === p.id) {
      boss.carrier = null
      boss.tame = true
      boss.strikeDelay = 0.6
    } else if (boss.tame && !boss.strikeDelay) {
      boss.striker = p.id
      boss.death = 0.001 // Keep zero for a living boss.
    }
  }
}

function moveAndShoot(p, room, dt) {
  p.hurtTime = Math.max(0, p.hurtTime - dt)
  const input = p.input
  const combat = (room.stage === 'battle' && room.phase === 'fight') ||
    room.stage === 'practice' || (room.stage === 'boss' && !room.boss.death)
  p.firing = Boolean(combat && input?.fire)
  p.moving = Boolean(input && (input.dx || input.dy))
  if (input) {
    p.x = clamp(p.x + input.dx * SPEED * dt, 265, 1175)
    p.y = clamp(p.y + input.dy * SPEED * dt, 305, 705)
    p.angle = input.angle
    input.ttl -= dt
    if (input.ttl < 1e-8) p.input = null
  }
  if (p.firing && p.cooldown < 1e-8) {
    p.cooldown = SHOT_INTERVAL
    p.shots++
    room.bullets.push({
      x: p.x, y: p.y, vx: SHOT_SPEED * Math.cos(p.angle), vy: SHOT_SPEED * Math.sin(p.angle)
    })
  }
  p.cooldown = Math.max(0, p.cooldown - dt)
}

function strike(players, source, radius) {
  for (const p of players) {
    if (distance(p, source) < radius) p.hurtTime = 0.32
  }
}

function touching(b, e) {
  if (distance(b, e) <= 56) return true
  return e.satellites && Math.hypot(Math.abs(b.x - e.x) - 67, b.y - e.y - 20) <= 28
}

function advanceShot(b, room, dt) {
  b.x += dt * b.vx
  b.y += dt * b.vy
  const { enemies, boss } = room
  if (b.x < 130 || b.x > 1310 || b.y < 115 || b.y > 785) return false
  if (room.stage === 'practice' && Math.hypot(b.x - 720, b.y - 395) < 44) {
    room.barrelHit = 0.18
    return false
  }
  if (boss && !b.reflected && distance(b, boss) <= 110) {
    b.reflected = true
    b.vx *= -1
    b.vy *= -1
    boss.hitTime = 0.15
  }
  for (const e of enemies) {
    if (!e.hp || !touching(b, e)) continue
    e.hp = Math.max(0, e.hp - DAMAGE * (room.remaining <= 5 + 1e-8 ? 2 : 1))
    e.hitTime = 0.14
    if (e.hp === 0 && e.id === 9) room.note = true
    return false // Never hit both a parent and one of its satellites.
  }
  return true
}

// Fixed substeps at most 50 ms keep projectiles within a target's diameter.
export function simulate(room, players, dt) {
  room.barrelHit = Math.max(0, room.barrelHit - dt)
  for (const p of players) moveAndShoot(p, room, dt)
  if (room.phase === 'fight' && room.stage === 'battle') {
    for (const e of room.enemies) {
      if (!e.hp) continue
      e.hitTime = Math.max(0, e.hitTime - dt)
      e.y = Math.min(545, e.y + 39 * dt)
      if (e.y === 545) {
        e.attack = (e.attack ?? 0) - dt
        if (e.attack <= 0) {
          strike(players, e, 170)
          e.attack = 1.65
        }
      }
    }
  }
  const boss = room.boss
  if (boss) {
    boss.hitTime = Math.max(0, boss.hitTime - dt)
    boss.strikeDelay = Math.max(0, boss.strikeDelay - dt)
    if (boss.death) boss.death = Math.min(1, boss.death + dt / 2)
    if (!boss.tame) {
      boss.attack = (boss.attack ?? 1.5) - dt
      if (boss.attack <= 0) {
        strike(players, boss, 230)
        boss.attack = 1.5
      }
    }
  }
  room.bullets = room.bullets.filter(b => advanceShot(b, room, dt))
}
