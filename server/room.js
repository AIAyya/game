import { randomUUID } from 'node:crypto'
import {
  clearInput, cookieSpawn, interact, seatAroundFire, setInput, simulate,
  spawnBoss, spawnEnemy, spawnPlayer, targetHealth
} from './simulation.js'

const LIMIT = 20
const RESERVATION = 90
const STAGES = ['lobby', 'practice', 'battle', 'boss', 'awards', 'mic', 'goals', 'finale']
const COMBAT = new Set(['practice', 'battle', 'boss'])
const DURATIONS = { intro: 2, fight: 20, result: 4, summary: 12 }

function requireThat(ok, message) {
  if (!ok) throw new Error(message)
}

function clean(value, maxLength) {
  requireThat(typeof value === 'string', 'Нужен текст.')
  const text = value.trim()
  requireThat(text.length <= maxLength, `Максимальная длина — ${maxLength} символов.`)
  return text
}

function choice(value, length) {
  requireThat(Number.isInteger(value) && value >= 0 && value < length, 'Проверьте выбранный вариант.')
  return value
}

// Whitelist fields shared with other players. The import may have private metadata.
function pirateCard({ id, name, nick, team, profile, color }) {
  return { id, name: name.trim(), nick: (nick ?? '').trim(), team, profile, color }
}

function fields({ title = '', body = '', thanks = '' } = {}) {
  return { title: clean(title, 120), body: clean(body, 2000), thanks: clean(thanks, 1000) }
}

export class Room {
  constructor(content, saved = null) {
    this.content = content
    this.crew = saved ? structuredClone(saved.crew) : content.crew.map(pirateCard)
    this.connections = new Map()
    this.captains = 0
    this.seats = new Map()
    this.revision = 0
    this.paused = Boolean(saved)
    this.requests = new Set(saved?.requests)
    this.stage = saved?.stage ?? 'lobby'
    this.wave = saved?.wave ?? 0
    this.journal = structuredClone(saved?.journal ?? [])
    this.note = saved?.note ?? false
    this.override = saved?.override ?? null
    this.shooters = saved?.shooters ?? 0
    this.hands = []
    this.speaker = null
    this.awards = new Map(Object.entries(saved?.awards ?? content.awards ?? {}).map(
      ([id, draft]) => [id, fields(draft)]
    ))
    this.shown = new Set(saved?.shown)
    this.award = saved?.award ?? null
    this.goals = [...(saved?.goals ?? content.goals ?? [])]
    this.revealed = saved?.revealed ?? 0
    this.enemies = []
    this.bullets = []
    this.barrelHit = 0
    this.boss = this.stage === 'boss' ? spawnBoss(!this.note) : null
    this.phase = 'intro'
    this.remaining = 0
    if (this.stage === 'battle') {
      // Checkpoint the wave boundary, never a partial combat simulation.
      if (saved.phase === 'summary' || saved.phase === 'result') {
        this.setPhase(saved.phase)
      } else {
        this.announce(this.shooters)
      }
    }
  }

  get gathering() {
    return ['awards', 'mic', 'goals', 'finale'].includes(this.stage)
  }

  get players() {
    return [...this.seats.values()].filter(s => s.remaining === null).map(s => s.player)
  }

  connect(session, admin = false) {
    this.connections.set(session, (this.connections.get(session) ?? 0) + 1)
    if (admin) this.captains++
    const seat = this.seats.get(session)
    if (seat) {
      seat.remaining = null
      if (this.gathering) seatAroundFire(this.players)
    }
  }

  disconnect(session, admin = false) {
    const count = this.connections.get(session)
    if (!count) return
    if (admin && --this.captains === 0) this.pause()
    if (count > 1) {
      this.connections.set(session, count - 1)
      return
    }
    this.connections.delete(session)
    this.vacate(session, true)
  }

