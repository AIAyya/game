import test from 'node:test'
import assert from 'node:assert/strict'
import { targetHealth } from '../server/simulation.js'

test('health budget covers ten seconds at 60% accuracy and rounds to a full hit', () => {
  for (const [players, hp] of [[12, 480], [16, 640], [20, 800]]) {
    assert.equal(targetHealth(players), hp)
  }
  assert.equal(targetHealth(20, 1), 2400)
  assert.equal(targetHealth(4, 7), 70)
  assert.equal(targetHealth(1, 100), 10)
})

import { Room } from '../server/room.js'

const actor = i => ({
  id: 'hero' + i, team: i % 2, name: 'Пират ' + i,
  nick: 'Краб ' + i, profile: i % 12, color: i % 6
})

function example() {
  return {
    teams: ['Синие', 'Красные'],
    crew: Array.from({ length: 16 }, (_, i) => actor(i)),
    waves: Array.from({ length: 16 }, (_, i) => ({
      title: 'Волна ' + i, targets: ['Кошка', 'Мышка', 'Щука'], tip: 'Подсказка ведущему'
    })),
    goals: ['Первая цель', 'Вторая цель'],
    awards: { hero0: { title: 'Титул', body: 'Сюрприз', thanks: 'Спасибо' } }
  }
}

function join(room, i) {
  const { id, profile, color } = actor(i)
  const session = 'connection' + i
  room.connect(session, false)
  room.command(session, { type: 'join', id, profile, color })
  return session
}

const creator = { type: 'create', team: 0, name: ' Новичок ', nick: '', profile: 11, color: 5 }
const publicData = room => JSON.stringify(room.view('observer', false))

test('captain actions and private data stay out of player sessions and session keys stay out of saves', () => {
  const room = new Room(example())
  const session = join(room, 0)
  assert.throws(() => room.command(session, { type: 'admin', action: 'next', requestId: '1' }))
  assert.doesNotMatch(publicData(room), /connection0|Сюрприз|Первая цель|Подсказка ведущему/)
  assert.doesNotMatch(JSON.stringify(room.snapshot()), /connection0/)
})

test('joining is exclusive and malformed appearance or missing name never creates a pirate', () => {
  const room = new Room(example())
  join(room, 0)
  room.connect('other', false)
  const choice = { type: 'join', id: 'hero0', profile: 11, color: 5 }
  assert.throws(() => room.command('other', choice))
  for (const bad of [{ name: '  ' }, { name: 7 }, { profile: 12 }, { color: -1 }, { team: 2 }]) {
    assert.throws(() => room.command('other', { ...creator, ...bad }))
  }
  assert.doesNotMatch(publicData(room), /Новичок/)
})

function admin(room, action, attrs = {}) {
  room.command('captain', { type: 'admin', action, requestId: String(++admin.seq), ...attrs }, true)
}
admin.seq = 0

const go = (r, stage) => admin(r, 'stage', { stage })
const view = room => room.view('observer', false)
const input = (r, session, opts) => r.command(session, { type: 'input', dx: 0, dy: 0, angle: -Math.PI / 2, fire: false, ...opts })

test('atomic last seat, idempotent create, and more crew cards than connections', () => {
  const room = new Room(example())
  for (let i = 0; i < 16; i++) join(room, i)
  for (let i = 0; i < 4; i++) {
    room.connect('new' + i)
    room.command('new' + i, { ...creator, confirm: i > 0 })
    room.command('new' + i, creator)
  }
  assert.equal(view(room).players.length, 20)
  room.disconnect('new3')
  assert.equal(view(room).crew.at(-1).status, 'held')
  room.connect('extra')
  assert.throws(() => room.command('extra', { ...creator, name: 'Лишний' }), /20/)
  assert.equal(view(room).crew.length, 20)
  room.tick(90)
  assert.throws(() => room.command('extra', creator), /тёзки/)
  room.command('extra', { ...creator, confirm: true })
  assert.equal(view(room).crew.length, 21)
  assert.equal(view(room).players.length, 20)
  assert.equal(view(room).crew.at(-1).name, 'Новичок')
})

