import test from 'node:test'
import assert from 'node:assert/strict'
import { once, on } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { WebSocket } from 'ws'
import { createGame } from '../server/index.js'
import { loadContent } from '../server/content.js'

const invite = randomUUID()
const adminKey = randomUUID()

async function start(t, db, content) {
  const game = createGame({ invite, adminKey, db, content })
  let closing
  const stop = () => closing ??= game.close()
  t.after(stop)
  const port = await game.listen(0, '127.0.0.1')
  return { host: '127.0.0.1:' + port, stop }
}

async function client({ host }) {
  const socket = new WebSocket('ws://' + host + '/room', { origin: 'http://' + host })
  const stream = on(socket, 'message', { signal: AbortSignal.timeout(5000), close: ['close'] })
  await once(socket, 'open')
  const state = {}
  const send = msg => socket.send(JSON.stringify(msg))
  async function next(type) {
    for (;;) {
      const { value, done } = await stream.next()
      assert(!done, 'Connection closed waiting for ' + type)
      const msg = JSON.parse(value[0].toString())
      if (msg.type === 'frame' || msg.type === 'state') Object.assign(state, msg)
      if (msg.type === type) return msg
      assert.equal(msg.type, 'frame', 'Unexpected message while waiting for ' + type)
    }
  }
  async function login(key, token, type = 'hello') {
    send({ type, key, token })
    const welcome = await next('welcome')
    await next('state')
    return welcome
  }
  async function captain(action, fields = {}) {
    const requestId = randomUUID()
    send({ type: 'admin', action, requestId, ...fields })
    assert.equal((await next('ack')).requestId, requestId)
  }
  async function close() {
    socket.close()
    await once(socket, 'close')
  }
  return { state, send, next, login, captain, close }
}

test('journal sends named work and approved keys but no private source fields or captain notes', async t => {
  const base=loadContent()
  const first={ title:'Пробный выход', targets:['Дельфин','Чайка','Маяк'],
    initiatives:['Помощь дельфинам','Учёт птиц','Освещение порта'],
    epics:[[{title:'Учёт популяции',key:'SEA-123',owner:'private'}],[{title:'Пролёт'}],[{title:'Прожектор'}]],
    internal:'private',tip:'Вопрос ведущему' }
  const content=loadContent(null,{waves:[first,...base.waves.slice(1)]})
  const server=await start(t,':memory:',content)
  const player=await client(server)
  const wave=(await player.login(invite)).content.waves[0]
  assert.deepEqual(wave.initiatives,first.initiatives)
  assert.deepEqual(wave.epics[0],[{title:'Учёт популяции',key:'SEA-123'}])
  assert.equal(wave.tip,undefined)
  assert.equal(wave.internal,undefined)
  const host=await client(server)
  const captain=(await host.login(adminKey)).content.waves[0]
  assert.deepEqual(captain,{...wave,tip:first.tip})
})

test('closed meeting keeps the roster and control panel behind separate permissions', async t => {
  const server = await start(t)
  const user = await client(server)
  user.send({ type: 'hello' })
  const locked = await user.next('locked')
  assert.deepEqual(Object.keys(locked).sort(), ['message', 'type'])
  const welcome = await user.login(invite)
  assert.equal(welcome.admin, false)
  assert.equal(welcome.content.waves[0].tip, undefined)
  assert.equal(user.state.admin, null)
  const id = user.state.crew[0].id
  user.send({ type: 'join', id, profile: 0, color: 2 })
  await user.next('ack')
  user.send({ type: 'admin', action: 'next', requestId: randomUUID() })
  await user.next('error')
  const upgraded = await user.login(adminKey, undefined, 'auth')
  assert.equal(user.state.me, id)
  assert.equal(upgraded.admin, true)
  assert.equal(user.state.stage, 'lobby')
  assert(upgraded.content.waves[0].tip)
  await user.captain('saveAward', { id, title: 'Private draft' })
  const viewer = await client(server)
  await viewer.login(invite)
  assert(!JSON.stringify(viewer.state).includes('Private draft'))
  await user.captain('next')
  await viewer.next('frame')
  assert.equal(viewer.state.stage, 'practice')
  await user.close()
  while (!viewer.state.paused) await viewer.next('frame')
  assert.equal(viewer.state.crew[0].status, 'held')
  const back = await client(server)
  await back.login(invite, welcome.token)
  assert.equal(back.state.me, id)
  assert.equal(back.state.crew[0].status, 'online')
  assert.equal(back.state.admin, null)
  assert(back.state.paused)
})