  join(session, msg) {
    const current = this.seats.get(session)
    if (current) {
      // The first acknowledgement may have been lost. The original slot is still held.
      if ((msg.type === 'create' && current.created) || current.id === msg.id) return
      throw new Error('Сначала освободите своего пирата.')
    }
    requireThat(this.stage !== 'finale', 'Встреча уже завершена.')
    requireThat(this.seats.size < LIMIT, 'Все 20 мест заняты или на брони.')
    const created = msg.type === 'create'
    let card
    if (created) {
      const team = choice(msg.team, 2)
      const name = clean(msg.name, 40)
      const nick = clean(msg.nick ?? '', 40)
      requireThat(name, 'Укажите имя пирата.')
      if (msg.confirm !== true && this.crew.some(c => (c.teams ?? [c.team]).includes(team) && c.name === name && c.nick === nick)) {
        throw new Error('Такой пират уже есть. Выберите его или подтвердите «Мы тёзки».')
      }
      card = { id: randomUUID(), team, name, nick }
    } else {
      card = this.crew.find(c => c.id === msg.id)
      requireThat(card, 'Такого пирата нет в экипаже.')
      requireThat(![...this.seats.values()].some(s => s.id === card.id), 'Этот пират уже занят.')
    }
    const profile = choice(msg.profile ?? card.profile, 12)
    const color = choice(msg.color ?? card.color, 6)
    Object.assign(card, { profile, color })
    if (created) this.crew.push(card)
    const taken = new Set([...this.seats.values()].map(s => s.slot))
    let slot = 0
    while (taken.has(slot)) slot++
    const seat = { id: card.id, created, remaining: null, slot, player: spawnPlayer(card.id, slot) }
    this.seats.set(session, seat)
    if (this.gathering) seatAroundFire(this.players)
    this.revision++
  }

  vacate(session, hold = false) {
    const seat = this.seats.get(session)
    if (!seat) return
    const { id, player } = seat
    clearInput(player)
    if (hold) seat.remaining = RESERVATION
    else this.seats.delete(session)
    if (this.boss?.carrier === id) this.dropCookie()
    this.hands = this.hands.filter(hand => hand !== id)
    if (this.speaker === id) this.speaker = null
    if (this.gathering) seatAroundFire(this.players)
    if (!this.players.length && COMBAT.has(this.stage)) this.pause()
  }

  dropCookie() {
    this.boss.carrier = null
    this.boss.cookie = cookieSpawn()
  }

  pause() {
    if (this.paused) return
    this.paused = true
    for (const p of this.players) clearInput(p)
    this.revision++
  }

  command(session, msg, admin = false) {
    if (msg.type === 'admin') {
      requireThat(admin, 'Только капитан может управлять встречей.')
      const key = msg.requestId
      requireThat(typeof key === 'string' && key.length > 0 && key.length <= 128, 'Укажите номер команды.')
      if (this.requests.has(key)) return
      this.direct(msg)
      this.requests.add(key)
      if (this.requests.size > 256) this.requests.delete(this.requests.values().next().value)
      this.revision++
      return
    }
    if (msg.type === 'join' || msg.type === 'create') return this.join(session, msg)
    if (msg.type === 'leave') return this.vacate(session)
    const seat = this.seats.get(session)
    if (!seat || seat.remaining !== null || this.paused) return
    const p = seat.player
    if (msg.type === 'input' && !this.gathering) setInput(p, msg)
    if (msg.type === 'interact') interact(p, this.boss)
    if (msg.type === 'hand' && this.stage === 'mic' && this.speaker !== p.id) {
      if (this.hands.includes(p.id)) this.hands = this.hands.filter(id => id !== p.id)
      else this.hands.push(p.id)
    }
  }

  card(id) {
    const card = this.crew.find(c => c.id === id)
    requireThat(card, 'Пират не найден.')
    return card
  }

  merge(id, otherId) {
    requireThat(this.stage === 'lobby' && !this.journal.length && !this.shown.size,
      'Объединить пиратов можно только до начала встречи.')
    const card = this.card(id)
    const other = this.card(otherId)
    requireThat(id !== otherId && card.team !== other.team, 'Выберите двух пиратов из разных команд.')
    requireThat(![...this.seats.values()].some(s => s.id === otherId || s.id === id),
      'Сначала освободите обоих пиратов.')
    requireThat(!(this.awards.has(otherId) && this.awards.has(id)),
      'У обоих есть черновик. Сначала объедините тексты в одной карточке.')
    if (this.awards.has(otherId)) this.awards.set(id, this.awards.get(otherId))
    this.awards.delete(otherId)
    card.teams = [card.team, other.team]
    this.crew = this.crew.filter(c => c.id !== otherId)
  }

