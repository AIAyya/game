import {drawPirate,COLORS,PROFILES} from './art.js'
import {esc,icon} from './icons.js'

const board=document.querySelector('#board')
const colors=['Исходный','Алый','Бирюзовый','Фиолетовый','Синий','Золотой']
const pad=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
export function paintPortrait(el,person,height=.87,pose='idle'){
  const ctx=el.getContext('2d')
  ctx.clearRect(0,0,el.width,el.height)
  drawPirate(ctx,{...person,x:el.width*.5,y:el.height*.95,height:el.height*height,time:0,pose})
}

export function lobby(send){
  let team=0, selected=null, state, content, rosterHash='', confirmTwin=false
  function selectTeam(i){
    team=i
    updateRoster()
  }
  function updateRoster(){
    const crew=state.crew.filter(c=>(c.teams||[c.team]).includes(team))
    const tabs=content.teams.map((t,i)=>'<button data-team="'+i+'" class="'+(team===i?'chosen':'')+'" aria-pressed="'+(team===i)+'">'+icon('ship')+esc(t)+'</button>').join('')
    board.innerHTML='<h2>Выбери пирата</h2><div class="tabs">'+tabs+'</div><div class="roster">'+
      (crew.map((p,i)=>'<button data-index="'+i+'" class="member" title="'+esc([p.nick,p.name].filter(Boolean).join(' · '))+'" '+(p.status==='free'?'':'disabled')+'>'+
        '<canvas width="182" height="166"></canvas><b>'+esc(p.nick||p.name)+'</b>'+
        (p.nick&&p.name?'<span>'+esc(p.name)+'</span>':'')+
        (p.status==='free'?'':'<small>'+(p.status==='online'?'На борту':'На брони')+'</small>')+'</button>').join('')||
       '<div class="empty">Стань первым пиратом экипажа</div>')+
      '</div><button id="new" class="primary wide new">'+icon('add')+'Создать пирата</button>'+
      '<p class="small center footnote">'+(content.history.length?'Если тебя нет в списке':'Демо · Вымышленные экипажи')+'</p>'
    board.querySelectorAll('[data-team]').forEach(btn=>btn.onclick=()=>selectTeam(+btn.dataset.team))
    board.querySelectorAll('[data-index]').forEach((btn,i)=>{
      paintPortrait(btn.firstChild,crew[i],.84)
      btn.onclick=()=>edit(crew[i])
    })
    board.querySelector('#new').onclick=()=>edit(null)
  }
  function edit(card){
    selected=card?{...card}:{team,name:'',nick:'',color:0,profile:0}
    confirmTwin=false
    board.innerHTML='<button class="back">'+icon('back')+'К экипажу</button><h2>'+(card?esc(card.nick||card.name):'Новый пират')+'</h2>'+
      '<form>'+ (card?'<p class="center small">'+esc([card.nick&&card.name,content.teams[team]].filter(Boolean).join(' · '))+'</p>':
      '<select aria-label="Экипаж" name="team">'+content.teams.map((t,i)=>'<option value="'+i+'" '+(i===team?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>'+
      '<div class="fields"><label>Имя<input name="name" maxlength="40" placeholder="Твоё имя" required></label>'+
      '<label>Ник<input name="nick" maxlength="40" placeholder="По желанию"></label></div>')+
      '<div class="editor"><button type="button" class="secondary" aria-label="Предыдущий образ">'+icon('back')+'</button>'+
      '<canvas width="280" height="280"></canvas>'+
      '<button type="button" class="secondary" aria-label="Следующий образ">'+icon('forward')+'</button></div>'+
      '<div id="look" class="slab center"></div><div class="looks">'+
      PROFILES.map((label,i)=>'<button type="button" title="'+label+'" aria-label="'+label+'" data-look="'+i+'"><canvas width="124" height="124"></canvas></button>').join('')+'</div>'+
      '<div class="colors">'+COLORS.map((c,i)=>'<button type="button" style="background-color:'+c+'" aria-label="'+colors[i]+'" title="'+colors[i]+'" data-color="'+i+'"></button>').join('')+'</div>'+
      '<p class="small center" id="warning"></p><button class="primary wide" type="submit">На борт! '+icon('forward')+'</button></form>'
    board.querySelector('.back').onclick=reset
    board.scrollTop=0
    const form=board.querySelector('form')
    function refresh(){
      paintPortrait(form.querySelector('.editor canvas'),selected)
      form.querySelector('#look').textContent='Костюм · '+PROFILES[selected.profile]
      form.querySelectorAll('[data-look]').forEach((btn,i)=>{
        paintPortrait(btn.firstChild,{profile:i,color:selected.color},.8)
        btn.classList.toggle('chosen',selected.profile===i)
        btn.setAttribute('aria-pressed',selected.profile===i)
        btn.onclick=()=>{selected.profile=i;refresh()}
      })
      form.querySelectorAll('[data-color]').forEach((btn,i)=>{
        btn.classList.toggle('chosen',selected.color===i)
        btn.setAttribute('aria-pressed',selected.color===i)
        btn.onclick=()=>{selected.color=i;refresh()}
      })
    }
    form.querySelectorAll('.editor button').forEach((btn,i)=>{
      btn.onclick=()=>{selected.profile=(selected.profile+(i?1:11))%12;refresh()}
    })
    form.oninput=()=>{
      confirmTwin=false
      form.querySelector('#warning').textContent=''
      form.querySelector('[type=submit]').innerHTML='На борт! '+icon('forward')
    }
    form.onsubmit=e=>{
      e.preventDefault()
      const {id,profile,color}=selected
      if(id) return send({type:'join',id,profile,color})
      const values=Object.fromEntries(new FormData(form))
      if(!values.name.trim())return error('Введи имя')
      team=pad(Number(values.team),0,1)
      send({...values,type:'create',team,profile,color,confirm:confirmTwin})
    }
    refresh()
  }
  function error(message){
    if (!selected) return false
    board.querySelector('#warning').textContent=message
    if(message.includes('Мы тёзки')){
      confirmTwin=true
      board.querySelector('button[type=submit]').textContent='Мы тёзки · Создать'
    }
    return true
  }
  function reset(){
    selected=null
    rosterHash=''
    render(state,content)
  }
  function render(s,c){
    state=s;content=c
    if(s.me){selected=null; rosterHash='';return}
    const key=JSON.stringify(s.crew)
    if(key===rosterHash||selected)return
    const scroll=board.querySelector('.roster')?.scrollTop||0
    rosterHash=key
    updateRoster()
    board.querySelector('.roster').scrollTop=scroll
  }
  return {render,error}
}