test('reconnect before and after the 90 s grace period as well as manual release', () => {
  const room = new Room(example())
  const session = join(room, 1)
  room.disconnect(session)
  room.tick(40)
  room.connect(session)
  assert.equal(room.view(session).me, 'hero1')
  room.disconnect(session)
  room.tick(90.1)
  room.connect(session)
  assert.equal(room.view(session).me, null)
  room.command(session, { type: 'join', id: 'hero1', color: 4, profile: 5 })
  admin(room, 'free', { id: 'hero1' })
  assert.equal(room.view(session).me, null)
  assert.equal(view(room).crew[1].color, 4)
})

test('two sessions cannot select two aliases of one captain-confirmed member', () => {
  const room = new Room(example())
  admin(room, 'merge', { id: 'hero0', otherId: 'hero1' })
  assert.equal(view(room).crew.length, 15)
  assert.deepEqual(view(room).crew[0].teams, [0, 1])
  join(room, 0)
  assert.throws(() => join(room, 1))
})

test('movement is normalized, controls expire, and captain disconnect stops the clock', () => {
  const room = new Room(example())
  room.connect('captain', true)
  const session = join(room, 0)
  go(room, 'practice')
  const before = view(room).players[0]
  input(room, session, { dx: 5, dy: -5, fire: true })
  room.tick(.45)
  const moved = view(room).players[0]
  assert(moved.x > before.x && moved.y < before.y)
  assert(moved.firing)
  assert(view(room).bullets.length <= 1)
  room.tick(.1)
  const stopped = view(room).players[0]
  assert.equal(stopped.moving, false)
  room.tick(.5)
  assert.equal(view(room).players[0].x, stopped.x)
  room.disconnect('captain', true)
  assert(view(room).paused)
  const snapshot = publicData(room)
  room.tick(50)
  assert.equal(publicData(room), snapshot)
})

test('16 of 20 shooters are active. Rejoining and changing the override only affect the next group', () => {
  const room = new Room(example())
  for (let i = 0; i < 16; i++) join(room, i)
  for (let i = 16; i < 20; i++) {
    room.connect('connection' + i)
    room.command('connection' + i, { ...creator, name: String(i) })
  }
  go(room, 'practice')
  const volley = count => {
    for (let i = 0; i < count; i++) input(room, 'connection' + i, { fire: true })
    room.tick(.5)
  }
  volley(20)
  volley(16)
  assert.equal(view(room).shooters, 16)
  admin(room, 'next')
  room.tick(2)
  assert.deepEqual(view(room).enemies.map(e => e.hp), [640, 640, 640])
  room.disconnect('connection0')
  room.connect('connection0')
  volley(20)
  volley(20)
  assert.equal(view(room).players.length, 20)
  assert.equal(view(room).enemies[1].maxHp, 640)
  admin(room, 'next')
  assert.equal(view(room).enemies[1].maxHp, 800)
  room.tick(2)
  admin(room, 'shooters', { count: 12 })
  assert.equal(view(room).enemies[1].maxHp, 800)
  admin(room, 'next')
  assert.equal(view(room).enemies[1].maxHp, 480)
})

test('practice interrupted after one shot waits for an override or another practice', () => {
  const room = new Room(example())
  const session = join(room, 0)
  go(room, 'practice')
  input(room, session, { fire: true })
  room.tick(.2)
  admin(room, 'next')
  assert.equal(view(room).shooters, 0)
  assert.equal(view(room).paused, true)
  assert.deepEqual(view(room).enemies, [])
  assert.throws(() => admin(room, 'pause'))
  admin(room, 'shooters', { count: 3 })
  admin(room, 'pause')
  room.tick(2)
  assert.equal(view(room).enemies[0].hp, 120)
})