  direct(msg) {
    const { action, id } = msg
    switch (action) {
      case 'stage':
        requireThat(STAGES.includes(msg.stage), 'Нет такого этапа.')
        this.enter(msg.stage)
        break
      case 'pause':
        if (!this.paused) return this.pause()
        if (COMBAT.has(this.stage)) requireThat(this.players.length, 'Ждём игроков.')
        if (this.stage === 'battle' && this.phase === 'intro') {
          requireThat(this.shooters, 'Нужна пристрелка или число стрелков.')
        }
        this.paused = false
        break
      case 'next':
        this.next()
        break
      case 'repeat':
        if (this.stage === 'battle') {
          this.announce(this.override ?? (this.shooters || this.players.length))
        } else this.enter(this.stage)
        break
      case 'shooters':
        this.override = choice(msg.count, LIMIT + 1) || null
        if (this.stage === 'battle' && this.phase === 'intro') {
          this.announce(this.estimate())
        }
        break
      case 'free':
        for (const [session, seat] of this.seats) {
          if (seat.id === id) this.vacate(session)
        }
        break
      case 'merge':
        this.merge(id, msg.otherId)
        break
      case 'hint':
        requireThat(this.boss, 'Босс ещё не появился.')
        this.boss.hint = true
        break
      case 'resetCookie':
        requireThat(this.boss && !this.boss.tame, 'Кракен сейчас не ждёт угощение.')
        this.dropCookie()
        break
      case 'saveAward': {
        this.card(id)
        const draft = fields(msg)
        if (draft.title || draft.body || draft.thanks) this.awards.set(id, draft)
        else this.awards.delete(id)
        break
      }
      case 'showAward':
        requireThat(this.stage === 'awards', 'Сначала откройте награждение.')
        this.card(id)
        this.award = { id, ...fields(msg.oral === true ? undefined : this.awards.get(id)) }
        this.shown.add(id)
        break
      case 'speak':
        requireThat(this.stage === 'mic', 'Сначала откройте свободный микрофон.')
        requireThat(id === null || this.players.some(p => p.id === id), 'Этот пират не на связи.')
        this.speaker = id
        this.hands = this.hands.filter(hand => hand !== id)
        break
      case 'saveGoals': {
        requireThat(Array.isArray(msg.goals) && msg.goals.length <= 50, 'Нужно не больше 50 целей.')
        const goals = msg.goals.map(g => clean(g, 240)).filter(Boolean)
        requireThat(this.goals.slice(0, this.revealed).every((g, i) => g === goals[i]),
          'Сохраните уже объявленные цели в начале списка.')
        this.goals = goals
        break
      }
      case 'reveal':
        requireThat(this.stage === 'goals', 'Сначала откройте общий курс.')
        requireThat(this.revealed < this.goals.length, 'Все цели уже открыты.')
        this.revealed++
        break
      default:
        throw new Error('Неизвестная команда капитана.')
    }
  }

  enter(stage, fromPractice = false) {
    const starters = fromPractice ? this.estimate() : this.override ?? this.players.length
    this.stage = stage
    this.phase = 'intro'
    this.remaining = 0
    this.enemies = []
    this.bullets = []
    this.boss = stage === 'boss' ? spawnBoss(!this.note) : null
    this.barrelHit = 0
    this.hands = []
    this.speaker = null
    this.award = null
    this.paused = COMBAT.has(stage) && this.players.length === 0
    for (const seat of this.seats.values()) {
      seat.player = spawnPlayer(seat.id, seat.slot)
    }
    if (this.gathering) seatAroundFire(this.players)
    if (stage === 'battle') {
      if (!fromPractice) this.wave = 0
      this.announce(starters)
    }
    if (stage === 'lobby') this.wave = 0
    this.revision++
  }

  estimate() {
    return this.override ?? this.players.filter(p => p.shots >= 2).length
  }

  setPhase(phase) {
    this.phase = phase
    this.remaining = DURATIONS[phase]
    this.bullets = []
    this.revision++
  }

