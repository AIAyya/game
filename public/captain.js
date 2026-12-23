import { esc, icon } from './icons.js'
import { drawPirate } from './art.js'

const stages = {
  lobby: 'Сбор экипажа', practice: 'Пристрелка', battle: 'Оборона причала', boss: 'Кракен',
  awards: 'Награждение', mic: 'Свободный микрофон', goals: 'Общий курс', finale: 'Финал'
}
const phases = { intro: 'Анонс', fight: 'Бой', result: 'Итог', summary: 'Обзор квартала' }
const tabs = { flow: 'Встреча', crew: 'Экипаж', awards: 'Награды', mic: 'Слово', goals: 'Цели' }
const statuses = { online: 'В игре', held: 'Бронь', free: 'Свободен' }
const names = p => [p.nick, p.name].filter(Boolean).join(' · ')
const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`
const button = (cmd, label, style = 'secondary', id = '') =>
  `<button type="button" class="${style}" data-cmd="${cmd}" data-id="${esc(id)}">${label}</button>`
const transition = stage => button('stage', 'Перейти · ' + stages[stage], 'primary', stage)
const empty = { title: '', body: '', thanks: '' }
const fields = Object.keys(empty)
const same = (a, b) => fields.every(k => a[k] === b[k])
const nextLabels = {
  lobby: 'К пристрелке', practice: 'Начать оборону', boss: 'К наградам',
  awards: 'К микрофону', mic: 'К целям', goals: 'Завершить встречу'
}

function mount(panel) {
  panel.innerHTML = `
    <div class="cp-head">
      <h2>${icon('helm')} Пульт капитана</h2>
      <button class="round dark" type="button" data-cmd="close" aria-label="Закрыть пульт">${icon('close')}</button>
    </div>
    <div class="cp-bar cp-row">
      <div><strong id="cp-current"></strong><small id="cp-count"></small></div>
      ${button('pause', 'Пауза')}
    </div>
    <nav class="tabs cp-tabs" aria-label="Разделы пульта">
      ${Object.entries(tabs).map(([id, name]) => button('tab', name, '', id)).join('')}
    </nav>
    <div class="cp-scroll">
      <section data-tab="flow">
        <div class="cp-buttons">${button('next', '', 'primary')}${button('repeat', 'Повторить')}</div>
        <div id="cp-scene" class="cp-box"></div>
        <div id="cp-power" class="cp-box">
          <h3>Сила волны</h3>
          <label>Число стрелков
            <select id="cp-shooters">${option(0,'Автоматически')}${Array.from({ length: 20 }, (_, i) =>
              option(i+1, `${i+1} · ${(i+1)*40} HP на монстра`)).join('')}</select>
          </label>
          <p class="small" id="cp-health"></p>
        </div>
        <div class="cp-box">
          <h3>Перейти к этапу</h3>
          <div class="cp-inline">
            <select aria-label="Этап встречи" id="cp-jump">
              ${Object.entries(stages).map(([id, label]) => option(id, label)).join('')}
            </select>${button('jump','Перейти')}
          </div>
          <p class="small">Выбранный этап начнётся сначала. Пауза удерживает текущий момент.</p>
        </div>
        <div id="cp-history"></div>
      </section>
      <section data-tab="crew" hidden>
        <div class="cp-box">
          <h3 id="cp-roster-count"></h3>
          <p class="small">Бронь держится 90 секунд после обрыва связи. Освободите место, если пират выбран по ошибке.</p>
        </div>
        <details id="cp-merge-box" class="cp-box">
          <summary>Объединить двух пиратов</summary>
          <p class="small">Если один человек есть в двух командах, сохраните его первую карточку. Оба места должны быть свободны.</p>
          <label>Сохранить<select id="cp-keep"></select></label>
          <label>Присоединить<select id="cp-other"></select></label>
          <div class="cp-buttons">${button('merge','Объединить','alert')}</div>
        </details>
        <div id="cp-team"></div>
      </section>
      <section data-tab="awards" hidden>
        <div class="cp-row"><strong id="cp-tally"></strong>${button('unshown','Следующий без награды','cp-short')}</div>
        <label>Пират<select id="cp-hero"></select></label>
        <div id="cp-award-edit">
          <label>Награда<input id="cp-title" maxlength="120" placeholder="Например, «Мастер парусов»"></label>
          <label>Вклад за год<textarea id="cp-body" rows="3" maxlength="2000" placeholder="Что сделал пират"></textarea></label>
          <label>Слова благодарности<textarea id="cp-thanks" rows="2" maxlength="1000" placeholder="За что скажем спасибо"></textarea></label>
        </div>
        <div class="cp-row"><span class="small" id="cp-draft"></span>${button('saveAward','Сохранить')}</div>
        <div class="cp-box cp-preview">
          <div class="cp-tag">Предпросмотр · только для вас</div>
          <div class="cp-stamp"><canvas width="120" height="120"></canvas><div id="cp-signature"></div></div>
          <h3 id="cp-preview-title"></h3><p id="cp-preview-body"></p><p id="cp-preview-thanks"></p>
        </div>
        <div class="cp-buttons" id="cp-award-buttons">
          ${button('showAward','Показать всем','primary')}${button('oral','Устно')}
        </div>
        <div class="cp-buttons" id="cp-go-awards">${transition('awards')}</div>
        <p id="cp-on-air" class="small"></p>
      </section>
      <section data-tab="mic" hidden>
        <div id="cp-stage-mic" class="cp-buttons">${transition('mic')}</div>
        <div class="cp-box">
          <h3>Голос экипажа</h3>
          <p class="small">Говорим в общем созвоне. Здесь видно, чья сейчас очередь.</p>
          <div id="cp-speaker"></div>
        </div>
        <div id="cp-hands"></div>
        <div id="cp-others"></div>
      </section>
      <section data-tab="goals" hidden>
        <div class="cp-box">
          <h3>Курс на 2027 год</h3>
          <p class="small">Каждая строка — одна цель. Уже открытые цели останутся на карте.</p>
          <ol id="cp-revealed"></ol>
        </div>
        <label>Ещё не объявлено<textarea id="cp-list" rows="7" placeholder="Добавьте будущие цели"></textarea></label>
        <div class="cp-row"><span class="small" id="cp-list-state"></span>${button('saveGoals','Сохранить')}</div>
        <div class="cp-buttons" id="cp-stage-goals">${transition('goals')}</div>
        <div class="cp-buttons" id="cp-end">${button('reveal','Открыть цель','primary')}${button('next','Завершить')}</div>
        <div class="cp-note" id="cp-upcoming"></div>
      </section>
    </div>`

  const $ = name => panel.querySelector('#cp-' + name)
  const control = cmd => panel.querySelector('[data-cmd="' + cmd + '"]')
  const scroll = panel.querySelector('.cp-scroll')
  const scrollPositions = {}
  const drafts = new Map()
  const markup = new WeakMap()
  let selected = '', tab = 'flow', goalDraft = null, jumpStage = null
  let state, content, send, toast
  const act = (action, data) => send({ type: 'admin', action, ...data })
  const card = id => state.crew.find(c => c.id === id)
  const teams = p => (p.teams ?? [p.team]).map(i => content.teams[i]).join(' + ')
  const label = p => `${names(p)} • ${teams(p)}`
  const draft = id => state.admin.awards[id] ?? empty
  const pending = () => state.admin.goals.slice(state.goals.length)

  // Keep the focused fields mounted, even on a full state sent after reconnect.
  function html(name, value) {
    const node = $(name)
    if (markup.get(node) === value) return
    const previous = node.value
    node.innerHTML = value
    if (node.tagName === 'SELECT' && previous) node.value = previous
    markup.set(node, value)
  }

  function text(el, value) {
    if (el.textContent !== value) el.textContent = value
  }

  function meeting() {
    const { stage, wave, phase, boss, players, shooters } = state
    const battle = stage === 'battle'
    const noShots = battle && phase === 'intro' && !shooters
    const count = state.admin.override ?? (stage === 'lobby' ? players.length : shooters)
    $('power').hidden = !['lobby','practice','battle'].includes(stage)
    if (document.activeElement !== $('shooters')) $('shooters').value = state.admin.override ?? 0
    text($('health'), count ? `Расчёт на ${count} чел. · по ${count * 40} HP. Изменения действуют с новой тройки.` :
      'В авторежиме считаем тех, кто выстрелил минимум дважды. До пристрелки учитываем всех на поле.')
    const next = control('next')
    next.hidden = stage === 'finale'
    text(next, battle ? ({ intro:'Пропустить тройку',fight:'Пропустить тройку',
      result:'Дальше',summary:wave === 15 ? 'К Кракену' : 'К следующей волне' })[phase] : nextLabels[stage] ?? '')
    control('repeat').hidden = !['practice','battle','boss'].includes(stage)
    if (jumpStage !== stage) {
      jumpStage = stage
      $('jump').value = stage
    }
    const pack = content.waves[wave]
    if (battle) {
      html('scene', `
        <div class="cp-tag">Квартал ${1+Math.floor(wave/4)} · Тройка ${1+wave%4} из 4</div>
        <h3>${esc(pack.title)}</h3>
        <ol class="cp-targets">${pack.targets.map((name,i)=>`<li><strong>${esc(name)}</strong>`+
          (pack.initiatives?`<div class="small">${esc(pack.initiatives[i])}</div>`:'')+'</li>').join('')}</ol>
        ${pack.tip?`<p class="cp-note">${esc(pack.tip)}</p>`:''}
        ${noShots ? '<p class="cp-warn">Нет активных стрелков. Вернитесь к бочке или задайте число вручную и снимите паузу.</p><div class="cp-buttons">'+transition('practice')+'</div>' : ''}
      `)
    } else if (boss) {
      const holder = card(boss.carrier)
      html('scene', `<h3>Последняя крошка</h3><p>${boss.death ? 'Кракен повержен!' :
        boss.tame ? 'Пора добить Кракена саблей. Подойдите и нажмите E.' :
        holder ? 'Печеньку несёт ' + esc(names(holder)) + '. Нажмите E у Кракена.' :
        'Печенька у бочек с провизией. Подобрать и покормить Кракена можно на E.'}</p>
        ${boss.tame ? '' : '<div class="cp-buttons">'+(boss.hint ? '' : button('hint','Дать подсказку','primary'))+button('resetCookie','Вернуть печеньку')+'</div>'}`)
    } else {
      const tip = {
        lobby: 'Проверьте состав экипажей. Начните с пристрелки или перейдите сразу к обороне.',
        practice:'Попросите всех выстрелить по бочке хотя бы дважды. Удерживайте правую кнопку мыши.',
        awards: 'Вызывайте героев по одному и поблагодарите каждого пирата.',
        mic: 'Дайте слово тем, кто поднял руку.',
        goals: 'Открывайте цели по одной или расскажите о них устно.',
        finale: 'Выпуск готов! Можно сделать общий снимок.'
      }
      html('scene', `<h3>${stages[stage]}</h3><p>${tip[stage]}</p>${tabs[stage] ?
        '<div class="cp-buttons">'+button('tab', 'Открыть · ' + tabs[stage], 'primary', stage)+'</div>' : ''}`)
    }
    html('history', content.history?.length ? `<div class="cp-box"><h3>Журнал плавания</h3>${content.history.map((h,i) =>
      `<div class="cp-line"><strong>${esc(content.teams[i])}</strong>${esc(h.sprints)} спр. · ${esc(h.done)}/${esc(h.total)} целей · ${esc(h.sp)} SP</div>`).join('')}</div>` : '')
  }

  function row(p, action, title) {
    return `<div class="cp-row cp-line"><div><strong>${esc(names(p))}</strong>
      <span class="small">${esc(teams(p))} · ${statuses[p.status]} · №${state.crew.indexOf(p)+1}</span></div>
      ${action ? button(action, title, 'secondary', p.id) : ''}</div>`
  }

  function roster() {
    const { crew, players, journal, admin } = state
    const held = crew.filter(p => p.status === 'held').length
    text($('roster-count'), `${players.length} на борту · ${held} на брони · ${20 - players.length - held} мест`)
    const eligible = crew.filter(p => p.status === 'free' && !p.teams)
    $('merge-box').hidden = state.stage !== 'lobby' || !!journal.length || !!admin.shown.length
    const options = list => option('', 'Выберите пирата') + list.map(p => option(p.id, label(p))).join('')
    html('keep', options(eligible))
    const keep = card($('keep').value)
    html('other', options(eligible.filter(p => keep && p.team !== keep.team)))
    control('merge').disabled = !keep || !$('other').value
    html('team', crew.map(p => row(p, p.status !== 'free' && 'free', 'Освободить')).join(''))
  }

  function awards() {
    const { crew, admin, award, stage } = state
    const todo = crew.filter(p => !admin.shown.includes(p.id))
    const buttons = $('award-buttons')
    buttons.hidden = stage !== 'awards' || !crew.length
    $('go-awards').hidden = stage === 'awards'
    text($('tally'), `Благодарности · ${admin.shown.length} из ${crew.length}`)
    control('unshown').disabled = !todo.length
    text($('on-air'), award ? 'На экране · ' + label(card(award.id)) : 'Награду можно показать на этапе награждения. Для устной благодарности покажем только пирата.')
    const person = card(selected) ?? todo[0] ?? crew[0]
    html('hero', crew.map((p, i) => option(p.id,
      `${admin.shown.includes(p.id) ? '✓ ' : ''}${i+1}. ${label(p)}${drafts.has(p.id) ? ' *' : ''}`)).join(''))
    $('award-edit').hidden = !person
    panel.querySelector('.cp-preview').hidden = !person
    if (!person) {
      control('saveAward').disabled = true
      text($('draft'), 'Экипаж пока пуст')
      return
    }
    selected = person.id
    if ($('hero').value !== selected) $('hero').value = selected
    const data = drafts.get(selected) ?? draft(selected)
    const changed = !same(data, draft(selected))
    const hasText = fields.some(k => data[k].trim())
    for (const field of fields) {
      if ($(field).value !== data[field]) $(field).value = data[field]
      text($('preview-' + field), data[field].trim())
    }
    text($('draft'), changed ? 'Есть несохранённые правки' : hasText ? 'Черновик сохранён' : 'Можно поблагодарить устно')
    control('saveAward').disabled = !changed
    control('showAward').disabled = changed || !hasText
    html('signature', `<strong>${esc(names(person))}</strong><p class="small">${esc(teams(person))} · ${statuses[person.status]}</p>`)
    const canvas = panel.querySelector('canvas')
    const stamp = person.profile + '/' + person.color
    if (canvas.dataset.stamp !== stamp) {
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0,0,120,120)
      drawPirate(ctx, { ...person, x:60, y:108, height:96 })
      canvas.dataset.stamp = stamp
    }
  }

  function mic() {
    const { speaker, stage, hands, crew } = state
    $('stage-mic').hidden = stage === 'mic'
    html('speaker', speaker ? row(card(speaker), 'stop', 'Завершить слово') : '<p class="cp-note">Сейчас никто не выступает.</p>')
    html('hands', `<h3>Подняли руку · ${hands.length}</h3>` +
      hands.map(id => row(card(id),'speak','Дать слово')).join(''))
    const ready = crew.filter(p => p.status === 'online' && p.id !== speaker && !hands.includes(p.id))
    html('others', stage === 'mic' && ready.length ? '<h3>Остальные на борту</h3>' +
      ready.map(p => row(p, 'speak','Дать слово')).join('') : '')
  }

  function goals() {
    const open = state.goals
    html('revealed', open.map(g => '<li>' + esc(g) + '</li>').join(''))
    const list = pending()
    const value = goalDraft ?? list.join('\n')
    if ($('list').value !== value) $('list').value = value
    const changed = goalDraft !== null
    text($('list-state'), changed ? 'Есть несохранённые правки' : `Открыто · ${open.length} из ${state.admin.goals.length}`)
    control('saveGoals').disabled = !changed
    control('reveal').disabled = changed || !list.length
    $('stage-goals').hidden = state.stage === 'goals'
    $('end').hidden = state.stage !== 'goals'
    text($('upcoming'), changed ? 'Сохраните список перед показом.' :
      list.length ? 'Следующая цель · ' + list[0] : 'Больше целей нет. Можно завершить встречу устно.')
  }

  function render() {
    const { stage, wave, phase, paused, remaining, players } = state
    const battle = stage === 'battle'
    text($('current'), (paused ? 'Пауза · ' : '') + (battle ? 'Тройка ' + (wave+1) + '/16' : stages[stage]))
    text($('count'), (battle ? phases[phase] + ' · ' + Math.ceil(remaining) + ' с · ' : '') + players.length + ' на борту')
    text(control('pause'), paused ? 'Продолжить' : 'Пауза')
    control('pause').disabled = paused && (battle && !state.shooters || !players.length && ['practice','battle','boss'].includes(stage))
    const renderTab = { flow: meeting, crew: roster, awards, mic, goals }
    renderTab[tab]()
  }

  function switchTab(id) {
    scrollPositions[tab] = scroll.scrollTop
    tab = id
    for (const btn of panel.querySelectorAll('.cp-tabs button')) {
      const on = btn.dataset.id === tab
      btn.classList.toggle('chosen', on)
      btn.setAttribute('aria-pressed', String(on))
    }
    for (const body of panel.querySelectorAll('[data-tab]')) body.hidden = body.dataset.tab !== tab
    render()
    scroll.scrollTop = scrollPositions[tab] ?? 0
  }

  function showNext() {
    const { stage, wave, phase, boss } = state
    const skip = stage === 'battle' && ['intro', 'fight'].includes(phase)
    if (skip && !confirm('Пропустить тройку «' + content.waves[wave].title + '»?')) return
    if (boss && !boss.death && !confirm('Пропустить бой с Кракеном и перейти к наградам?')) return
    if (stage === 'goals' && !confirm('Завершить встречу и показать общую обложку?')) return
    if (stage === 'awards' && state.admin.shown.length < state.crew.length && !confirm('Не все пираты получили благодарность. Перейти к микрофону?')) return
    if (stage === 'mic' && (state.speaker || state.hands.length) && !confirm('Закрыть очередь выступающих и перейти к целям?')) return
    act('next')
  }

  panel.onclick = event => {
    const btn = event.target.closest('button[data-cmd]')
    if (!btn) return
    const { cmd, id } = btn.dataset
    switch (cmd) {
      case 'close':
        panel.hidden = true
        document.getElementById('captain')?.focus()
        break
      case 'tab': switchTab(id); break
      case 'jump':
      case 'stage': {
        const stage = id || $('jump').value
        if (confirm('Перейти к этапу «' + stages[stage] + '» с начала? Текущий этап прервётся.')) act('stage', { stage })
        break
      }
      case 'next': showNext(); break
      case 'repeat':
        if (confirm('Начать текущий бой или пристрелку заново?')) act(cmd)
        break
      case 'free':
        if (confirm('Освободить место пирата «' + label(card(id)) + '»?')) act(cmd, { id })
        break
      case 'merge': {
        const a = $('keep').value, b = $('other').value
        if (drafts.has(a) || drafts.has(b)) return toast('Сохраните правки обоих пиратов перед объединением.')
        if (confirm(`Объединить «${label(card(a))}» и «${label(card(b))}»? Останется первая карточка. Отменить слияние нельзя.`)) {
          act('merge', { id:a, otherId:b })
        }
        break
      }
      case 'saveAward': {
        const cleaned = Object.fromEntries(fields.map(k => [k, $(k).value.trim()]))
        drafts.set(selected, cleaned)
        act(cmd, { id:selected, ...cleaned })
        break
      }
      case 'oral':
      case 'showAward': act('showAward', { id:selected, oral:cmd === 'oral' }); break
      case 'unshown': {
        const crew = state.crew
        const start = crew.indexOf(card(selected)) + 1
        selected = [...crew.slice(start), ...crew.slice(0,start)].find(p => !state.admin.shown.includes(p.id)).id
        awards()
        break
      }
      case 'speak': act('speak', { id }); break
      case 'stop': act('speak', { id:null }); break
      case 'saveGoals': {
        const lines = goalDraft.split('\n').map(s => s.trim()).filter(Boolean)
        if (lines.length + state.goals.length > 50) return toast('Можно указать до 50 целей.')
        if (lines.some(s => s.length > 240)) return toast('Сократите каждую цель до 240 символов.')
        goalDraft = lines.join('\n')
        act(cmd, { goals:[...state.goals, ...lines] })
        break
      }
      case 'hint':
      case 'resetCookie':
      case 'reveal':
      case 'pause': act(cmd); break
    }
  }
  $('shooters').onchange = () => act('shooters', { count:Number($('shooters').value) })
  $('keep').onchange = $('other').onchange = roster
  $('hero').onchange = () => { selected = $('hero').value; awards() }
  $('award-edit').oninput = () => {
    const data = Object.fromEntries(fields.map(k => [k, $(k).value]))
    if (same(data, draft(selected))) drafts.delete(selected)
    else drafts.set(selected, data)
    awards()
  }
  $('list').oninput = () => {
    goalDraft = $('list').value === pending().join('\n') ? null : $('list').value
    goals()
  }

  let initialized = false
  return (s, c, dispatch, notify) => {
    state = s
    content = c
    send = dispatch
    toast = notify
    for (const [id, data] of drafts) {
      if (!card(id) || same(data, draft(id))) drafts.delete(id)
    }
    if (goalDraft === pending().join('\n')) goalDraft = null
    if (!initialized) {
      initialized = true
      switchTab('flow')
    } else render()
  }
}

let update
export function updateCaptain(state, content, send, toast) {
  const panel = document.getElementById('panel')
  if (!state?.admin) {
    panel.hidden = true
    panel.onclick = null
    panel.replaceChildren()
    update = null
    return
  }
  update ??= mount(panel)
  update(state, content, send, toast)
}
