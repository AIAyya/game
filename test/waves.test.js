import test from 'node:test'
import assert from 'node:assert/strict'
import {battle,journalEntry} from '../public/waves.js'

const w={
  title:'Карта бухты',targets:['Номер причала','Глубины','Маяки'],
  initiatives:['Посадка в порту','Обход рифов','Навигация в тумане'],
  epics:[
    [{title:'Схема <порта>',key:'PORT-1'},{title:'Маршрут к трапу',key:'A&B'}],
    [{title:'Карта рифов'}],[{title:'Проверка огней'}]
  ],
  tip:'Только капитану'
}
const row={wave:0,results:['won','skipped','escaped']}
const state={wave:0,phase:'intro',remaining:2,enemies:[{hp:20},{hp:20},{hp:20}]}

test('the intro keeps lane order and collapses a shared initiative',()=>{
  const intro=battle(state,{waves:[w]})
  assert.match(intro,/Посадка в порту.*Обход рифов.*Навигация в тумане/)
  assert.doesNotMatch(intro,/Только капитану|PORT-1/)
  const shared=battle(state,{waves:[{...w,initiatives:Array(3).fill('Обход рифов')}]})
  assert.equal(shared.match(/Обход рифов/g).length,1)
})

test('the battle header retains defeated names, then shows all three results',()=>{
  const fight=battle({...state,phase:'fight',enemies:[{hp:2},{hp:0},{hp:2}]},{waves:[w]})
  assert.match(fight,/Глубины/)
  assert.doesNotMatch(fight,/Номер причала|Маяки/)
  const result=battle({...state,phase:'result',journal:[row]},{waves:[w]})
  assert.match(result,/won">Номер причала.*skipped">Глубины.*escaped">Маяки/)
})

test('logbook shows work under its own target, escapes imported text and supports older routes',()=>{
  const entry=journalEntry(row,w)
  assert.match(entry,/Номер причала.*Вспомнили.*Посадка в порту.*PORT-1.*&lt;порта&gt;.*A&amp;B.*Маршрут к трапу.*Глубины.*Пропуск.*Карта рифов.*Маяки.*Ушли в море.*Проверка огней/)
  assert.doesNotMatch(entry,/Только капитану|<порта>/)
  const legacy={title:w.title,targets:w.targets,details:['План посадки','Пролив','Огни'],refs:['internal-id']}
  assert.match(journalEntry(row,legacy),/План посадки.*Пролив.*Огни/)
  assert.doesNotMatch(journalEntry(row,legacy),/internal-id|undefined/)
  assert.match(battle(state,{waves:[legacy]}),/НА ГОРИЗОНТЕ.*Карта бухты/)
})

test('the quarterly page contains only the four attacks of the current quarter',()=>{
  const waves=Array.from({length:8},(_,i)=>({...w,title:'Рейс '+i}))
  const journal=waves.map((_,wave)=>({...row,wave}))
  const html=battle({...state,wave:7,phase:'summary',journal},{waves,chapters:['Весна','Лето']})
  assert.match(html,/Лето.*Рейс 4.*Рейс 5.*Рейс 6.*Рейс 7/)
  assert.doesNotMatch(html,/Рейс [0-3]/)
  assert.equal(html.match(/<span /g).length,12)
})
