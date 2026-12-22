import { createHash } from 'node:crypto'

const names = [
  ['Алиса','Коралловая'], ['Марк','Чёрный Ветер'], ['Ника','Искра'],
  ['Феликс','Ловкач'], ['Марта','Гроза'], ['Мирон','Морской Волк'],
  ['Лада','Рысь'], ['Ян','Скиталец'], ['Лев','Старый Кит'],
  ['Лина','Жемчужина'], ['Фома','Краб'], ['Жанна','Буря'],
  ['Виктор','Счастливчик'], ['Вера','Лоцман'], ['Роберт','Медяк'], ['Нина','Чайка']
]
const profiles = [0,1,2,3,7,8,9,10,5,6,4,0,11,2,9,3]
const demoWaves = [
  ['Первый рейс', 'Первый релиз', 'Сроки', 'Гипотезы'],
  ['Попутный ветер', 'Прототип', 'Интервью', 'Обновление'],
  ['Проверка курса', 'Аналитика', 'Эксперименты', 'Обратная связь'],
  ['Следы ошибок', 'Zero bug', 'Техдолг', 'Поставка'],
  ['На всех парусах', 'Первый вход', 'Анкета', 'Уведомления'],
  ['Ключи от каюты', 'Доступ', 'Профиль', 'Проверка'],
  ['Большая волна', 'Миграция', 'Виджеты', 'Согласия'],
  ['Машинное отделение', 'Тесты', 'Нагрузка', 'Архитектура'],
  ['Короткий путь', 'Скорость', 'Новая версия', 'API'],
  ['Узкие места', 'Телеметрия', 'Мониторинг', 'Метрики'],
  ['Новые берега', 'Партнёры', 'Запуски', 'Интеграции'],
  ['Инженерия', 'Среда', 'Боты', 'Инструменты'],
  ['На финише', 'Обновления', 'Масштаб', 'Новый путь'],
  ['Надёжность', 'Сертификаты', 'Стенд', 'Автотесты'],
  ['За горизонтом', 'Проработка', 'Разработка', 'Проверка'],
  ['Финальный рывок', 'Аналитика', 'Поставка', 'Вне плана']
].map(([title,...targets])=>({title,targets,tip:'Какая история запомнилась команде?'}))

function requireText(s) {
  if(typeof s!=='string'|| !s.trim()) throw Error('Пустое название в данных встречи')
  return s.trim()
}

function getHistory({history=[]}) {
  const unique=new Map(history.map(item=>[item.sprintName,item]))
  const sum=key=>Array.from(unique.values()).reduce((v,h)=>v+(Number(h[key])||0),0)
  return {sprints:unique.size,done:sum('goalsDone'),total:sum('goalsTotal'),sp:sum('completedSp')}
}

// No raw export data goes into a browser snapshot, including the original keys.
export function loadContent(fleet=null, meeting={}) {
  const teams=fleet ? fleet.teams.map(t=>requireText(t.name)) : ['Алые паруса','Синий прилив']
  if(teams.length!==2) throw Error('Нужны два экипажа')
  const history=fleet ? fleet.teams.map(getHistory) : []
  const crew=fleet ? fleet.teams.flatMap((t,team)=>t.crew.map((p,i)=>({
    id:createHash('sha256').update(JSON.stringify([t.social?.teamId??team,requireText(p.id)])).digest('hex').slice(0,20),
    team,name:requireText(p.name),nick:String(p.nick||'').trim(),
    profile:profiles[(team*9+i)%profiles.length],color:i<12 ? 0 : i%5+1
  }))) : names.map(([name,nick],i)=>({id:'demo-'+i,team:+(i>=9),name,nick,profile:profiles[i],color:0}))
  if(new Set(crew.map(c=>c.id)).size!==crew.length) throw Error('Повтор ID внутри экипажа')
  const waves=meeting.waves??demoWaves
  if(!Array.isArray(waves)||waves.length!==16) throw Error('Ожидается 16 пачек')
  const keys=new Set()
  for(const w of waves) {
    requireText(w.title)
    if(!Array.isArray(w.targets)||w.targets.length!==3) throw Error('Ожидается три цели в пачке')
    w.targets.forEach(requireText)
    if(w.details!=null){
      if(!Array.isArray(w.details)||w.details.length!==3) throw Error('Укажите пояснение для каждой из трёх целей')
      w.details.forEach(requireText)
    }
    if(w.tip!=null)requireText(w.tip)
    for(const key of (w.refs||[]).flat()) {
      requireText(key)
      if(keys.has(key)) throw Error('Одна работа указана дважды')
      keys.add(key)
    }
  }
  if(meeting.referenceCount!=null && keys.size!==meeting.referenceCount) throw Error('Проверьте число ключей')
  const goals=meeting.goals??[]
  if(!Array.isArray(goals)||goals.length>50||goals.some(g=>requireText(g).length>240))
    throw Error('Ожидается до 50 целей длиной до 240 символов')
  return {teams,crew,history,waves,goals:goals.map(requireText),awards:meeting.awards??{}}
}
