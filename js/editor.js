window.FormEditor = C => {
  const { $, esc, L, uid, S, save } = C;
  const pane = () => $('paneEdit');
  let active = null;
  let focusNext = null;
  let entering = null;
  const logicOpening = new Set();
  const logicClosing = new Set();
  const outMQ = matchMedia('(min-width: 1100px)');

  const QUIZ_TYPES = ['single', 'multi', 'select', 'text', 'number', 'scale'];
  const qs = () => S.form.questions;
  const find = id => qs().find(q => q.id === id);
  const idx = id => qs().findIndex(q => q.id === id);
  const numOf = id => { let n = 0; for (const q of qs()) { if (q.type !== 'section') n++; if (q.id === id) return n; } return n; };

  const cap = value => { const text = String(value ?? ''); const at = text.search(/[а-яёa-z]/iu); return at < 0 ? text : text.slice(0, at) + text[at].toLocaleUpperCase('ru') + text.slice(at + 1); };
  const typeOptions = cur => Object.entries(L.TYPES).filter(([k]) => k !== 'section' || cur === 'section')
    .map(([k, [l]]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${cap(l)}</option>`).join('');

  const badges = q => {
    const out = [];
    if (q.required) out.push('<span class="tagx">Обязательный</span>');
    if (q.logic?.q) out.push('<span class="tagx acc"><i class="bx bx-git-branch"></i>Условие</span>');
    if (S.form.settings?.quiz && L.num(q.quiz?.points) > 0) out.push(`<span class="tagx acc"><i class="bx bx-trophy"></i>${L.num(q.quiz.points)} ${C.plural(L.num(q.quiz.points), 'балл', 'балла', 'баллов')}</span>`);
    return out.join('');
  };

  const optRow = (q, o, i) => {
    const quiz = S.form.settings?.quiz;
    const good = (q.quiz?.correct || []).includes(o.id);
    return `<li data-orow="${o.id}"><span class="o-mark ${q.type}">${q.type === 'select' ? i + 1 : ''}</span><input data-o="${o.id}" value="${esc(o.label)}" placeholder="Вариант ${i + 1}" maxlength="300">` +
      (quiz ? `<button class="icon-sm o-good" type="button" data-act="good" data-o="${o.id}" aria-pressed="${good}"><i class="bx bx-check"></i></button>` : '') +
      `<button class="icon-sm" type="button" data-act="odel" data-o="${o.id}"${(q.options || []).length < 2 ? ' disabled' : ''}><i class="bx bx-x"></i></button></li>`;
  };

  const numIn = (f, v, ph, o = {}) => `<input class="mini-in" type="number" data-f="${f}" value="${v ?? ''}" placeholder="${ph}"${o.min !== undefined ? ` min="${o.min}"` : ''}${o.max !== undefined ? ` max="${o.max}"` : ''}>`;

  const body = q => {
    const t = q.type;
    if (L.CHOICE.includes(t)) {
      const opts = q.options || [];
      return `<ol class="opts">${opts.map((o, i) => optRow(q, o, i)).join('')}${q.other && t !== 'select' ? `<li class="o-other"><span class="o-mark ${t}"></span><span class="mut">Другое: свой вариант</span><button class="icon-sm" type="button" data-act="other-off"><i class="bx bx-x"></i></button></li>` : ''}</ol>
        <div class="o-add"><button class="lnk" type="button" data-act="oadd"><i class="bx bx-plus"></i>Добавить вариант</button>${t !== 'select' && !q.other ? '<span class="mut">или</span><button class="lnk" type="button" data-act="other-on">Добавить «Другое»</button>' : ''}</div>
        ${t === 'multi' ? `<div class="q-row"><span class="mut">Выбрать можно</span><span class="mut">от</span>${numIn('min_sel', q.min_sel, '1', { min: 0, max: 100 })}<span class="mut">до</span>${numIn('max_sel', q.max_sel, 'Всех', { min: 1, max: 100 })}</div>` : ''}
        <p class="hint">Можно вставить список из буфера: каждая строка станет отдельным вариантом.</p>`;
    }
    if (t === 'range') return `<div class="q-row"><span class="mut">От</span>${numIn('min', q.min, '0')}<span class="mut">до</span>${numIn('max', q.max, '100')}</div>`;
    if (t === 'scale') {
      const min = L.num(q.min) ?? 1, max = L.num(q.max) ?? 5;
      return `<div class="q-row"><span class="mut">От</span><select class="sel sm" data-f="min">${[0, 1].map(v => `<option${v === min ? ' selected' : ''}>${v}</option>`).join('')}</select><span class="mut">до</span><select class="sel sm" data-f="max">${[2, 3, 4, 5, 6, 7, 8, 9, 10].map(v => `<option${v === max ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="q-row two"><input class="line-in" data-f="min_label" value="${esc(q.min_label || '')}" placeholder="Подпись к ${min}, например «совсем нет»" maxlength="60"><input class="line-in" data-f="max_label" value="${esc(q.max_label || '')}" placeholder="Подпись к ${max}, например «очень»" maxlength="60"></div>`;
    }
    if (t === 'number') return `<div class="q-row"><span class="mut">Допустимо от</span>${numIn('min', q.min, 'любого')}<span class="mut">до</span>${numIn('max', q.max, 'любого')}</div>`;
    if (t === 'text' || t === 'long') return `<div class="q-row"><span class="mut">Не длиннее</span>${numIn('max', q.max, t === 'long' ? '5000' : '500', { min: 1, max: t === 'long' ? 5000 : 500 })}<span class="mut">символов</span></div>`;
    if (t === 'file') return '<p class="hint"><i class="bx bx-paperclip"></i> До 5 файлов, каждый до 10 МБ. Файлы видят только участники организации.</p>';
    if (t === 'date') return '<p class="hint"><i class="bx bx-calendar"></i> Дата выбирается в календаре.</p>';
    if (t === 'email') return '<p class="hint"><i class="bx bx-envelope"></i> Адрес без @ и домена не пройдёт.</p>';
    if (t === 'phone') return '<p class="hint"><i class="bx bx-phone"></i> Цифры, пробелы, скобки, плюс и дефис.</p>';
    return '';
  };

  const quizBlock = q => {
    if (!S.form.settings?.quiz || !QUIZ_TYPES.includes(q.type)) return '';
    const pts = q.quiz?.points ?? '';
    const choice = L.CHOICE.includes(q.type);
    return `<div class="q-quiz"><div class="q-row"><i class="bx bx-trophy"></i><span>Баллы за верный ответ</span>${numIn('points', pts, '0', { min: 0, max: 100 })}</div>
      ${choice ? `<p class="hint">${(q.quiz?.correct || []).length ? 'Верные варианты отмечены галочкой.' : 'Верные варианты отмечаются галочкой справа.'}${q.type === 'multi' ? ' Баллы даются, только если выбраны все верные и ни одного лишнего.' : ''}</p>`
        : `<textarea class="line-in" data-f="accept" rows="2" placeholder="Верные ответы, каждый с новой строки">${esc((q.quiz?.accept || []).join('\n'))}</textarea><p class="hint">${q.type === 'text' ? 'Регистр и пробелы по краям не важны.' : 'Можно указать несколько вариантов.'}</p>`}</div>`;
  };

  const logicBlock = q => {
    const i = idx(q.id);
    const before = qs().slice(0, i).filter(x => x.type !== 'section' && x.type !== 'file');
    const l = q.logic;
    if (!l?.q && !before.length) return '';
    let panel = '';
    if (l?.q) {
      const ref = find(l.q);
      const refIdx = idx(l.q);
      const bad = !ref || refIdx > i;
      const ops = L.opsFor(ref?.type);
      const op = ops.some(o => o[0] === l.op) ? l.op : ops[0][0];
      const needV = !['answered', 'empty'].includes(op);
      let valCtl = '';
      if (needV) {
        if (ref && L.CHOICE.includes(ref.type)) valCtl = `<select class="sel" data-f="logic.v">${(ref.options || []).map(o => `<option value="${o.id}"${o.id === l.v ? ' selected' : ''}>${esc(o.label || 'Без текста')}</option>`).join('')}</select>`;
        else valCtl = `<input class="line-in" data-f="logic.v" value="${esc(l.v ?? '')}" placeholder="Значение" maxlength="200"${ref?.type === 'date' ? ' type="date"' : ''}>`;
      }
      panel = `<div class="q-logic on"><div class="q-row"><i class="bx bx-git-branch"></i><span>${q.type === 'section' ? 'Показывать раздел, если' : 'Показывать, если'}</span>
        <select class="sel" data-f="logic.q">${before.map(x => `<option value="${x.id}"${x.id === l.q ? ' selected' : ''}>${numOf(x.id)}. ${esc((x.title || 'Без названия').slice(0, 60))}</option>`).join('')}${bad ? '<option selected value="">Вопрос не найден</option>' : ''}</select>
        <select class="sel" data-f="logic.op">${ops.map(([k, t]) => `<option value="${k}"${k === op ? ' selected' : ''}>${cap(t)}</option>`).join('')}</select>
        ${valCtl}
        <button class="icon-sm" type="button" data-act="logic-off"><i class="bx bx-x"></i></button></div>
        ${bad ? '<p class="hint bad">Условие ссылается на вопрос ниже или удалённый вопрос, поэтому не сработает.</p>' : ''}
        ${q.type === 'section' ? '<p class="hint">Условие действует на все вопросы раздела, до следующего раздела.</p>' : ''}</div>`;
    }
    const state = l?.q && !logicOpening.has(q.id) ? ' open' : '';
    const closing = logicClosing.has(q.id) ? ' closing' : '';
    return `<div class="q-logic-slot${state}${closing}" data-logic="${q.id}">
      <button class="lnk logic-trigger" type="button" data-act="logic-on"><i class="bx bx-git-branch"></i>${q.type === 'section' ? 'Показывать раздел по условию' : 'Показывать по условию'}</button>
      <div class="q-logic-panel">${panel}</div>
    </div>`;
  };

  const card = q => {
    const [tl, ic] = L.TYPES[q.type] || L.TYPES.text;
    const sec = q.type === 'section';
    const n = sec ? '' : numOf(q.id);
    const mark = sec ? '<span class="qc-n sec"><i class="bx bx-bookmark"></i></span>' : `<span class="qc-n">${n}</span>`;
    if (q.id !== active) {
      return `<article class="qc${sec ? ' sec' : ''}" data-q="${q.id}" tabindex="0">
        <span class="qc-grip" data-grip><i class="bx bx-grid-vertical"></i></span>${mark}<div class="qc-t"><b>${esc(q.title || (sec ? 'Раздел без названия' : 'Без названия'))}</b><span class="qc-meta">${sec ? '<span>Раздел</span>' : `<span><i class="bx ${ic}"></i>${cap(tl)}</span>`}${badges(q)}</span></div>
      </article>`;
    }
    const i = idx(q.id);
    return `<article class="qc on${sec ? ' sec' : ''}" data-q="${q.id}">
      <div class="qc-top"><span class="qc-grip" data-grip><i class="bx bx-grid-vertical"></i></span>${mark}${sec ? '<span class="qc-kind">Раздел</span>' : `<select class="sel type-sel" data-f="type">${typeOptions(q.type)}</select>`}
        <span class="grow"></span>${sec ? '' : `<label class="tg"><input type="checkbox" data-f="required"${q.required ? ' checked' : ''}><i></i><span>Обязательный</span></label>`}</div>
      <textarea class="qc-title" data-f="title" rows="1" maxlength="500" placeholder="${sec ? 'Название раздела' : 'Вопрос'}">${esc(q.title || '')}</textarea>
      <textarea class="qc-desc" data-f="description" rows="1" maxlength="2000" placeholder="Пояснение, если необходимо">${esc(q.description || '')}</textarea>
      ${sec ? '' : `<div class="qc-body">${body(q)}</div>`}
      ${(sec ? '' : quizBlock(q)) + logicBlock(q)}
      <div class="qc-foot">
        <button class="icon-sm" type="button" data-act="up"${i === 0 ? ' disabled' : ''}><i class="bx bx-up-arrow-alt"></i></button>
        <button class="icon-sm" type="button" data-act="down"${i === qs().length - 1 ? ' disabled' : ''}><i class="bx bx-down-arrow-alt"></i></button>
        <span class="grow"></span>
        <button class="btn sm ghost" type="button" data-act="dup"><i class="bx bx-duplicate"></i><span>Копия</span></button>
        <button class="btn sm ghost bad" type="button" data-act="del"><i class="bx bx-trash"></i><span>Удалить</span></button>
      </div>
    </article>`;
  };

  const chips = (at, withSection) => Object.entries(L.TYPES).filter(([k]) => k !== 'section').map(([k, [label, ic]]) => `<button class="type-chip" type="button" data-add="${k}"${at === undefined ? '' : ` data-at="${at}"`}><i class="bx ${ic}"></i><span>${cap(label)}</span></button>`).join('') +
    (withSection ? `<button class="type-chip sec" type="button" data-add="section"${at === undefined ? '' : ` data-at="${at}"`}><i class="bx bx-bookmark"></i><span>Раздел</span></button>` : '');
  const gap = at => `<div class="gap" data-at="${at}"><button class="gap-btn" type="button" data-ins aria-expanded="false"><i class="bx bx-plus"></i></button><div class="pick" inert><div><div class="type-grid"></div></div></div></div>`;
  const autosize = el => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; };

  const cardRects = () => new Map([...pane().querySelectorAll('.qc[data-q]')].map(el => [el.dataset.q, el.getBoundingClientRect()]));
  const animateCardLayout = before => {
    if (!before || matchMedia('(prefers-reduced-motion: reduce)').matches || typeof Element.prototype.animate !== 'function') return;
    pane().querySelectorAll('.qc[data-q]').forEach(el => {
      const old = before.get(el.dataset.q);
      if (!old) return;
      const next = el.getBoundingClientRect();
      if (!next.width || !next.height) return;
      const dx = old.left - next.left;
      const dy = old.top - next.top;
      const sx = old.width / next.width;
      const sy = old.height / next.height;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < .01 && Math.abs(sy - 1) < .01) return;
      el.animate([
        { transformOrigin: 'top left', transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` },
        { transformOrigin: 'top left', transform: 'none' }
      ], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  };

  const outline = () => {
    const all = qs(), plain = all.filter(x => x.type !== 'section');
    const req = plain.filter(x => x.required).length, cond = all.filter(x => x.logic).length;
    const items = all.map(x => {
      const sec = x.type === 'section', on = x.id === active ? ' on' : '';
      const t = esc(x.title || (sec ? 'Раздел без названия' : 'Без названия'));
      return sec
        ? `<button type="button" class="ol-sec${on}" data-go="${x.id}"><i class="bx bx-bookmark"></i><span>${t}</span>${x.logic ? '<i class="bx bx-git-branch"></i>' : ''}</button>`
        : `<button type="button" class="ol-q${on}" data-go="${x.id}"><span class="ol-n">${numOf(x.id)}</span><span class="ol-t">${t}</span>${x.logic ? '<i class="bx bx-git-branch"></i>' : ''}${x.required ? '<b>*</b>' : ''}</button>`;
    }).join('');
    const facts = [`${plain.length} ${C.plural(plain.length, 'вопрос', 'вопроса', 'вопросов')}`];
    if (req) facts.push(`${req} ${C.plural(req, 'обязательный', 'обязательных', 'обязательных')}`);
    if (cond) facts.push(`${cond} с условием`);
    return `<div class="ed-side"><div class="rail-h"><b>Структура</b><span>${facts.join(', ')}</span></div>${all.length ? `<nav class="ol-list">${items}</nav>` : '<p class="rail-empty">Вопросы появятся здесь.</p>'}</div>`;
  };

  const render = () => {
    const f = S.form; if (!f) return;
    if (!active || !find(active)) active = qs()[0]?.id || null;
    const el = pane();
    const scroll = scrollY;
    const side = outMQ.matches;
    const list = qs().map((q, i) => (i ? gap(i) : '') + card(q)).join('');
    el.innerHTML = `<div class="bd${side ? ' bd-side' : ''}">${side ? `<aside class="bd-rail">${outline()}</aside>` : ''}<div class="bd-main">
      ${f.response_count ? `<p class="ed-note"><i class="bx bx-info-circle"></i>Уже есть ответы (${C.nf(f.response_count)}): удалённый вопрос или вариант пропадёт и из сводки.</p>` : ''}
      <header class="bd-head"><textarea class="qh-desc" data-h="description" rows="1" maxlength="4000" placeholder="Описание, если необходимо">${esc(f.description)}</textarea></header>
      ${qs().length ? `<div class="qlist" id="qList">${list}</div>` : '<div class="empty-q"><b>Вопросов пока нет</b><span>Первый вопрос добавляется ниже.</span></div>'}
      <section class="bd-add"><div class="bd-add-h"><b>Добавить вопрос</b><span>Новый вопрос появится в конце формы.</span></div><div class="type-grid">${chips(qs().length, true)}</div></section>
    </div></div>`;
    for (const id of [...logicOpening]) {
      const slot = el.querySelector(`.q-logic-slot[data-logic="${id}"]`);
      logicOpening.delete(id);
      if (slot) requestAnimationFrame(() => { if (slot.isConnected) slot.classList.add('open'); });
    }
    if (entering) {
      const added = el.querySelector(`.qc[data-q="${entering}"]`);
      entering = null;
      if (added && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        added.classList.add('qc-enter');
        added.addEventListener('animationend', () => added.classList.remove('qc-enter'), { once: true });
      }
    }
    el.querySelectorAll('textarea').forEach(autosize);
    scrollTo({ top: scroll });
    if (focusNext) {
      const t = focusNext === '#fTitle' ? document.getElementById('fTitle') : el.querySelector(focusNext);
      focusNext = null;
      if (t) { t.focus({ preventScroll: false }); if (t.setSelectionRange) t.setSelectionRange(t.value.length, t.value.length); }
    }
  };

  const changed = (structural, q) => {
    save();
    C.head();
    if (structural) render();
    else if (q) {
      const sum = pane().querySelector(`[data-q="${q.id}"] .qc-meta`);
      if (sum) sum.innerHTML = badges(q);
    }
    if (!structural) {
      const side = pane().querySelector('.ed-side'); if (side) side.outerHTML = outline();
    }
  };

  const newQuestion = type => {
    const q = { id: uid('q'), type, title: '', required: false };
    if (L.CHOICE.includes(type)) q.options = [{ id: uid('o'), label: '' }, { id: uid('o'), label: '' }];
    if (type === 'scale') { q.min = 1; q.max = 5; }
    if (type === 'range') { q.min = 0; q.max = 100; }
    return q;
  };
  const add = (type, at) => {
    const q = newQuestion(type);
    const i = active ? idx(active) : -1;
    qs().splice(at !== undefined ? at : i >= 0 ? i + 1 : qs().length, 0, q);
    active = q.id;
    entering = q.id;
    focusNext = `[data-q="${q.id}"] .qc-title`;
    changed(true);
    requestAnimationFrame(() => pane().querySelector(`[data-q="${q.id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  };

  const setType = (q, type) => {
    const wasChoice = L.CHOICE.includes(q.type), isChoice = L.CHOICE.includes(type);
    q.type = type;
    if (isChoice && !(q.options || []).length) q.options = [{ id: uid('o'), label: '' }, { id: uid('o'), label: '' }];
    if (!isChoice) { delete q.options; delete q.other; }
    if (type === 'select') delete q.other;
    ['min', 'max', 'min_label', 'max_label', 'min_sel', 'max_sel'].forEach(k => delete q[k]);
    if (type === 'scale') { q.min = 1; q.max = 5; }
    if (type === 'range') { q.min = 0; q.max = 100; }
    if (wasChoice !== isChoice || !QUIZ_TYPES.includes(type)) delete q.quiz;
    if (type === 'single' || type === 'select') { if (q.quiz?.correct?.length > 1) q.quiz.correct = q.quiz.correct.slice(0, 1); }
    for (const x of qs()) if (x.logic?.q === q.id) {
      const ops = L.opsFor(type);
      if (!ops.some(o => o[0] === x.logic.op)) x.logic.op = ops[0][0];
      if (isChoice !== wasChoice) x.logic.v = isChoice ? q.options[0].id : '';
    }
  };

  const setNum = (obj, key, v, lo, hi) => {
    const n = L.num(v);
    if (n === null) delete obj[key]; else obj[key] = Math.max(lo, Math.min(hi, n));
  };

  const onInput = e => {
    const t = e.target;
    if (t.matches('textarea')) autosize(t);
    if (t.dataset.h) { S.form[t.dataset.h] = t.value; save(); C.head(); return; }
    const cardEl = t.closest('[data-q]'); if (!cardEl) return;
    const q = find(cardEl.dataset.q); if (!q) return;
    if (t.dataset.o) {
      const o = q.options.find(x => x.id === t.dataset.o);
      if (o) o.label = t.value;
      return save();
    }
    const f = t.dataset.f; if (!f) return;
    if (f === 'title' || f === 'description') {
      if (t.value) q[f] = t.value; else delete q[f];
      if (f === 'title') {
        const item = pane().querySelector(`.ol-list [data-go="${q.id}"] ${q.type === 'section' ? 'span' : '.ol-t'}`);
        if (item) item.textContent = q.title || (q.type === 'section' ? 'Раздел без названия' : 'Без названия');
      }
      return save();
    }
    if (f === 'min_label' || f === 'max_label') { if (t.value.trim()) q[f] = t.value; else delete q[f]; return save(); }
    if (f === 'accept') {
      q.quiz = q.quiz || {};
      q.quiz.accept = t.value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 50);
      return save();
    }
    if (f === 'logic.v' && t.tagName === 'INPUT') { q.logic.v = t.value; return save(); }
  };

  const onChange = e => {
    const t = e.target;
    const cardEl = t.closest('[data-q]'); if (!cardEl) return;
    const q = find(cardEl.dataset.q); if (!q) return;
    const f = t.dataset.f; if (!f) return;
    if (f === 'type') { setType(q, t.value); return changed(true); }
    if (f === 'required') { q.required = t.checked; if (!q.required) delete q.required; return changed(false, q); }
    if (f === 'min' || f === 'max') {
      if (q.type === 'scale') { q[f] = +t.value; return changed(true); }
      if (q.type === 'range') { setNum(q, f, t.value, -1e9, 1e9); if (q.min !== undefined && q.max !== undefined && q.max <= q.min) q.max = q.min + 1; return changed(true); }
      if (q.type === 'number') { setNum(q, f, t.value, -1e12, 1e12); return changed(false, q); }
      setNum(q, f, t.value, 1, q.type === 'long' ? 5000 : 500); if (q[f] !== undefined) q[f] = Math.round(q[f]);
      return changed(false, q);
    }
    if (f === 'min_sel' || f === 'max_sel') { setNum(q, f, t.value, f === 'min_sel' ? 0 : 1, 100); if (q[f] !== undefined) q[f] = Math.round(q[f]); return changed(false, q); }
    if (f === 'points') {
      q.quiz = q.quiz || {};
      const n = L.num(t.value);
      if (n === null || n <= 0) delete q.quiz.points; else q.quiz.points = Math.min(100, Math.round(n * 100) / 100);
      return changed(false, q);
    }
    if (f === 'logic.q') {
      const ref = find(t.value);
      q.logic = { q: t.value, op: L.opsFor(ref?.type)[0][0], v: ref && L.CHOICE.includes(ref.type) ? ref.options?.[0]?.id || '' : '' };
      return changed(true);
    }
    if (f === 'logic.op') { q.logic.op = t.value; return changed(true); }
    if (f === 'logic.v') { q.logic.v = t.value; return changed(false, q); }
  };

  const onPaste = e => {
    const t = e.target;
    if (!t.dataset?.o) return;
    const text = e.clipboardData?.getData('text') || '';
    const lines = text.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (lines.length < 2) return;
    e.preventDefault();
    const q = find(t.closest('[data-q]').dataset.q);
    const i = q.options.findIndex(o => o.id === t.dataset.o);
    const cur = q.options[i];
    const fresh = lines.slice(cur.label ? 0 : 1).map(l => ({ id: uid('o'), label: l.slice(0, 300) }));
    if (!cur.label) cur.label = lines[0].slice(0, 300);
    q.options.splice(i + 1, 0, ...fresh);
    q.options = q.options.slice(0, 200);
    focusNext = `[data-o="${q.options[Math.min(q.options.length - 1, i + fresh.length)].id}"]`;
    changed(true);
  };

  const onKey = e => {
    const t = e.target;
    if (t.dataset?.o && e.key === 'Enter') {
      e.preventDefault();
      const q = find(t.closest('[data-q]').dataset.q);
      const i = q.options.findIndex(o => o.id === t.dataset.o);
      const o = { id: uid('o'), label: '' };
      q.options.splice(i + 1, 0, o);
      focusNext = `[data-o="${o.id}"]`;
      return changed(true);
    }
    if (t.dataset?.o && e.key === 'Backspace' && !t.value) {
      const q = find(t.closest('[data-q]').dataset.q);
      if (q.options.length < 2) return;
      e.preventDefault();
      const i = q.options.findIndex(o => o.id === t.dataset.o);
      removeOption(q, t.dataset.o);
      focusNext = `[data-o="${q.options[Math.max(0, i - 1)].id}"]`;
      return changed(true);
    }
    if (t.matches('.qc:not(.on)') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); activate(t.dataset.q, true); }
    if (t.matches('.qc-title') && e.key === 'Enter') e.preventDefault();
  };

  const removeOption = (q, oid) => {
    q.options = q.options.filter(o => o.id !== oid);
    if (q.quiz?.correct) q.quiz.correct = q.quiz.correct.filter(x => x !== oid);
    for (const x of qs()) if (x.logic?.q === q.id && x.logic.v === oid) x.logic.v = q.options[0]?.id || '';
  };

  const activate = (id, focus) => {
    if (active === id) return;
    const before = cardRects();
    active = id;
    if (focus) focusNext = `[data-q="${id}"] .qc-title`;
    render();
    animateCardLayout(before);
  };

  const onClick = async e => {
    const t = e.target;
    const hideMenus = () => pane().querySelectorAll('.gap.open').forEach(g => {
      g.classList.remove('open');
      const m = g.querySelector('.pick');
      m.inert = true;
      g.querySelector('[data-ins]').setAttribute('aria-expanded', 'false');
    });
    const ins = t.closest('[data-ins]');
    if (ins) {
      const g = ins.closest('.gap'), m = g.querySelector('.pick'), was = g.classList.contains('open');
      hideMenus();
      if (was) return;
      m.querySelector('.type-grid').innerHTML = chips(+g.dataset.at, true);
      void m.offsetWidth;
      m.inert = false;
      g.classList.add('open');
      ins.setAttribute('aria-expanded', 'true');
      return;
    }
    const a = t.closest('[data-add]');
    if (a) {
      hideMenus();
      return add(a.dataset.add, a.dataset.at !== undefined ? +a.dataset.at : undefined);
    }
    const go = t.closest('[data-go]');
    if (go) {
      const id = go.dataset.go;
      if (active !== id) {
        const before = cardRects();
        active = id;
        render();
        animateCardLayout(before);
      }
      requestAnimationFrame(() => pane().querySelector(`.qc[data-q="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      return;
    }
    const cardEl = t.closest('[data-q]');
    if (!cardEl) return;
    const q = find(cardEl.dataset.q);
    if (!cardEl.classList.contains('on')) return activate(q.id, true);
    const b = t.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, i = idx(q.id);
    if (act === 'oadd') {
      const o = { id: uid('o'), label: '' };
      q.options.push(o);
      focusNext = `[data-o="${o.id}"]`;
      return changed(true);
    }
    if (act === 'odel') { removeOption(q, b.dataset.o); return changed(true); }
    if (act === 'other-on') { q.other = true; return changed(true); }
    if (act === 'other-off') { delete q.other; return changed(true); }
    if (act === 'good') {
      q.quiz = q.quiz || {};
      const c = new Set(q.quiz.correct || []);
      if (c.has(b.dataset.o)) c.delete(b.dataset.o);
      else { if (q.type !== 'multi') c.clear(); c.add(b.dataset.o); }
      q.quiz.correct = [...c];
      if (!L.num(q.quiz.points)) q.quiz.points = 1;
      return changed(true);
    }
    if (act === 'logic-on') {
      if (logicClosing.has(q.id)) return;
      const before = qs().slice(0, i).filter(x => x.type !== 'section' && x.type !== 'file');
      const ref = before[before.length - 1];
      if (!ref) return;
      q.logic = { q: ref.id, op: L.opsFor(ref.type)[0][0], v: L.CHOICE.includes(ref.type) ? ref.options?.[0]?.id || '' : '' };
      logicOpening.add(q.id);
      return changed(true);
    }
    if (act === 'logic-off') {
      if (logicClosing.has(q.id)) return;
      const slot = cardEl.querySelector('.q-logic-slot');
      if (!slot) { delete q.logic; return changed(true); }
      const formId = S.form?.id;
      logicClosing.add(q.id);
      slot.classList.add('closing');
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        logicClosing.delete(q.id);
        if (S.form?.id !== formId) return;
        const current = find(q.id);
        if (!current) return;
        delete current.logic;
        changed(true);
      };
      const panel = slot.querySelector('.q-logic-panel');
      panel?.addEventListener('transitionend', e => {
        if (e.propertyName === 'max-height') finish();
      }, { once: true });
      setTimeout(finish, matchMedia('(prefers-reduced-motion: reduce)').matches ? 40 : 340);
      return;
    }
    if (act === 'up' && i > 0) { [qs()[i - 1], qs()[i]] = [qs()[i], qs()[i - 1]]; return changed(true); }
    if (act === 'down' && i < qs().length - 1) { [qs()[i + 1], qs()[i]] = [qs()[i], qs()[i + 1]]; return changed(true); }
    if (act === 'dup') {
      const copy = JSON.parse(JSON.stringify(q));
      copy.id = uid('q');
      if (copy.options) {
        const map = {};
        copy.options = copy.options.map(o => { const n = uid('o'); map[o.id] = n; return { ...o, id: n }; });
        if (copy.quiz?.correct) copy.quiz.correct = copy.quiz.correct.map(x => map[x] || x);
      }
      delete copy.key;
      qs().splice(i + 1, 0, copy);
      active = copy.id;
      entering = copy.id;
      focusNext = `[data-q="${copy.id}"] .qc-title`;
      return changed(true);
    }
    if (act === 'del') {
      const deps = qs().filter(x => x.logic?.q === q.id);
      if (deps.length || q.title) {
        const ok = await C.dialog({ title: q.type === 'section' ? 'Удалить раздел?' : 'Удалить вопрос?', text: deps.length ? `На него ссылаются условия показа (${deps.length}), они тоже удалятся.` : '', ok: 'Удалить', danger: true });
        if (!ok) return;
      }
      deps.forEach(x => delete x.logic);
      qs().splice(i, 1);
      active = qs()[Math.min(i, qs().length - 1)]?.id || null;
      return changed(true);
    }
  };

  let wired = false;
  const wire = () => {
    if (wired) return;
    wired = true;
    outMQ.addEventListener('change', () => { if (S.form && !pane().hidden) render(); });
    const el = pane();
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);
    el.addEventListener('paste', onPaste);
    let dragId = null, dropTo = null;
    const clearMarks = () => el.querySelectorAll('.drop-before, .drop-after, .drag').forEach(x => x.classList.remove('drop-before', 'drop-after', 'drag'));
    const lock = () => el.querySelectorAll('.qc[draggable=true]').forEach(c => { c.draggable = false; });
    el.addEventListener('pointerdown', e => { const g = e.target.closest('[data-grip]'); if (g) g.closest('.qc').draggable = true; });
    document.addEventListener('pointerup', lock);
    el.addEventListener('dragstart', e => {
      const c = e.target.closest?.('.qc');
      if (!c || !c.draggable) return;
      dragId = c.dataset.q;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', dragId);
      c.classList.add('drag');
    });
    el.addEventListener('dragover', e => {
      if (!dragId) return;
      const c = e.target.closest('.qc');
      if (!c || c.dataset.q === dragId) return;
      e.preventDefault();
      const r = c.getBoundingClientRect(), before = e.clientY < r.top + r.height / 2;
      el.querySelectorAll('.drop-before, .drop-after').forEach(x => x.classList.remove('drop-before', 'drop-after'));
      c.classList.add(before ? 'drop-before' : 'drop-after');
      dropTo = { id: c.dataset.q, before };
    });
    el.addEventListener('drop', e => {
      if (!dragId || !dropTo) return;
      e.preventDefault();
      const [q] = qs().splice(idx(dragId), 1);
      qs().splice(idx(dropTo.id) + (dropTo.before ? 0 : 1), 0, q);
      active = q.id;
      dragId = null; dropTo = null;
      changed(true);
    });
    el.addEventListener('dragend', () => { dragId = null; dropTo = null; clearMarks(); lock(); });
    el.addEventListener('focusin', e => {
      const c = e.target.closest('.qc:not(.on)');
      if (c && e.target !== c) activate(c.dataset.q);
    });
  };

  return {
    render: () => { wire(); render(); },
    focusFirst: () => { focusNext = '#fTitle'; }
  };
};
