import { createHash } from 'node:crypto'
import demo from './demo.json' with { type: 'json' }

const names = [
  ['Алиса','Коралловая'], ['Марк','Чёрный Ветер'], ['Ника','Искра'],
  ['Феликс','Ловкач'], ['Марта','Гроза'], ['Мирон','Морской Волк'],
  ['Лада','Рысь'], ['Ян','Скиталец'], ['Лев','Старый Кит'],
  ['Лина','Жемчужина'], ['Фома','Краб'], ['Жанна','Буря'],
  ['Виктор','Счастливчик'], ['Вера','Лоцман'], ['Роберт','Медяк'], ['Нина','Чайка']
]
const profiles = [0,1,2,3,7,8,9,10,5,6,4,0,11,2,9,3]

// Old checkpoints include the initial portraits in the meeting digest.
// Recreate that digest input only for lookups, never for a new roster.
export function withLegacyOutfits(content) {
  const counts=[0,0]
  const crew=content.crew.map(card=>{
    const i=counts[card.team]++
    return {...card,profile:profiles[(card.team*9+i)%profiles.length],color:i<12?0:i%5+1}
  })
  return {...content,crew}
}

function requireText(s) {
  if(typeof s!=='string'|| !s.trim()) throw Error('Пустое название в данных встречи')
  return s.trim()
}

function getHistory({history=[]}) {
  const unique=new Map(history.map(item=>[item.sprintName,item]))
  const sum=key=>Array.from(unique.values()).reduce((v,h)=>v+(Number(h[key])||0),0)
  return {sprints:unique.size,done:sum('goalsDone'),total:sum('goalsTotal'),sp:sum('completedSp')}
}

// The Bay allocated portraits by numeric ID within each ship. Preserve the
// original order on screen and keep source IDs out of the public roster.
function importCrew(t,team) {
  const ids=t.crew.map(p=>requireText(p.id)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
  const slots=new Map(ids.map((id,i)=>[id,i]))
  return t.crew.map(p=>{
    const sourceId=p.id.trim(), slot=slots.get(sourceId)
    return {
      id:createHash('sha256').update(JSON.stringify([t.social?.teamId??team,sourceId])).digest('hex').slice(0,20),
      team,name:requireText(p.name),nick:String(p.nick||'').trim(),
      profile:slot%12,color:slot<12?0:slot%5+1
    }
  })
}

export function loadContent(fleet=null, meeting={}) {
  const teams=fleet ? fleet.teams.map(t=>requireText(t.name)) : ['Алые паруса','Синий прилив']
  if(teams.length!==2) throw Error('Нужны два экипажа')
  const history=fleet ? fleet.teams.map(getHistory) : []
  const crew=fleet ? fleet.teams.flatMap(importCrew) :
    names.map(([name,nick],i)=>({id:'demo-'+i,team:+(i>=9),name,nick,profile:profiles[i],color:0}))
  if(new Set(crew.map(c=>c.id)).size!==crew.length) throw Error('Повтор ID внутри экипажа')
  const waves=meeting.waves??demo.waves
  const chapters=meeting.chapters??(meeting.waves?undefined:demo.chapters)
  if(chapters!==undefined){
    if(!Array.isArray(chapters)||chapters.length!==4)throw Error('Нужны названия четырёх кварталов')
    chapters.forEach(requireText)
  }
  if(!Array.isArray(waves)||waves.length!==16) throw Error('Ожидается 16 пачек')
  const keys=new Set()
  function register(value) {
    const key=requireText(value)
    if(keys.has(key)) throw Error('Одна работа указана дважды')
    keys.add(key)
  }
  for(const w of waves) {
    requireText(w.title)
    if(!Array.isArray(w.targets)||w.targets.length!==3) throw Error('Ожидается три цели в пачке')
    w.targets.forEach(requireText)
    for (const field of ['details','initiatives','epics']) {
      if (w[field]===undefined) continue
      if(!Array.isArray(w[field])||w[field].length!==3)
        throw Error('Ожидается три значения в поле '+field+' для атаки «'+w.title+'»')
      if(field!=='epics')w[field].forEach(requireText)
    }
    if(w.tip!=null)requireText(w.tip)
    // Older exports use refs only to check uniqueness. Only keys attached
    // to named work items are intended for the players' logbook.
    for(const key of (w.refs||[]).flat())register(key)
    for (const items of w.epics??[]) {
      if (!Array.isArray(items)||!items.length) throw Error('Для каждой цели нужен список работ')
      for (const item of items) {
        requireText(item?.title)
        if(item.key!==undefined)register(item.key)
      }
    }
  }
  if(meeting.referenceCount!=null && keys.size!==meeting.referenceCount) throw Error('Проверьте число ключей')
  const goals=meeting.goals??[]
  if(!Array.isArray(goals)||goals.length>50||goals.some(g=>requireText(g).length>240))
    throw Error('Ожидается до 50 целей длиной до 240 символов')
  return {teams,crew,history,waves,chapters,goals:goals.map(requireText),awards:meeting.awards??{}}
}
