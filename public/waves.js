import {esc} from './icons.js'

const chapters=['Первые следы','Новые способы входа','Узкие места','Финишная прямая']
const outcome={won:'Вспомнили',skipped:'Пропуск',escaped:'Ушли в море'}

function heading(wave, title) {
  return 'Q'+(Math.floor(wave/4)+1)+' · '+(wave%4+1)+'/4 · '+esc(title)
}

function chips(targets,results,onlyDefeated=false){
  return targets.map((target,i)=>{
    const status=results?.[i]||''
    if(onlyDefeated && !status)return ''
    return '<span class="'+status+'">'+esc(target)+'</span>'
  }).join('')
}

export function journalEntry(row,w) {
  return '<details class="entry"><summary>'+heading(row.wave,w.title)+'</summary>'+
    w.targets.map((target,i)=>{
      const initiative=w.initiatives?.[i]
      const items=w.epics?.[i]
      const list=items?'<ul>'+items.map(({title,key})=>
        '<li>'+(key?'<code>'+esc(key)+'</code> ':'')+esc(title)+'</li>'
      ).join('')+'</ul>':''
      return '<article><p><b>'+esc(target)+'</b> · '+outcome[row.results[i]]+'</p>'+
        (initiative?'<div class="initiative">'+esc(initiative)+'</div>':'')+
        (w.details?'<p>'+esc(w.details[i])+'</p>':'')+list+'</article>'
    }).join('')+'</details>'
}

function announcement(w,timing){
  const initiatives=w.initiatives??[w.title]
  // Show a shared initiative once. Otherwise align each title with its lane.
  const columns=new Set(initiatives).size===1?[initiatives[0]]:initiatives
  return '<div class="callout incoming dark"><small>НА ГОРИЗОНТЕ · '+timing+' с</small><div>'+
    columns.map(title=>'<span>'+esc(title)+'</span>').join('')+'</div></div>'
}

export function battle(s,c){
  const q=Math.floor(s.wave/4), w=c.waves[s.wave]
  const timing=Math.max(0,Math.ceil(s.remaining))
  if(s.phase==='summary')return '<section class="board paper quarterly"><small>ПИРАТСКИЙ ВЕСТНИК  /  '+(q+1)+' ИЗ 4</small><h2>'+esc(c.chapters?.[q]??chapters[q])+'</h2>'+
    s.journal.filter(r=>Math.floor(r.wave/4)===q).map(r=>'<div class="summary-row"><b>'+esc(c.waves[r.wave].title)+'</b><div>'+chips(c.waves[r.wave].targets,r.results)+'</div></div>').join('')+
    '<p class="small">Страница возвращена · '+timing+' с</p></section>'
  const finished=s.phase==='result'
  const results=finished?s.journal.find(r=>r.wave===s.wave)?.results:s.enemies.map(e=>e.hp===0?'won':'')
  // Living enemies have their names on the island. Keep names visible as they fall.
  const badges=chips(w.targets,results,!finished)
  let callout=''
  if(s.phase==='intro')callout=announcement(w,timing)
  if(finished)callout='<div class="callout dark">'+(s.wave===3&&s.note?'Нашли записку · Cookie_not_found':'В журнале появилась запись')+' · '+timing+' с</div>'
  return '<div class="mission attack dark"><strong>'+heading(s.wave,w.title)+'</strong>'+
    (badges?'<div class="targets">'+badges+'</div>':'')+'</div>'+callout
}