test('one shot removes exactly one hit, damage doubles after 15 s, and timeout is not a win', () => {
  const room = new Room(example())
  const session = join(room, 0)
  go(room, 'battle')
  room.tick(2)
  input(room, session, { fire: true })
  room.tick(.6)
  assert.equal(view(room).enemies[1].hp, 30)
  room.tick(14.4)
  input(room, session, { fire: true })
  room.tick(.6)
  assert.equal(view(room).enemies[1].hp, 10)
  admin(room, 'pause')
  room.tick(123)
  assert.equal(view(room).phase, 'fight')
  admin(room, 'pause')
  room.tick(4.4)
  assert.equal(view(room).phase, 'result')
  assert.deepEqual(view(room).journal[0].results, Array(3).fill('escaped'))
})

test('16 controlled ten-second battles, four newspaper pages and boss take 304 seconds', () => {
  const room = new Room(example())
  join(room, 0)
  admin(room, 'shooters', { count: 1 })
  go(room, 'battle')
  let elapsed = 0
  const tick = t => { room.tick(t); elapsed += t }
  for (let wave = 0; wave < 16; wave++) {
    assert.equal(view(room).wave, wave)
    tick(2)
    assert.equal(view(room).phase, 'fight')
    tick(9.95)
    // Inject a synchronized final hit for a deterministic game-clock fixture.
    for (const enemy of room.enemies) {
      enemy.hp = 10
      room.bullets.push({ x: enemy.x, y: enemy.y + 42, vx: 0, vy: -840 })
    }
    tick(.05)
    assert.equal(view(room).phase, 'result')
    assert.deepEqual(view(room).journal[wave].results, Array(3).fill('won'))
    tick(4)
    if (wave % 4 === 3) {
      assert.equal(view(room).phase, 'summary')
      tick(12)
    }
  }
  assert(Math.abs(elapsed - 304) < 1e-8)
  assert.equal(view(room).stage, 'boss')
  assert(view(room).note)
  assert.equal(view(room).boss.note, false)
})

test('skip, repeat and recovery are idempotent and preserve the last completed group', () => {
  const room = new Room(example())
  join(room, 0)
  go(room, 'battle')
  admin(room, 'shooters', { count: 1 })
  admin(room, 'next', { requestId: 'once' })
  admin(room, 'next', { requestId: 'once' })
  assert.equal(view(room).wave, 1)
  assert.deepEqual(view(room).journal, [{ wave: 0, results: Array(3).fill('skipped') }])
  room.tick(23)
  admin(room, 'repeat')
  room.tick(23)
  assert.equal(view(room).journal.length, 2)
  admin(room, 'next')
  room.tick(7)
  const restored = new Room(example(), JSON.parse(JSON.stringify(room.snapshot())))
  assert.equal(view(restored).wave, 2)
  assert.equal(view(restored).phase, 'intro')
  assert(view(restored).paused)
  assert.equal(view(restored).players.length, 0)
  assert.deepEqual(view(restored).journal, view(room).journal)
  admin(restored, 'next', { requestId: 'once' })
  assert.equal(view(restored).wave, 2)
})

