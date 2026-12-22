// npm run load [-- --full] runs a private demo on a random loopback port.
// The server runs in its own process so measurements exclude the load drivers.
import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import WebSocket from 'ws'
import { createGame } from '../server/index.js'

if (process.send) {
  const invite = randomUUID(), adminKey = randomUUID()
  const game = createGame({ adminKey, invite, db: ':memory:' })
  process.on('disconnect', () => game.close())
  const port = await game.listen(0, '127.0.0.1')
  const start = performance.now()
  const cpu = process.cpuUsage()
  process.on('message', () => {
    const { user, system } = process.cpuUsage(cpu)
    const seconds = (performance.now() - start) / 1000
    process.send({
      seconds, corePercent: (user+system) / (seconds * 10000),
      peakMiB: process.resourceUsage().maxRSS / 1024,
      ticks: game.ticks
    })
  })
  process.send({ port, invite, adminKey })
} else {
  const child = fork(import.meta.filename)
  try {
    const [config] = await once(child, 'message', { signal: AbortSignal.timeout(10000) })
    await rehearse(child, config, process.argv.includes('--full'))
  } finally {
    if (child.connected) child.disconnect()
  }
}

async function rehearse(child, { port, invite, adminKey }, full) {
  let inbound = 0, outbound = 0, captainFrames = 0, failure
  async function waitFor(test, label, timeout = 5000) {
    const until = performance.now() + timeout
    while (!test()) {
      if (failure) throw failure
      if (performance.now() > until) throw Error('Нет подтверждения — ' + label)
      await sleep(12)
    }
  }

  async function connect(key, token, overflow = false) {
    const socket = new WebSocket('ws://127.0.0.1:' + port + '/room')
    const user = { socket, state: {} }
    user.send = data => {
      if (socket.readyState !== WebSocket.OPEN) return
      const packet = JSON.stringify(data)
      inbound += Buffer.byteLength(packet)
      socket.send(packet)
    }
    socket.on('error', error => { failure = error })
    socket.on('open', () => user.send({ type:'hello', key, token }))
    socket.on('message', data => {
      outbound += data.length
      const msg = JSON.parse(data)
      if (msg.type === 'welcome') user.token = msg.token
      if (msg.type === 'state' || msg.type === 'frame') {
        Object.assign(user.state, msg)
        if (key === adminKey && msg.type === 'frame') captainFrames++
      }
      if (msg.type === 'error' || msg.type === 'locked') {
        if (overflow) user.rejected = msg.message
        else failure = Error(msg.message)
      }
    })
    await waitFor(() => user.token && user.state.stage, 'вход')
    return user
  }

  const captain = await connect(adminKey)
  const state = captain.state
  const command = (action, stage) => captain.send({ type:'admin', action, stage, requestId:randomUUID() })
  const card = i => ({ type:'create', team:i%2, name:'Юнга '+i, profile:i%12, color:i%6 })
  const users = await Promise.all(Array.from({ length:20 }, async (_,i) => {
    const user = await connect(invite)
    user.send(card(i))
    await waitFor(() => user.state.me, 'занятие места')
    return user
  }))
  await waitFor(() => state.players.length === 20, '20 мест')
  assert.equal(new Set(users.map(u=>u.state.me)).size, 20)
  const extra = await connect(invite, undefined, true)
  extra.send(card(20))
  await waitFor(() => extra.rejected, 'отказ 21-му')
  assert.match(extra.rejected, /20/)
  assert.equal(state.players.length,20)
  extra.socket.close()
  console.log('20 пиратов и капитан в комнате. 21-й пират получил отказ.')

  let count, mode
  function input(user,i) {
    const { players, me, enemies, remaining, phase, stage } = user.state
    const p = players.find(p=>p.id===me)
    if (!p || (stage !== 'battle' && stage !== 'practice')) return
    const practicing = stage === 'practice'
    const fire = i<count && (practicing || phase==='fight')
    const alive = enemies.filter(e=>e.hp)
    const target = mode==='focus' ? alive[0] : enemies[i%3]?.hp ? enemies[i%3] : alive[0]
    // 3 out of 5 volleys aim at the target. Other shots go out to sea.
    const volley = Math.floor((20 - remaining)*2)
    const hit = target && ((i+volley)%5 < 3)
    const angle = practicing ? Math.atan2(395-p.y,720-p.x)
      : hit ? Math.atan2(target.y-p.y, target.x-p.x) : Math.PI/2
    const dx = .38 * Math.sin(performance.now()*.009+i)
    user.send({ type:'input', dx, dy:0, angle, fire })
  }
  const timer = setInterval(() => users.forEach(input), 50)
  const durations = []
  try {
    for (const [n, scenario] of [[12,'split'],[16,'split'],[20,'focus'],[20,'drop'],[20,'split']]) {
      mode = scenario
      count = n
      command('stage','practice')
      await waitFor(() => state.stage==='practice' && state.shooters===n, 'пристрелка')
      const start = performance.now()
      command('next')
      const waves = full && mode==='split' && n===20 ? 16 : 1
      for (let wave=0; wave<waves; wave++) {
        await waitFor(() => state.stage==='battle' && state.phase==='fight' && state.wave===wave, 'атака', 24000)
        assert.equal(state.shooters,n)
        const hp = n*40
        assert.deepEqual(state.enemies.map(e=>e.maxHp), [hp,hp,hp])
        const fight = performance.now()
        if (mode==='drop') {
          await sleep(2000)
          users.slice(10).forEach(u=>u.socket.close())
          await waitFor(() => state.players.length===10, 'выход половины группы')
          assert.deepEqual(state.enemies.map(e=>e.maxHp), [hp,hp,hp])
        }
        await waitFor(() => state.phase==='result', 'итог пачки', 24000)
        const elapsed = (performance.now()-fight)/1000
        if (mode==='split') durations.push(elapsed)
        const results = state.journal.find(row=>row.wave===wave).results
        console.log(n, mode, '#'+(wave+1), hp+' HP', elapsed.toFixed(2)+' с', results.join('/'))
        if (mode!=='drop') assert.ok(results.every(r=>r==='won'))
      }
      if (mode==='drop') {
        const reconnect = performance.now()
        await Promise.all(users.slice(10).map(async (user,i) => {
          const restored = await connect(invite,user.token)
          assert.equal(restored.state.me,user.state.me)
          users[i+10] = restored
        }))
        await waitFor(() => state.players.length===20, 'восстановление 10 мест')
        console.log('Переподключение десяти сессий на localhost (мс)', Math.round(performance.now()-reconnect))
      }
      if (waves===16) {
        await waitFor(() => state.stage==='boss', 'переход к Кракену', 20000)
        assert.equal(state.journal.length,16)
        console.log('Все четыре волны (с)', ((performance.now()-start)/1000).toFixed(2))
      }
    }
  } finally {
    clearInterval(timer)
  }
  if (failure) throw failure
  const metrics = once(child,'message',{ signal:AbortSignal.timeout(5000) })
  child.send('stats')
  const [{ seconds, corePercent, peakMiB, ticks }] = await metrics
  const rate = bytes => (8*bytes/1e6/seconds).toFixed(3)
  console.log('Шагов/с', (ticks/seconds).toFixed(2), 'Кадров/с у капитана', (captainFrames/seconds).toFixed(2))
  console.log('CPU сервера (% одного ядра)', corePercent.toFixed(1), 'Пик RSS (МиБ)', peakMiB.toFixed(1))
  console.log('Мбит/с JSON без заголовков, вход/выход', rate(inbound), rate(outbound))
  durations.sort((a,b)=>a-b)
  const mid = Math.floor(durations.length/2)
  const median = durations.length%2 ? durations[mid] : (durations[mid-1]+durations[mid])/2
  console.log('Медиана при разделённой стрельбе (с)', median.toFixed(2))
  assert.ok(median>=8 && median<=12, 'Медиана вне целевого окна 8–12 с')
}
