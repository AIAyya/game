import {loadArt} from './art.js'
import {lobby} from './lobby.js'
import {frame,cursor,savePortrait} from './scene.js'
import {renderHUD,logbook} from './hud.js'
import {icon,esc} from './icons.js'

const $=id=>document.getElementById(id)
const modal=$('modal'), panel=$('panel'), cover=$('cover'), island=$('island')
let socket,state,content,watching=false,connected=false,pausedLogin=false,retries=0
let adminView
let code=sessionStorage.getItem('access')||'',pending
const keyFromLink=new URLSearchParams(location.hash.slice(1)).get('invite')
if(keyFromLink){
  code=keyFromLink
  history.replaceState(null,'',location.pathname)
}
const choose=lobby(send)
let pendingNotice
function toast(text){
  clearTimeout(pendingNotice)
  $('notice').textContent=text
  $('notice').hidden=false
  pendingNotice=setTimeout(()=>$('notice').hidden=true,3400)
}
function send(msg){
  if(socket?.readyState!==1){
    if(msg.type!=='input')toast('Восстанавливаем связь…')
    return
  }
  if(msg.type==='admin')msg.requestId=Date.now()+'-'+Math.random()
  socket.send(JSON.stringify(msg))
}
function login(key,upgrade){
  pending=key
  send({type:upgrade?'auth':'hello',token:sessionStorage.getItem('pirate'),key})
}
function online(){
  const n=state?.players.length||0
  const label='<i></i>'+icon('people')+'<strong>'+(connected?n+' / 20':'Связь…')+'</strong>'
  if($('online').innerHTML!==label)$('online').innerHTML=label
  $('online').classList.toggle('offline',!connected)
}
function connect(){
  socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/room')
  socket.onopen=()=>login(code,false)
  socket.onclose=()=>{
    connected=false
    online()
    resetInput()
    setTimeout(connect,Math.min(6000,600*2**retries++))
  }
  socket.onmessage=({data})=>{
    const msg=JSON.parse(data)
    if(msg.type==='locked'){
      if(!state)pausedLogin=true
      unlock(msg.message)
    }else if(msg.type==='welcome'){
      connected=true;retries=0;pausedLogin=false
      code=pending
      sessionStorage.setItem('access',code)
      sessionStorage.setItem('pirate',msg.token)
      content=msg.content
      if(modal.querySelector('#access'))modal.close()
      if(!msg.admin && state?.admin){adminView?.(null);watching=false}
      if(msg.admin && !state?.admin){panel.hidden=false;watching=!state?.me}
    }else if(msg.type==='state'||msg.type==='frame'){
      const was=state
      state=msg.type==='state'?msg:{...state,...msg}
      if(was?.stage!==state.stage)resetInput()
      if(was?.me&&!state.me)watching=false
      if(!was?.me&&state.me){watching=false;panel.hidden=true; chime('board')}
      if(state.stage==='finale' && !state.me && !state.admin)watching=true
      if(was?.stage==='finale'&&state.stage!=='finale'&&!state.admin)watching=false
      if(state.enemies.some(e=>e.hit)&&!was?.enemies.some(e=>e.hit)||state.barrelHit&&!was?.barrelHit)chime('hit')
      if(state.phase==='summary'&&was?.phase!=='summary'||state.boss?.death&&!was?.boss?.death||state.award?.id&&state.award.id!==was?.award?.id)chime('board')
      render()
    }else if(msg.type==='error'){
      if(!choose.error(msg.message))toast(msg.message)
    }else if(msg.type==='ack'&&['saveAward','saveGoals'].includes(msg.action))toast('Сохранено')
  }
}
function render(){
  if(!state)return
  online()
  const playing=Boolean(state.me||watching)
  document.body.classList.toggle('play',playing)
  cover.hidden=playing
  $('hud').hidden=!playing
  $('log').hidden=!playing
  $('leave').hidden=!state.me
  $('watch').hidden=!state.admin||playing
  const captain=state.admin?'Пульт':'Капитан'
  if($('captain').textContent!==captain)$('captain').innerHTML=icon('helm')+captain
  choose.render(state,content)
  if(playing)renderHUD(state,content,send,watching)
  if(state.admin&&!panel.hidden) {
    if(adminView)adminView(state,content,send,toast)
    else loadCaptain()
  }
}
let loadingPanel=false
async function loadCaptain(){
  if(loadingPanel)return
  loadingPanel=true
  try {
    adminView=(await import('./captain.js')).updateCaptain
    render()
  }catch{toast('Пульт недоступен. Обновите страницу.')}
  finally{loadingPanel=false}
}
function dialog(html,label='Закрыть'){
  resetInput()
  modal.innerHTML=html+'<button class="secondary wide" id="dismiss">'+esc(label)+'</button>'
  $('dismiss').onclick=()=>modal.close()
  if(!modal.open)modal.showModal()
}
function unlock(message=''){
  dialog('<h2>'+(pausedLogin?'Приглашение':'Капитанский мостик')+'</h2><form id="access"><label>'+
    (pausedLogin?'Код приглашения':'Код капитана')+'<input autocomplete="off" type="password" name="pass" required></label>'+
    '<p class="small">'+esc(message||(pausedLogin?'Введи код от организатора.':'Ведущий использует отдельный код сервера.'))+'</p><button class="primary wide">Войти</button></form>','Назад')
  $('dismiss').hidden=pausedLogin
  modal.querySelector('input').focus()
  $('access').onsubmit=e=>{
    e.preventDefault()
    login(new FormData(e.target).get('pass').trim(),!pausedLogin)
  }
}
modal.oncancel=e=>{if(pausedLogin)e.preventDefault()}
$('watch').onclick=()=>{watching=true;render()}
$('captain').onclick=()=>{
  if(!state?.admin)return unlock()
  panel.hidden=!panel.hidden
  if(!panel.hidden){resetInput();render()}
}
$('info').innerHTML=icon('help')
$('info').onclick=()=>dialog('<h2>Шестой причал</h2>'+
  '<p>Оба брига уже у острова. Из «Пиратского вестника» исчезли четыре страницы. Верните их вместе!</p>'+
  '<p>Выбери экипаж и героя или создай своего. Начало каждого этапа объявляет капитан.</p>'+
  '<p><b>W A S D</b> — движение<br><b>Мышь</b> — прицел<br><b>Правая кнопка мыши</b> — удерживай для стрельбы<br><b>E</b> — взаимодействие рядом с предметом</p>'+
  '<p>Разделите огонь между тремя целями. За каждый квартал вы получите страницу журнала. Запомните, что оставит после себя последний краб!</p>','Понятно')
