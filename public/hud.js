import {icon,esc} from './icons.js'
import {paintPortrait} from './lobby.js'

const hud=document.querySelector('#hud')
const stages={lobby:'Шестой причал',practice:'Пристрелка',battle:'Оборона причала',boss:'Последняя крошка',awards:'Истории в бронзе',mic:'Голос экипажа',goals:'Общий курс',finale:'Пиратский вестник'}
const names=['Первые следы','Новые способы входа','Узкие места','Финишная прямая']
const journalRow=(results,targets)=>targets.map((t,i)=>'<span class="'+(results?.[i]||'')+'">'+esc(t)+'</span>').join('')
const outcome={won:'Вспомнили',skipped:'Пропуск',escaped:'Ушли в море'}

export function logbook(s,c){
  const summary=c.history.map((h,i)=>'<p><b>'+esc(c.teams[i])+'</b> · Спринтов '+h.sprints+' · Цели '+h.done+' из '+h.total+' · '+h.sp+' SP</p>').join('')
  const credits=s.authors.map(id=>s.crew.find(p=>p.id===id)).filter(Boolean)
  return '<h2>Журнал флота</h2>'+summary+(s.note?'<p class="note">Записка из I квартала · Cookie_not_found</p>':'')+
    (credits.length?'<h3>Номер подготовили</h3><p>'+credits.map(p=>esc([p.name,p.nick].filter(Boolean).join(' · '))).join('<br>')+'</p>':'')+
    (!s.journal.length?'<p>Здесь появятся страницы «Пиратского вестника». В каждом квартале по четыре атаки.</p>':'')+
    s.journal.map(row=>{
      const w=c.waves[row.wave]
      return '<details><summary>Q'+(Math.floor(row.wave/4)+1)+' · '+esc(w.title)+'</summary>'+w.targets.map((t,i)=>'<p><b>'+esc(t)+'</b> · '+outcome[row.results[i]]+
        (w.details?'<br><small>'+esc(w.details[i])+'</small>':'')+'</p>').join('')+'</details>'
    }).join('')
}

function battle(s,c){
  const q=Math.floor(s.wave/4), w=c.waves[s.wave],row=s.journal.find(r=>r.wave===s.wave)
  const timing=Math.max(0,Math.ceil(s.remaining))
  if(s.phase==='summary')return '<section class="board paper"><small>ПИРАТСКИЙ ВЕСТНИК  /  '+(q+1)+' ИЗ 4</small><h2>'+names[q]+'</h2>'+
    s.journal.filter(r=>Math.floor(r.wave/4)===q).map(r=>'<div class="summary-row"><b>'+esc(c.waves[r.wave].title)+'</b><div>'+journalRow(r.results,c.waves[r.wave].targets)+'</div></div>').join('')+
    '<p class="small">Страница возвращена · '+timing+' с</p></section>'
  const labels=s.phase==='result'?row?.results:s.enemies.map(e=>e.hp===0?'won':'')
  let callout=''
  if(s.phase==='intro')callout='<h3>На горизонте!</h3>'+esc(w.title)+' · '+timing
  if(s.phase==='result')callout='<h3>'+esc(w.title)+'</h3>'+(s.wave===3&&s.note?'Нашли записку · Cookie_not_found':'В журнале появилась запись')+' · '+timing
  return '<div class="mission dark"><strong>Q'+(q+1)+' · '+(s.wave%4+1)+'/4 · '+esc(w.title)+'</strong><div class="targets">'+journalRow(labels,w.targets)+'</div></div>'+
    (callout?'<div class="callout dark">'+callout+'</div>':'')
}

function bossPrompt(s){
  const b=s.boss,p=s.players.find(x=>x.id===s.me)
  if(b.death)return 'Кракен повержен! Год закрыт.'
  if(b.tame)return b.strikeReady?'Подойди к Кракену · E — ударить саблей':'Кажется, он подобрел…'
  if(b.carrier)return b.carrier===s.me?'Подойди к Кракену · E — покормить':'Печенька найдена! Помоги доставить её Кракену.'
  if(p&&b.cookie&&Math.hypot(p.x-b.cookie.x,p.y-b.cookie.y)<=95)return 'E — поднять печеньку'
  return b.hint?'Кок оставил кое-что у бочек с провизией…':'Ошибка · Cookie_not_found'
}

