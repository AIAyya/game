import { createServer } from 'node:http'
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes, createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { WebSocketServer, WebSocket } from 'ws'
import { Room } from './room.js'
import { loadContent, withLegacyOutfits } from './content.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const types = {'.png':'image/png','.svg':'image/svg+xml','.js':'text/javascript','.css':'text/css','.html':'text/html','.woff2':'font/woff2'}
const token = () => randomBytes(24).toString('base64url')
const digest = value => createHash('sha256').update(value).digest('hex')

function assetServer(req,res) {
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'")
  const path = req.url.split('?')[0]
  if(path==='/healthz') return res.end('ok')
  let name = path==='/' ? '/index.html' : path
  const font = name.match(/^\/fonts\/([a-z-]+)-(latin|cyrillic)-[0-9]+-normal\.woff2$/)
  if (req.method==='GET' && types[extname(name)] && /^\/(?:assets\/|fonts\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(name)) {
    const file=font ? join(root,'node_modules/@fontsource',font[1],'files',name.slice(7)) : join(root,'public',name)
    try {
      const buf=readFileSync(file)
      res.writeHead(200,{'Content-Type':types[extname(name)],'Cache-Control':'no-cache'})
      return res.end(buf)
    } catch { /* Missing assets, including optional local fonts. */ }
  }
  res.writeHead(404).end()
}

export function createGame({adminKey, invite='', db=':memory:', content=loadContent()}={}) {
  if(!adminKey || adminKey===invite) throw Error('Задайте отдельный ключ капитана')
  const database = new DatabaseSync(db)
  database.exec('CREATE TABLE IF NOT EXISTS meeting (id TEXT PRIMARY KEY, checkpoint TEXT NOT NULL)')
  const key=digest(JSON.stringify(content))
  const save=database.prepare('INSERT OR REPLACE INTO meeting VALUES (?, ?)')
  const find=database.prepare('SELECT checkpoint FROM meeting WHERE id=?')
  let saved=find.get(key)
  if(!saved && content.history?.length) saved=find.get(digest(JSON.stringify(withLegacyOutfits(content))))
  const room=new Room(content,saved && JSON.parse(saved.checkpoint))
  let revision=room.revision, retryAt=0
  function persist(){
    if(revision===room.revision)return true
    if(Date.now()<retryAt)return false
    try {
      save.run(key,JSON.stringify(room.snapshot()))
      revision=room.revision
      return true
    } catch (error) {
      console.error('Ошибка сохранения встречи',error.code)
      retryAt=Date.now()+2000
      room.pause()
      return false
    }
  }
  const server=createServer(assetServer)
  const sockets=new WebSocketServer({noServer:true,maxPayload:65536})
  server.on('upgrade',(req,socket,head)=>{
    const origin=req.headers.origin
    if(req.url!=='/room'||sockets.clients.size>=100||
       (origin && origin!=='https://'+req.headers.host && origin!=='http://'+req.headers.host)) return socket.destroy()
    sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws))
  })
  function welcome(ws){
    const waves=content.waves.map(({title,targets,tip,details,initiatives,epics})=>({
      title,targets,details,initiatives,tip:ws.admin?tip:undefined,
      epics:epics?.map(items=>items.map(({title,key})=>({title,key})))
    }))
    ws.send(JSON.stringify({type:'welcome',token:ws.token,admin:ws.admin,content:{teams:content.teams,waves,chapters:content.chapters,history:content.history}}))
    ws.last=null
  }
  // Suppress unchanged top-level fields, particularly the roster and journal.
  function publish(ws){
    if (!ws.session || ws.readyState!==WebSocket.OPEN || ws.bufferedAmount>128*1024) return
    const state=room.view(ws.session,ws.admin)
    const changes={}
    for (const [k,v] of Object.entries(state)) {
      const json=JSON.stringify(v)
      if(!ws.last||ws.last[k]!==json) changes[k]=v
      ws.hashes[k]=json
    }
    if(Object.keys(changes).length) ws.send(JSON.stringify({type:ws.last?'frame':'state',...changes}))
    ws.last=ws.hashes
  }
  sockets.on('connection',ws=>{
    ws.hashes={}
    ws.alive=true
    ws.on('pong',()=>{ws.alive=true})
    ws.on('error',()=>ws.terminate())
    let budget=100, attempts=0, last=Date.now()
    const authTimer=setTimeout(()=>ws.close(1008),180000)
    ws.on('message',(data,binary)=>{
      const now=Date.now()
      budget=Math.min(100,budget+(now-last)*0.05)-1
      last=now
      if(binary||budget<0)return ws.close(1008)
      let msg
      try {msg=JSON.parse(data.toString())}catch{return ws.close(1007)}
      if(typeof msg?.type!=='string')return
      if(msg.type==='hello' || msg.type==='auth'){
        const captain=msg.key===adminKey
        if(!captain && (msg.type==='auth'||(invite && msg.key!==invite))){
          ws.send(JSON.stringify({type:'locked',message:msg.key?'Код не подошёл':''}))
          if(++attempts>=6)ws.close(1008)
          return
        }
        if(ws.session && (!captain || ws.admin))return
        clearTimeout(authTimer)
        // The private bearer token never appears in URLs, player IDs or room snapshots.
        if(!ws.session){
          ws.token=typeof msg.token==='string' && /^[a-zA-Z0-9_-]{32}$/.test(msg.token) ? msg.token : token()
          ws.session=digest(ws.token)
          room.connect(ws.session,captain)
        }else{
          room.connect(ws.session,true)
          room.disconnect(ws.session,false)
        }
        ws.admin=captain
        welcome(ws)
        publish(ws)
        return
      }
      if(!ws.session)return
      try {
        room.command(ws.session,msg,ws.admin)
      }catch(e){
        ws.send(JSON.stringify({type:'error',message:e.message}))
        return
      }
      if(msg.type!=='input'){
        if(!persist()){
          ws.send(JSON.stringify({type:'error',message:'Не удалось сохранить встречу. Проверьте диск сервера.'}))
          return
        }
        publish(ws)
        ws.send(JSON.stringify({type:'ack',action:msg.action||msg.type,requestId:msg.requestId}))
      }
    })
    ws.on('close',()=>{
      clearTimeout(authTimer)
      if(ws.session && !shuttingDown) {
        room.disconnect(ws.session,ws.admin)
        persist()
      }
    })
  })
  let shuttingDown=false
  const pulse=setInterval(()=>{
    for(const ws of sockets.clients) {
      if(!ws.alive) ws.terminate()
      else {ws.alive=false; ws.ping()}
    }
  },15000)
  let ticks=0, lastTime=performance.now()
  const step=setInterval(()=>{
    ticks++
    const now=performance.now()
    room.tick(Math.min((now-lastTime)/1000,0.12))
    lastTime=now
    persist()
    for(const ws of sockets.clients)publish(ws)
  },50)
  return {
    room,
    get ticks(){return ticks},
    listen(port=3000,host='0.0.0.0'){
      return new Promise((resolve,reject)=>{
        server.once('error',reject)
        server.listen(port,host,()=>resolve(server.address().port))
      })
    },
    close(){
      shuttingDown=true
      clearInterval(step); clearInterval(pulse)
      for(const ws of sockets.clients)ws.terminate()
      persist()
      database.close()
      return new Promise(resolve=>server.close(resolve))
    }
  }
}