$('log').innerHTML=icon('book')+'Журнал'
$('log').onclick=()=>dialog(logbook(state,content))
$('leave').innerHTML=icon('leave')
$('leave').onclick=()=>{
  dialog('<h2>Сойти на берег?</h2><p>Место снова станет доступно остальным. Пирата можно будет выбрать заново.</p><button class="primary wide" id="goOut">Освободить место</button>','Остаться')
  $('goOut').onclick=()=>{send({type:'leave'});modal.close()}
}
$('fullscreen').innerHTML=icon('full')
$('fullscreen').onclick=async()=>{
  try{if(document.fullscreenElement) await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{toast('Используй полноэкранный режим браузера')}
}
$('hud').onclick=e=>{
  if(e.target.closest('#backCrew')&&state.admin){watching=false; panel.hidden=true;render()}
  if(e.target.closest('#portrait')&&state.stage==='finale'){
    savePortrait(state).catch(()=>toast('Не удалось сохранить снимок. Попробуйте ещё раз.'))
  }
}

let audio,muted=localStorage.getItem('mute')==='yes'
function chime(name){
  if(!audio||muted)return
  const now=audio.currentTime
  const notes=name==='board'?[392,494,587,784]:name==='hit'?[155]:[590]
  notes.forEach((f,i)=>{
    const start=now+i*.09
    const osc=audio.createOscillator(),gain=audio.createGain()
    osc.type='triangle';osc.frequency.value=f
    osc.frequency.exponentialRampToValueAtTime(f*(name==='hit'?.3:1.04),start+.09)
    gain.gain.setValueAtTime(.052,start)
    gain.gain.exponentialRampToValueAtTime(.0001,start+(notes.length>1?.42:.12))
    osc.connect(gain);gain.connect(audio.destination)
    osc.start(start);osc.stop(start+.5)
  })
}
function showAudio(){
  const b=$('audio')
  b.innerHTML=icon(muted?'mute':'sound')
  b.title=muted?'Включить звук':'Выключить звук'
  b.setAttribute('aria-label',b.title)
}
$('audio').onclick=()=>{muted=!muted;localStorage.setItem('mute',muted?'yes':'no');showAudio()}
showAudio()
document.addEventListener('pointerdown',()=>{
  if(window.AudioContext)audio=new AudioContext()
},{once:true})
document.addEventListener('click',e=>{if(e.target.closest('button'))chime('click')})

const keys=new Set()
let fire=false, pointer=[720,395],lastSent=0,previous=''
function canMove(){
  return state?.me && connected && !modal.open && !state.paused && ['lobby','practice','battle','boss'].includes(state.stage)
}
function resetInput(){
  keys.clear();fire=false;previous=''
}
addEventListener('blur',resetInput)
document.addEventListener('visibilitychange',resetInput)
function panelFocus(){return document.activeElement.matches('input,textarea,select')}
addEventListener('keydown',e=>{
  if(e.code==='Escape'&&!modal.open)panel.hidden=true
  if(!canMove()||panelFocus()||panel.contains(e.target))return
  if(e.code==='KeyE'&&!e.repeat)send({type:'interact'})
  keys.add(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
island.onpointermove=e=>{pointer=cursor(e.clientX,e.clientY)}
island.onpointerdown=e=>{
  if(canMove() && e.button===2){
    document.activeElement.blur()
    island.onpointermove(e);fire=true
  }
}
addEventListener('pointerup',e=>{if(e.button===2)fire=false})
island.oncontextmenu=e=>e.preventDefault()
addEventListener('pointercancel',resetInput)
setInterval(()=>{
  if(!canMove())return
  const p=state.players.find(p=>p.id===state.me)
  if(!p)return
  const dx=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
  const dy=Number(keys.has('KeyS'))-Number(keys.has('KeyW'))
  const angle=Math.atan2(pointer[1]-p.y,pointer[0]-p.x)
  const key=[dx,dy,angle.toFixed(3),fire].join()
  const now=performance.now()
  if(key===previous && now-lastSent<200)return
  previous=key;lastSent=now
  send({type:'input',dx,dy,angle,fire})
},40)

function draw(now){
  frame(now,state,!cover.hidden)
  requestAnimationFrame(draw)
}
await loadArt()
connect()
requestAnimationFrame(draw)