function gathering(s,person){
  if(s.stage==='awards'){
    if(!s.award)return '<div class="mission dark"><strong>Номер подготовили…</strong>Сейчас капитан назовёт героев</div>'
    const a=s.award,p=person(a.id)
    return '<section class="board paper award"><small>ИСТОРИИ В БРОНЗЕ</small><canvas data-portrait="'+esc([p.id,p.profile,p.color].join('-'))+'" width="240" height="240"></canvas><h2>'+esc(p.name)+'</h2>'+
      '<b>'+esc(p.nick)+'</b><h3>'+esc(a.title||'Спасибо за этот год!')+'</h3><p>'+esc(a.body)+'</p><p>'+esc(a.thanks)+'</p></section>'
  }
  if(s.stage==='mic')return '<div class="mission dark"><strong>'+(s.speaker?'Говорит '+esc(person(s.speaker).name):'Голос экипажа')+'</strong>'+
    (s.hands.length?'Ждут слова · '+s.hands.map(id=>esc(person(id).name)).join(', '):'Свободный микрофон')+'</div>'+
    (s.me&&s.me!==s.speaker?'<button id="hand" class="secondary hand">'+(s.hands.includes(s.me)?'Опустить руку':'Поднять руку')+'</button>':'')
  if(s.stage==='goals')return '<div class="mission dark goals"><strong>Курс на 2027 год</strong>'+
    (s.goals.length?s.goals.map((goal,i)=>'<div>'+ (i+1)+'. '+esc(goal)+'</div>').join(''):'Капитан открывает новые горизонты')+'</div>'
  if(s.stage==='finale')return '<div class="mission dark finale"><small>ПИРАТСКИЙ ВЕСТНИК</small><strong>Два брига. Один экипаж.</strong>Курс на 2027-й!</div><button id="portrait" class="primary control">Скачать общее фото</button>'
  return ''
}

let last=''
export function renderHUD(s,c,send,watching){
  const person=id=>s.crew.find(p=>p.id===id)||{}
  let html='',prompt=''
  if(s.stage==='lobby'||s.stage==='practice'){
    html='<div class="mission dark"><strong>'+stages[s.stage]+'</strong>'+(s.stage==='lobby'?'Из «Вестника» пропали четыре страницы.<br>Ждём сигнала капитана!':'Стрелков наготове · '+s.shooters)+'</div>'
    prompt=s.stage==='practice'?'Прицелься в бочку и удерживай ПКМ':'W A S D   ·   Передвижение'
  }else if(s.stage==='battle'){
    html=battle(s,c)
    if(s.phase==='fight')prompt=(s.remaining<=5?'Двойной урон!':'ПКМ  ·  Огонь')+'  ·  '+Math.ceil(s.remaining)+' с'
  }else if(s.stage==='boss'){
    html='<div class="mission dark"><strong>'+stages.boss+'</strong>Босс IV квартала</div>'
    prompt=bossPrompt(s)
  }else html=gathering(s,person)
  if(s.paused)html+='<div class="pause dark">'+(!s.shooters&&s.stage==='battle'?'Пауза · Капитан, укажи число стрелков':'Пауза')+'</div>'
  else if(prompt)html+='<div class="control dark">'+esc(prompt)+'</div>'
  if(watching&&s.admin&&s.stage!=='finale')html+='<button id="backCrew" class="secondary hand">Выбрать пирата</button>'
  if(html===last)return
  last=html
  hud.innerHTML=html
  const portrait=hud.querySelector('canvas')
  if(portrait)paintPortrait(portrait,person(s.award.id),.87,'salute')
  const hand=hud.querySelector('#hand')
  if(hand)hand.onclick=()=>send({type:'hand'})
}