test('boss reflects shots beyond ordinary timeout; a dropped cookie is unique; feeding and striking require separate actions', () => {
  const room = new Room(example())
  const a = join(room, 0)
  const b = join(room, 1)
  go(room, 'boss')
  const press = s => room.command(s, { type: 'interact' })
  assert.equal(view(room).boss.note, true)
  let reflected = false
  for (let i = 0; i < 300; i++) {
    input(room, a, { fire: true })
    room.tick(.1)
    reflected ||= view(room).bullets.some(bullet => bullet.y > view(room).players[0].y)
  }
  assert(reflected)
  assert.equal(view(room).boss.death, 0)
  assert.equal(view(room).boss.tame, false)
  const walk = (s, x, y) => {
    for (let n = 0; n < 45; n++) {
      const me = room.view(s).me
      const p = view(room).players.find(p => p.id === me)
      const dx = x - p.x
      const dy = y - p.y
      if (Math.hypot(dx, dy) < 20) {
        input(room, s, {})
        return
      }
      input(room, s, { dx, dy })
      room.tick(.1)
    }
    assert.fail('could not walk to the target')
  }
  walk(a, 320, 520)
  walk(b, 320, 520)
  press(a)
  press(b)
  assert.equal(view(room).boss.carrier, 'hero0')
  assert.equal(view(room).boss.cookie, null)
  room.disconnect(a)
  room.connect(a)
  assert.equal(view(room).boss.carrier, null)
  assert(view(room).boss.cookie)
  press(b)
  admin(room, 'resetCookie')
  assert.equal(view(room).boss.carrier, null)
  press(b)
  walk(a, 720, 470)
  press(a)
  assert.equal(view(room).boss.tame, false)
  assert.equal(view(room).boss.death, 0)
  walk(b, 720, 470)
  press(b)
  press(a)
  assert.equal(view(room).boss.tame, true)
  assert.equal(view(room).boss.carrier, null)
  assert.equal(view(room).boss.cookie, null)
  assert.throws(() => admin(room, 'resetCookie'))
  room.tick(1)
  assert.equal(view(room).boss.death, 0)
  assert.equal(view(room).boss.strikeReady, true)
  press(a)
  room.tick(.5)
  const progress = view(room).boss.death
  assert(progress > 0)
  press(b)
  assert.equal(view(room).boss.death, progress)
  room.tick(2)
  assert.equal(view(room).boss.death, 1)
})

test('award drafts are private and separate from published data; late pirates survive restarts and recoloring', () => {
  const room = new Room(example())
  go(room, 'awards')
  admin(room, 'showAward', { id: 'hero0' })
  room.connect('late')
  room.command('late', creator)
  const id = room.view('late').me
  assert.equal(view(room).award.id, 'hero0')
  const draft = { id, title: 'Победитель', body: 'Сокровище', thanks: 'Ура' }
  admin(room, 'saveAward', draft)
  assert.doesNotMatch(publicData(room), /Сокровище/)
  admin(room, 'showAward', { id, oral: true })
  assert.equal(view(room).award.id, id)
  assert.doesNotMatch(publicData(room), /Сокровище/)
  const restored = new Room(example(), JSON.parse(JSON.stringify(room.snapshot())))
  restored.connect('return')
  restored.command('return', { type: 'join', id, profile: 8, color: 2 })
  assert.equal(view(restored).crew.at(-1).color, 2)
  assert.equal(restored.view('', true).admin.awards[id].body, draft.body)
  assert.deepEqual(view(restored).authors, ['hero0', id])
  admin(restored, 'showAward', { id })
  assert.deepEqual(view(restored).award, draft)
  admin(restored, 'saveAward', { ...draft, body: 'Черновик' })
  assert.deepEqual(view(restored).award, draft)
  assert.deepEqual(view(restored).authors, ['hero0', id])
})

test('mic passes to one speaker and goals stay hidden until revealed, including after a restart', () => {
  const room = new Room(example())
  const a = join(room, 0)
  const b = join(room, 1)
  go(room, 'mic')
  const hand = s => room.command(s, { type: 'hand' })
  hand(a)
  hand(b)
  hand(a)
  assert.deepEqual(view(room).hands, ['hero1'])
  admin(room, 'speak', { id: 'hero1' })
  assert.equal(view(room).speaker, 'hero1')
  assert.deepEqual(view(room).hands, [])
  room.disconnect(b)
  assert.equal(view(room).speaker, null)
  admin(room, 'next')
  admin(room, 'reveal')
  assert.deepEqual(view(room).goals, ['Первая цель'])
  assert.doesNotMatch(publicData(room), /Вторая цель/)
  const restored = new Room(example(), room.snapshot())
  assert.deepEqual(view(restored).goals, ['Первая цель'])
  admin(restored, 'reveal')
  assert.deepEqual(view(restored).goals, example().goals)
  admin(restored, 'next')
  assert.equal(view(restored).stage, 'finale')
  const empty = new Room(example())
  admin(empty, 'saveGoals', { goals: [] })
  go(empty, 'goals')
  admin(empty, 'next')
  assert.equal(view(empty).stage, 'finale')
  assert.deepEqual(view(empty).goals, [])
})