if(import.meta.main) {
  const local=join(root,'private')
  mkdirSync(local,{recursive:true,mode:0o700})
  const read=file=> JSON.parse(readFileSync(file,'utf8'))
  const demo=process.argv.includes('--demo')
  const defaults={fleet:join(local,'fleet.json'),meeting:join(local,'meeting.json')}
  const configured=process.env.FLEET_PATH||process.env.MEETING_PATH
  const personal=!demo && (process.argv.includes('--meeting') ||
    (!configured && (existsSync(defaults.fleet)||existsSync(defaults.meeting))))
  const fleet=!demo && (process.env.FLEET_PATH || (personal && defaults.fleet))
  const meeting=!demo && (process.env.MEETING_PATH || (personal && defaults.meeting))
  const production=process.env.NODE_ENV==='production'
  let adminKey=process.env.CAPTAIN_KEY, invite=process.env.INVITE_KEY
  if(personal && (!existsSync(fleet)||!existsSync(meeting))){
    throw Error('Для встречи нужны private/fleet.json и private/meeting.json. Демо доступно через npm run demo.')
  }
  const content=loadContent(fleet?read(fleet):null,meeting?read(meeting):{})
  if(personal && !production && !adminKey && !invite){
    const access=join(local,'access.json')
    if(!existsSync(access)){
      const pair={CAPTAIN_KEY:token(),INVITE_KEY:token()}
      writeFileSync(access,JSON.stringify(pair,null,2)+'\n',{flag:'wx',mode:0o600})
    }
    const credentials=read(access)
    adminKey=credentials.CAPTAIN_KEY
    invite=credentials.INVITE_KEY
    console.log('Коды встречи в private/access.json. Участникам передавайте только INVITE_KEY.')
  }
  if(production||fleet||meeting||invite){
    if(typeof adminKey!=='string'||!adminKey.trim()||typeof invite!=='string'||!invite.trim())
      throw Error('Для закрытой встречи задайте CAPTAIN_KEY и INVITE_KEY')
  }else if(!adminKey) {
    adminKey=token()
    console.log('Временный код капитана для демо:',adminKey)
  }
  const game=createGame({adminKey,invite,content,db:process.env.GAME_DB||join(local,'room.sqlite')})
  const port=await game.listen(Number(process.env.PORT||3000),process.env.HOST||(personal&&!production?'127.0.0.1':'0.0.0.0'))
  console.log('Шестой причал ·',meeting?'сценарий встречи':'демонстрационные темы','· порт',port)
  for(const event of ['SIGINT','SIGTERM'])process.once(event,()=>game.close())
}
