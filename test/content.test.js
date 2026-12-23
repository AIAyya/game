import test from 'node:test'
import assert from 'node:assert/strict'
import { loadContent } from '../server/content.js'

test('the Bay assigns outfits by numeric ID order within each crew, preserving card order and twins',()=>{
  const member=(id,nick)=>({id,name:'Пират '+id,nick,selected:true})
  const teams=[
    {name:'Запад',crew:[member('p10',' Шторм '),member('p2','Маяк'),member('p1','Шквал')]},
    {name:'Восток',crew:[member('p10','Шторм'),member('p20','Парус')]}
  ]
  const {crew}=loadContent({teams})
  assert.deepEqual(crew.map(c=>[c.nick,c.profile]),[
    ['Шторм',2],['Маяк',1],['Шквал',0],['Шторм',0],['Парус',1]
  ])
  assert.notEqual(crew[0].id,crew[3].id)
  const reordered=loadContent({teams:teams.map(t=>({...t,crew:t.crew.toReversed()}))})
  for(const card of crew)assert.deepEqual(reordered.crew.find(c=>c.id===card.id),card)
  assert.equal(teams[0].crew[0].nick,' Шторм ')
})

test('two teams, personal nicknames, no raw export or double counting', () => {
  for (const n of [5,6]) {
    const teams = [9,7].map((size, t) => ({
      name:'Флот '+t, social:{teamId:'id'+t, editions:[{feedback:'секрет'}]},
      crew:Array.from({length:size}, (_,i)=>({id:String(i), name:'А '+i,nick:' Гроза ',selected:false})),
      history:Array.from({length:n},(_,i)=>({sprintName:'Спринт '+(i+1), goalsDone:i===0?t+2:1, goalsTotal:i===0?t+2:2, completedSp:12})),
      metrics:{completedSp:12}
    }))
    const data=loadContent({teams})
    assert.equal(data.crew.length,16)
    assert.equal(new Set(data.crew.map(p=>p.id)).size,16)
    assert.equal(data.crew[0].nick,'Гроза')
    assert.deepEqual(data.history.map(h=>h.sprints),[n,n])
    assert.equal(data.history[0].sp,n*12)
    assert.deepEqual(data.history.map(h=>h.done),[n+1,n+2])
    assert.ok(!JSON.stringify(data).includes('секрет'))
  }
})
test('route has 48 positions and rejects broken or duplicate keys',()=>{
  const {waves}=loadContent()
  assert.equal(waves.flatMap(w=>w.targets).length,48)
  assert.throws(()=>loadContent(null,{waves:[]}))
  assert.throws(()=>loadContent(null,{waves:waves.map(w=>({...w,refs:[['1'],[],[]]}))}))
})
test('meeting validates counts, journal descriptions and the future goals',()=>{
  const {waves}=loadContent()
  const route=waves.map((wave,i)=>({...wave,refs:[['group-'+i],[],[]]}))
  assert.equal(loadContent(null,{waves:route,referenceCount:16}).waves.length,16)
  assert.throws(()=>loadContent(null,{waves:route,referenceCount:15}))
  assert.throws(()=>loadContent(null,{waves:waves.map(w=>({...w,details:['missing']}))}))
  assert.throws(()=>loadContent(null,{goals:['а'.repeat(241)]}))
  assert.throws(()=>loadContent(null,{goals:Array(51).fill('Горизонт')}))
  assert.deepEqual(loadContent(null,{goals:[' Цель ']}).goals,['Цель'])
})

test('initiatives and work items follow the same three lanes as the names',()=>{
  const {waves}=loadContent()
  const wave={title:'Переход', targets:['Риф','Чайка','Залив'],
    initiatives:['Обход рифов','Наблюдение за птицами','Поиск стоянки'],
    epics:[[{title:'Карта',key:'MAP-1'},{title:'Глубины',key:'MAP-2'}],[{title:'Птицы'}],[{title:'Стоянка'}]]}
  const route=changes=>loadContent(null,{waves:[{...wave,...changes},...waves.slice(1).map(({title,targets})=>({title,targets}))]})
  assert.deepEqual(route({}).waves[0].epics[0],wave.epics[0])
  assert.throws(()=>route({initiatives:['Только одна']}))
  assert.throws(()=>route({initiatives:['Карта','  ','Порт']}))
  assert.throws(()=>route({epics:[wave.epics[0]]}))
  assert.throws(()=>route({epics:[[],...wave.epics.slice(1)]}))
  assert.throws(()=>route({epics:[[{title:' '}],...wave.epics.slice(1)]}))
  assert.throws(()=>route({epics:[wave.epics[0],wave.epics[0],wave.epics[2]]}))
  assert.throws(()=>route({epics:[[{title:'Глубины',key:' '}],...wave.epics.slice(1)]}))
})