  announce(shooters) {
    this.shooters = shooters
    this.enemies = shooters ? this.content.waves[this.wave].targets.map(
      (name, lane) => spawnEnemy(name, lane, this.wave, targetHealth(shooters))
    ) : []
    this.setPhase('intro')
    if (!shooters || !this.players.length) this.pause()
  }

  record(missing) {
    const results = [0, 1, 2].map(i => this.enemies[i]?.hp === 0 ? 'won' : missing)
    const row = { wave: this.wave, results }
    const index = this.journal.findIndex(r => r.wave === this.wave)
    if (index >= 0) this.journal[index] = row
    else this.journal.push(row)
    this.enemies = []
  }

  next() {
    if (this.stage !== 'battle') {
      if (this.stage === 'finale') return
      this.enter(STAGES[STAGES.indexOf(this.stage) + 1], this.stage === 'practice')
      return
    }
    if (this.phase === 'fight' || this.phase === 'intro') this.record('skipped')
    if (this.phase !== 'summary' && this.wave % 4 === 3) {
      this.setPhase('summary')
    } else if (this.wave === this.content.waves.length - 1) {
      this.enter('boss')
    } else {
      this.wave++
      this.announce(this.estimate())
    }
  }

  advancePhase() {
    switch (this.phase) {
      case 'intro':
        for (const p of this.players) p.shots = 0
        this.setPhase('fight')
        break
      case 'fight':
        this.record('escaped')
        this.setPhase('result')
        break
      default:
        this.next()
    }
  }

  tick(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return
    for (const [session, seat] of this.seats) {
      if (seat.remaining !== null && (seat.remaining -= dt) <= 1e-8) this.seats.delete(session)
    }
    const players = this.players
    while (dt > 1e-8 && players.length && !this.paused && !this.gathering) {
      const step = Math.min(0.05, dt, this.stage === 'battle' ? this.remaining : Infinity)
      simulate(this, players, step)
      if (this.stage === 'battle') {
        this.remaining -= step
        const cleared = this.phase === 'fight' && this.enemies.every(e => !e.hp)
        if (this.remaining < 1e-8 || cleared) this.advancePhase()
      }
      dt -= step
    }
  }

  snapshot() {
    return structuredClone({
      crew: this.crew, stage: this.stage, wave: this.wave, phase: this.phase, shooters: this.shooters,
      journal: this.journal, note: this.note, override: this.override,
      awards: Object.fromEntries(this.awards), shown: [...this.shown], award: this.award,
      goals: this.goals, revealed: this.revealed, requests: [...this.requests]
    })
  }

  view(session, admin = false) {
    const status = new Map()
    for (const seat of this.seats.values()) status.set(seat.id, seat.remaining === null ? 'online' : 'held')
    const boss = this.boss
    return {
      me: this.seats.get(session)?.id ?? null,
      stage: this.stage, paused: this.paused,
      crew: this.crew.map(c => ({ ...c, status: status.get(c.id) ?? 'free' })),
      players: this.players.map(({ id, x, y, angle, moving, firing, hurtTime }) =>
        ({ id, x, y, angle, moving, firing, hurt: hurtTime > 0 })),
      bullets: this.bullets.map(({ x, y }) => ({ x, y })),
      enemies: this.enemies.map(({ id, x, y, hp, maxHp, name, hitTime, satellites }) =>
        ({ id, x, y, hp, maxHp, name, satellites, hit: hitTime > 0 })),
      wave: this.wave, phase: this.phase, remaining: this.remaining,
      shooters: this.stage === 'practice' ? this.estimate() : this.shooters,
      journal: this.journal, note: this.note, barrelHit: this.barrelHit > 0,
      boss: boss && {
        x: boss.x, y: boss.y, tame: boss.tame, death: boss.death, hit: boss.hitTime > 0,
        striker: boss.striker, carrier: boss.carrier, cookie: boss.cookie, hint: boss.hint, note: boss.note,
        strikeReady: boss.tame && !boss.death && !boss.strikeDelay
      },
      award: this.award, authors: [...this.shown], hands: this.hands, speaker: this.speaker,
      goals: this.goals.slice(0, this.revealed),
      admin: admin ? {
        goals: this.goals, awards: Object.fromEntries(this.awards), shown: [...this.shown], override: this.override
      } : null
    }
  }
}