test('asset endpoint serves public pages but no meeting, source or database files', async t => {
  const { host } = await start(t)
  const get = path => fetch('http://' + host + path)
  const home = await get('/')
  assert.equal(home.status, 200)
  assert.match(home.headers.get('content-type'), /text\/html/)
  assert.equal(await (await get('/healthz')).text(), 'ok')
  for (const path of ['/private/room.sqlite', '/private/meeting.json', '/server/index.js', '/package.json', '/.env']) {
    assert.equal((await get(path)).status, 404, path)
  }
})

test('upgrading default Bay outfits keeps an existing meeting and its chosen costumes', async t => {
  const dir=await mkdtemp(join(tmpdir(),'pirate-bay-'))
  const db=join(dir,'meeting.sqlite')
  try {
    const data=loadContent({teams:[
      {name:'Запад',crew:[{name:'Дима',nick:'Гром',id:'p3'},{name:'Лена',nick:'Риф',id:'p2'}]},
      {name:'Восток',crew:[{name:'Федя',nick:'Штиль',id:'p1'}]}
    ]})
    const previous=structuredClone(data)
    previous.crew.forEach((card,i)=>{card.profile=[0,1,6][i]})
    const first=await start(t,db,previous)
    const captain=await client(first)
    await captain.login(adminKey)
    const id=data.crew[0].id
    captain.send({type:'join',id,profile:11,color:3})
    await captain.next('ack')
    await captain.captain('saveGoals',{goals:['Дойти до рифа']})
    await first.stop()
    const second=await start(t,db,data)
    const restored=await client(second)
    await restored.login(adminKey)
    assert.deepEqual(restored.state.admin.goals,['Дойти до рифа'])
    assert.equal(restored.state.crew[0].profile,11)
    assert.equal(restored.state.crew[0].color,3)
    await second.stop()
  } finally {
    await rm(dir,{recursive:true,force:true})
  }
})

test('SQLite checkpoint restores the published award, private goals and new pirate without reconnecting old sessions', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'pirate-test-'))
  const db = join(dir, 'meeting.sqlite')
  try {
    const first = await start(t, db)
    const author = await client(first)
    const welcome = await author.login(adminKey)
    author.send({ type: 'create', team: 0, profile: 11, color: 4, name: 'Пират-исследователь' })
    await author.next('ack')
    const id = author.state.me
    assert(id)
    await author.captain('stage', { stage: 'awards' })
    await author.captain('saveAward', { id, title: 'Сокровище' })
    await author.captain('showAward', { id })
    await author.captain('saveGoals', { goals: ['Новый курс'] })
    await first.stop()
    const second = await start(t, db)
    const viewer = await client(second)
    await viewer.login(invite, welcome.token)
    assert.equal(viewer.state.me, null)
    assert.equal(viewer.state.stage, 'awards')
    assert(viewer.state.paused)
    assert.equal(viewer.state.award.id, id)
    assert.equal(viewer.state.award.title, 'Сокровище')
    assert.deepEqual(viewer.state.authors, [id])
    assert.equal(viewer.state.crew.find(c => c.id === id).color, 4)
    assert.deepEqual(viewer.state.goals, [])
    await viewer.login(adminKey, undefined, 'auth')
    assert.deepEqual(viewer.state.admin.goals, ['Новый курс'])
    await second.stop()
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
