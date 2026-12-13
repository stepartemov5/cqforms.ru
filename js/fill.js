(async () => {
  const cfg = window.CQ_CONFIG;
  const root = document.documentElement;
  const { esc, toast } = UI;
  const L = window.FormLogic;
  const box = document.getElementById('fill');
  const params = new URLSearchParams(location.search);
  const embed = params.has('embed') || window.self !== window.top;
  if (embed) document.body.classList.add('embed');
  const pathParts = location.pathname.split('/').filter(Boolean);
  const fIndex = pathParts.lastIndexOf('f');
  const pathSlug = fIndex >= 0 ? pathParts[fIndex + 1] || '' : pathParts[pathParts.length - 1] || '';
  const requestedId = params.get('id') || '';
  const previewById = params.has('preview') && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedId);
  const slug = String(previewById ? '' : (params.get('id') || (pathSlug !== 'index.html' ? pathSlug : '') || '')).toLowerCase();
  const started = new Date().toISOString();
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }
  };
  const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k > 1 && k < 5 ? b : k === 1 ? a : c; };
  const fmtN = n => new Intl.NumberFormat('ru').format(Math.round(n * 100) / 100);

  const sb = supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  const card = (icon, title, text, extra = '') => {
    box.innerHTML = `<section class="card fill-msg"><i class="bx ${icon}"></i><h1>${esc(title)}</h1>${text ? `<p class="mut">${esc(text)}</p>` : ''}${extra}</section>`;
    postHeight();
  };
  const postHeight = () => { if (embed && window.parent !== window) requestAnimationFrame(() => window.parent.postMessage({ forms: 'height', slug, h: document.documentElement.scrollHeight }, '*')); };
  if ('ResizeObserver' in window) new ResizeObserver(postHeight).observe(document.body);

  const ERR = {
    closed: ['bx-lock-alt', 'Форма закрыта', 'Ответы больше не принимаются.'],
    full: ['bx-lock-alt', 'Мест больше нет', 'Форма достигла установленного лимита ответов и закрылась.'],
    not_found: ['bx-search', 'Форма не нашлась', 'Форму удалили или в ссылке опечатка.'],
    site_off: ['bx-error', 'Приём со сторонних сайтов выключен', 'Автору формы необходимо включить его в разделе «Отправка».'],
    domain: ['bx-error', 'Этот сайт не может отправлять ответы', 'Автору формы необходимо добавить домен в настройки.'],
    file_big: ['bx-error', 'Файл слишком большой', 'Каждый файл должен быть не больше 10 МБ.'],
    busy: ['bx-time', 'Слишком много ответов сразу', 'Через минуту отправка снова заработает.']
  };

  const REASONS = [['fraud', 'Мошенничество или кража данных'], ['personal', 'Сбор лишних личных данных'], ['spam', 'Спам или реклама'], ['abuse', 'Оскорбления или запрещённый контент'], ['other', 'Другое']];
  function setupReport() {
    const btn = document.getElementById('reportBtn'), wrap = document.getElementById('report');
    if (!btn || !wrap) return;
    const key = 'forms:report:' + form.slug;
    const inner = wrap.querySelector('.report-in');
    const markSent = () => { btn.disabled = true; btn.querySelector('span').textContent = 'Жалоба отправлена'; };
    const open = on => {
      wrap.classList.toggle('open', on);
      wrap.inert = !on;
      btn.setAttribute('aria-expanded', String(on));
      postHeight();
      if (on) setTimeout(() => wrap.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 300);
    };
    inner.innerHTML = `<section class="card report-card"><div class="rp-h"><div><b>Жалоба на форму</b><p class="mut">Жалобу получит только администрация forms, автор формы о ней не узнает.</p></div><button class="icon-sm" type="button" data-rp-close><i class="bx bx-x"></i></button></div>
      <div class="chs">${REASONS.map(([k, l]) => `<label class="ch"><input type="radio" name="rp" value="${k}"><i></i><span>${l}</span></label>`).join('')}</div>
      <textarea class="fi" id="rpText" rows="2" maxlength="1000" placeholder="Подробности, если необходимо"></textarea>
      <div class="rp-act"><button class="btn ghost" type="button" data-rp-close>Отмена</button><button class="btn solid" type="button" id="rpSend" disabled><span>Отправить жалобу</span></button></div></section>`;
    btn.hidden = false;
    if (store.get(key)) markSent();
    btn.onclick = () => open(!wrap.classList.contains('open'));
    inner.addEventListener('change', e => { if (e.target.name === 'rp') document.getElementById('rpSend').disabled = false; });
    inner.addEventListener('input', e => { if (e.target.id === 'rpText') { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; postHeight(); } });
    inner.addEventListener('click', async e => {
      if (e.target.closest('[data-rp-close]')) return open(false);
      const send = e.target.closest('#rpSend');
      if (!send || send.disabled) return;
      const reason = inner.querySelector('input[name="rp"]:checked')?.value;
      if (!reason) return;
      send.disabled = true; send.classList.add('loading');
      const { error: err } = await sb.rpc('report_form', { p_slug: form.slug, p_reason: reason, p_details: document.getElementById('rpText').value.trim() || null });
      send.disabled = false; send.classList.remove('loading');
      if (err) {
        console.error('[report]', err);
        return toast(/busy/.test(err.message || '') ? 'Жалоб на эту форму сейчас слишком много, попробуйте позже.' : 'Жалоба не отправилась: нет связи с сервером.', 'bad');
      }
      store.set(key, '1');
      markSent();
      inner.innerHTML = '<section class="card report-card rp-done"><i class="bx bx-check-circle"></i><div><b>Жалоба отправлена</b><p class="mut">Спасибо, форму проверят.</p></div><button class="icon-sm" type="button" data-rp-close><i class="bx bx-x"></i></button></section>';
      postHeight();
    });
  }

  if (!slug && !previewById) return card('bx-search', 'Форма не нашлась', 'В ссылке нет кода формы.');

  if (params.get('done')) {
    const e = params.get('e');
    if (!e) return card('bx-check-circle', 'Ответ зарегистрирован', 'Ваш ответ успешно зарегистрирован.');
    const m = ERR[e] || ['bx-error', 'Ответ не отправился', ['required', 'bad', 'range', 'long'].includes(e) ? 'Одно из полей заполнено не так, стоит вернуться и проверить форму.' : 'Сервер не принял ответ.'];
    card(m[0], m[1], m[2], '<button class="btn" type="button" id="goBack">Назад</button>');
    document.getElementById('goBack').onclick = () => history.back();
    return;
  }

  const { data: { session } } = await sb.auth.getSession();
  let form, error;
  if (previewById) {
    if (!session) return card('bx-lock-alt', 'Необходимо войти', 'Предпросмотр доступен после входа в аккаунт.');
    const result = await sb.from('forms').select('id, slug, title, description, questions, settings, status').eq('id', requestedId).maybeSingle();
    form = result.data ? { ...result.data, reason: 'draft' } : null;
    error = result.error;
  } else {
    const result = await sb.rpc('get_form', { p_slug: slug });
    form = result.data;
    error = result.error;
  }
  if (error || !form) return card(...ERR.not_found);
  const previewMode = params.has('preview') || form.reason === 'draft';
  const s = form.settings || {};
  if (!previewMode && form.slug) setupReport();
  root.dataset.accent = s.accent || 'mono'; root.dataset.lockAccent = '1'; document.dispatchEvent(new Event('themechange'));
  document.title = `${form.title || 'Форма'} · forms`;
  const qs = form.questions || [];

  if (!previewMode && (form.reason === 'closed' || form.reason === 'full')) return card(...ERR[form.reason]);
  const doneKey = 'forms:done:' + form.slug;
  const loginBtn = '<button class="btn solid ya" type="button" id="yaGo"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#fc3f1d"/><path d="M13.6 18.5h2.1V5.5h-3.1c-3.1 0-4.7 1.6-4.7 3.9 0 1.9.9 3 2.5 4.1l-2.8 5h2.3l3.1-5.4-1.1-.7c-1.3-.9-2-1.6-2-3.1 0-1.3.9-2.2 2.6-2.2h1.1z" fill="#fff"/></svg><span>Войти</span></button>';
  const wireLogin = () => {
    const b = document.getElementById('yaGo'); if (!b) return;
    b.onclick = async () => {
      b.disabled = true; b.classList.add('loading');
      const back = location.href.split('#')[0];
      const { error: e } = await sb.auth.signInWithOAuth({ provider: cfg.YANDEX_PROVIDER || 'custom:yandex', options: { redirectTo: back } });
      if (e) { b.disabled = false; b.classList.remove('loading'); toast('Окно входа не открылось.', 'bad'); }
    };
  };
  if (s.login && !session && form.reason !== 'draft') {
    card('bx-user', form.title || 'Форма', 'Для отправки ответа необходимо войти. Допускается один ответ от человека; автор формы видит имя и почту.', `<div class="fill-login">${loginBtn}</div>`);
    return wireLogin();
  }
  if (s.login && form.answered && !previewMode) return card('bx-check-circle', 'Ответ уже отправлен', 'Форма принимает один ответ на аккаунт.');
  if (s.once && !s.login && store.get(doneKey) && !previewMode) return card('bx-check-circle', 'Ответ уже отправлен', 'С этого устройства форма уже заполнена.');

  const A = {};
  const files = {};
  const quiz = s.quiz;
  const num = id => { let n = 0; for (const q of qs) { if (q.type !== 'section') n++; if (q.id === id) return n; } return n; };

  const input = q => {
    const id = 'q_' + q.id;
    const t = q.type;
    if (t === 'long') return `<textarea class="fi" id="${id}" rows="3" maxlength="${q.max || 5000}" placeholder="Ваш ответ"></textarea>`;
    if (L.CHOICE.includes(t) && t !== 'select') {
      const kind = t === 'multi' ? 'checkbox' : 'radio';
      return `<div class="chs">${(q.options || []).map(o => `<label class="ch"><input type="${kind}" name="${id}" value="${esc(o.id)}"><i></i><span>${esc(o.label || 'Без текста')}</span></label>`).join('')}` +
        (q.other ? `<label class="ch other"><input type="${kind}" name="${id}" value="="><i></i><span>Другое:</span><input class="fi other-in" data-other="${q.id}" maxlength="300" placeholder="свой вариант"></label>` : '') + '</div>' +
        (t === 'multi' && (q.min_sel || q.max_sel) ? `<p class="hint">${q.min_sel && q.max_sel ? `Выберите от ${q.min_sel} до ${q.max_sel}` : q.max_sel ? `Можно выбрать не больше ${q.max_sel}` : `Выберите хотя бы ${q.min_sel}`}</p>` : '');
    }
    if (t === 'select') return `<select class="sel full" id="${id}"><option value="">Выберите вариант</option>${(q.options || []).map(o => `<option value="${esc(o.id)}">${esc(o.label || 'Без текста')}</option>`).join('')}</select>`;
    if (t === 'range') {
      const min = L.num(q.min) ?? 0, max = L.num(q.max) ?? 100, mid = min + (max - min) / 2;
      return `<div class="range-control"><input class="range-input" id="${id}" type="range" min="${min}" max="${max}" value="${mid}" step="any"><output for="${id}">${mid}</output></div>`;
    }
    if (t === 'toggle') return `<label class="tg fill-toggle"><input id="${id}" type="checkbox"><i></i><span>Да</span></label>`;
    if (t === 'scale') {
      const min = L.num(q.min) ?? 1, max = L.num(q.max) ?? 5;
      return `<div class="scale" style="--n:${max - min + 1}">${Array.from({ length: max - min + 1 }, (_, i) => `<button type="button" data-v="${min + i}" aria-pressed="false">${min + i}</button>`).join('')}</div>` +
        (q.min_label || q.max_label ? `<div class="scale-l"><span>${esc(q.min_label || '')}</span><span>${esc(q.max_label || '')}</span></div>` : '');
    }
    if (t === 'file') return `<label class="drop" data-drop="${q.id}"><input type="file" multiple hidden data-file="${q.id}"><i class="bx bx-cloud-upload"></i><span>Выберите файлы или перетащите сюда</span><small>до 5 файлов, каждый до 10 МБ</small></label><ul class="flist" id="fl_${q.id}"></ul>`;
    const type = { email: 'email', phone: 'tel', date: 'date' }[t] || 'text';
    const mode = { email: 'email', phone: 'tel', number: 'decimal' }[t];
    const ph = { email: 'name@example.com', phone: '+7 900 000-00-00', number: 'Число' }[t] || 'Ваш ответ';
    return `<input class="fi" id="${id}" type="${type}"${mode ? ` inputmode="${mode}"` : ''}${t === 'date' ? '' : ` placeholder="${ph}"`} maxlength="${t === 'text' ? q.max || 500 : 500}" autocomplete="${t === 'email' ? 'email' : t === 'phone' ? 'tel' : 'off'}">`;
  };

  const qCard = q => {
    if (q.type === 'section') return `<section class="fsec" data-q="${q.id}"><h2>${esc(q.title || '')}</h2>${q.description ? `<p>${esc(q.description)}</p>` : ''}</section>`;
    return `<section class="card fq" data-q="${q.id}">
      <div class="fq-h"><h3><span class="fq-n">${num(q.id)}.</span> ${esc(q.title || 'Без названия')}${q.required ? '<span class="req">*</span>' : ''}</h3>${quiz && q.pts ? `<span class="tagx acc">${fmtN(q.pts)} ${plural(q.pts, 'балл', 'балла', 'баллов')}</span>` : ''}</div>
      ${q.description ? `<p class="fq-d">${esc(q.description)}</p>` : ''}
      <div class="fq-b">${input(q)}</div>
      <p class="fq-err" role="alert"></p>
    </section>`;
  };

  const required = qs.some(q => q.required);
  box.innerHTML = `${previewMode ? '<div class="card fill-note"><i class="bx bx-show"></i><span>Предпросмотр формы. Ответы не отправляются.</span></div>' : ''}
    <section class="card fill-head"><h1>${esc(form.title || 'Без названия')}</h1>${form.description ? `<p class="fq-d">${esc(form.description)}</p>` : ''}${required ? '<p class="hint"><span class="req">*</span> обязательные вопросы</p>' : ''}</section>
    <form class="fill-form" id="ff" novalidate>
      ${qs.map(qCard).join('')}
      <input class="hp" name="website" id="hp" tabindex="-1" autocomplete="off">
      <div class="fill-send"><button class="btn solid acc-btn" type="submit" id="send"${previewMode ? ' disabled' : ''}><span>Отправить</span></button><button class="btn ghost" type="button" id="clear">Очистить</button></div>
    </form>`;

  const cardOf = id => box.querySelector(`[data-q="${id}"]`);
  const setErr = (id, text) => {
    const c = cardOf(id); if (!c) return;
    c.classList.toggle('err', !!text);
    const p = c.querySelector('.fq-err'); if (p) p.textContent = text || '';
  };
  const apply = () => {
    const vis = L.visibility(qs, A);
    for (const q of qs) {
      const c = cardOf(q.id); if (!c) continue;
      const show = vis[q.id] !== false;
      if (c.hidden === show) {
        c.hidden = !show;
        if (show && !matchMedia('(prefers-reduced-motion: reduce)').matches) { c.classList.remove('appear'); void c.offsetWidth; c.classList.add('appear'); }
      }
    }
    postHeight();
    return vis;
  };

  const readChoice = q => {
    const c = cardOf(q.id);
    const out = [];
    c.querySelectorAll(`input[name="q_${q.id}"]:checked`).forEach(i => {
      if (i.value === '=') { const v = c.querySelector('.other-in').value.trim(); if (v) out.push('=' + v); }
      else out.push(i.value);
    });
    return out;
  };
  const read = q => {
    const t = q.type;
    if (L.CHOICE.includes(t) && t !== 'select') return readChoice(q);
    if (t === 'select') { const v = document.getElementById('q_' + q.id).value; return v ? [v] : []; }
    if (t === 'scale') { const b = cardOf(q.id).querySelector('.scale [aria-pressed=true]'); return b ? Number(b.dataset.v) : null; }
    if (t === 'toggle') return document.getElementById('q_' + q.id).checked;
    if (t === 'range') return Number(document.getElementById('q_' + q.id).value);
    if (t === 'file') return (files[q.id] || []).filter(f => f.p).map(({ p, n, s, t }) => ({ p, n, s, t }));
    return document.getElementById('q_' + q.id).value;
  };

  const syncRange = input => {
    const min = Number(input.min || 0), max = Number(input.max || 100), value = Number(input.value);
    const progress = max > min ? Math.max(0, Math.min(100, (value - min) / (max - min) * 100)) : 0;
    input.style.setProperty('--range-progress', `${progress}%`);
  };
  box.querySelectorAll('.range-input').forEach(syncRange);

  const ff = document.getElementById('ff');
  ff.addEventListener('input', e => {
    const c = e.target.closest('[data-q]'); if (!c) return;
    const q = qs.find(x => x.id === c.dataset.q);
    if (e.target.classList.contains('other-in')) {
      const r = c.querySelector(`input[name="q_${q.id}"][value="="]`);
      if (r && e.target.value.trim() && !r.checked) r.checked = true;
    }
    if (e.target.tagName === 'TEXTAREA') { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; }
    if (q.type === 'range') { c.querySelector('output').textContent = e.target.value; syncRange(e.target); }
    if (q.type === 'toggle') c.querySelector('.fill-toggle span').textContent = e.target.checked ? 'Да' : 'Нет';
    A[q.id] = read(q);
    if (c.classList.contains('err')) setErr(q.id, '');
    apply();
  });
  ff.addEventListener('change', e => {
    const c = e.target.closest('[data-q]'); if (!c) return;
    const q = qs.find(x => x.id === c.dataset.q);
    if (e.target.dataset.file) return addFiles(q, [...e.target.files], e.target);
    if (q.type === 'multi' && L.num(q.max_sel) && readChoice(q).length > L.num(q.max_sel)) { e.target.checked = false; toast(`Можно выбрать не больше ${q.max_sel}.`, 'bad'); }
    A[q.id] = read(q);
    if (c.classList.contains('err')) setErr(q.id, '');
    apply();
  });
  ff.addEventListener('click', e => {
    const b = e.target.closest('.scale button');
    if (b) {
      const c = b.closest('[data-q]'), q = qs.find(x => x.id === c.dataset.q);
      const was = b.getAttribute('aria-pressed') === 'true';
      c.querySelectorAll('.scale button').forEach(x => x.setAttribute('aria-pressed', 'false'));
      if (!was) b.setAttribute('aria-pressed', 'true');
      A[q.id] = read(q);
      setErr(q.id, '');
      return apply();
    }
    const rm = e.target.closest('[data-rmfile]');
    if (rm) {
      const [qid, i] = rm.dataset.rmfile.split(':');
      files[qid].splice(+i, 1);
      drawFiles(qs.find(x => x.id === qid));
      A[qid] = read(qs.find(x => x.id === qid));
      return apply();
    }
    if (e.target.closest('input[type=radio]')) {
      const r = e.target.closest('input[type=radio]');
      if (r.dataset.was === '1') { r.checked = false; r.dataset.was = ''; r.dispatchEvent(new Event('change', { bubbles: true })); }
      else { box.querySelectorAll(`input[name="${r.name}"]`).forEach(x => { x.dataset.was = ''; }); r.dataset.was = '1'; }
    }
  });
  ['dragover', 'dragleave', 'drop'].forEach(ev => ff.addEventListener(ev, e => {
    const d = e.target.closest('[data-drop]'); if (!d) return;
    e.preventDefault();
    d.classList.toggle('over', ev === 'dragover');
    if (ev === 'drop') addFiles(qs.find(x => x.id === d.dataset.drop), [...(e.dataTransfer?.files || [])]);
  }));

  const asciiName = n => {
    const ext = (n.match(/\.[A-Za-z0-9]{1,8}$/)?.[0] || '').toLowerCase();
    const base = n.slice(0, n.length - ext.length).normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_+/g, '_').replace(/^[_.]+|[_.]+$/g, '').slice(0, 80);
    return (base || 'file') + ext;
  };
  const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''));
  const sizeTxt = b => b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} КБ` : `${(b / 1048576).toFixed(1).replace('.', ',')} МБ`;
  const drawFiles = q => {
    const ul = document.getElementById('fl_' + q.id);
    ul.innerHTML = (files[q.id] || []).map((f, i) => `<li class="${f.p ? '' : 'up'}"><i class="bx ${f.p ? 'bx-file' : 'bx-loader-alt'}"></i><span class="ell">${esc(f.n)}</span><small>${sizeTxt(f.s)}</small>${f.p ? `<button class="icon-sm" type="button" data-rmfile="${q.id}:${i}"><i class="bx bx-x"></i></button>` : ''}</li>`).join('');
    postHeight();
  };
  const addFiles = async (q, list, inputEl) => {
    if (inputEl) inputEl.value = '';
    if (previewMode) return toast('В предпросмотре файлы недоступны.', 'bad');
    const cur = files[q.id] = files[q.id] || [];
    for (const f of list) {
      if (cur.length >= 5) { toast('Не больше пяти файлов.', 'bad'); break; }
      if (f.size > 10 * 1024 * 1024) { toast(`«${f.name}» больше 10 МБ.`, 'bad'); continue; }
      const item = { n: f.name.slice(0, 200), s: f.size, t: (f.type || '').slice(0, 100) };
      cur.push(item); drawFiles(q);
      const path = `${form.id}/${rid()}/${asciiName(f.name)}`;
      const { error: e } = await sb.storage.from('uploads').upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false });
      if (e) { console.error('[upload]', e); cur.splice(cur.indexOf(item), 1); toast(`«${f.name}» не загрузился.`, 'bad'); }
      else item.p = path;
      drawFiles(q);
    }
    A[q.id] = read(q);
    setErr(q.id, '');
    apply();
  };

  const validate = vis => {
    let first = null;
    for (const q of qs) {
      if (q.type === 'section' || !vis[q.id]) { setErr(q.id, ''); continue; }
      const v = read(q);
      let msg = '';
      const emptyV = L.empty(v) || (typeof v === 'string' && !v.trim());
      if ((files[q.id] || []).some(f => !f.p)) msg = 'Файлы ещё загружаются.';
      else if (emptyV) { if (q.required) msg = 'Это обязательный вопрос.'; }
      else if (q.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim())) msg = 'В адресе почты ошибка.';
      else if (q.type === 'phone' && (!/^[+0-9()\-\s.]{5,30}$/.test(v.trim()) || v.replace(/\D/g, '').length < 5)) msg = 'В номере телефона ошибка.';
      else if (q.type === 'number') {
        const n = L.num(v);
        if (n === null) msg = 'Необходимо указать число.';
        else if (L.num(q.min) !== null && n < L.num(q.min)) msg = `Не меньше ${q.min}.`;
        else if (L.num(q.max) !== null && n > L.num(q.max)) msg = `Не больше ${q.max}.`;
      } else if (q.type === 'multi' && L.num(q.min_sel) && v.length < L.num(q.min_sel)) msg = `Выберите хотя бы ${q.min_sel}.`;
      setErr(q.id, msg);
      if (msg && !first) first = q.id;
    }
    return first;
  };

  const DEVICE = /iPad|Tablet/i.test(navigator.userAgent) ? 'tablet' : /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : 'desktop';
  const reviewHtml = res => {
    if (!res.review?.length) return '';
    return `<ol class="review">${res.review.map(r => {
      const q = qs.find(x => x.id === r.q); if (!q) return '';
      const correct = r.correct ? (L.CHOICE.includes(q.type) ? r.correct.map(id => q.options.find(o => o.id === id)?.label || '').filter(Boolean).join(', ') : r.correct.join(' / ')) : '';
      return `<li class="${r.ok ? 'ok' : 'no'}"><i class="bx ${r.ok ? 'bx-check' : 'bx-x'}"></i><div><b>${esc(q.title || 'Без названия')}</b>${!r.ok && correct ? `<span class="mut">Верно: ${esc(correct)}</span>` : ''}</div></li>`;
    }).join('')}</ol>`;
  };
  const done = res => {
    if (s.once && !s.login) store.set(doneKey, '1');
    const again = !s.once && !s.login;
    const score = res.max != null ? `<div class="score"><b>${fmtN(res.score)}</b><span>из ${fmtN(res.max)} ${plural(res.max, 'балла', 'баллов', 'баллов')}</span></div>` : '';
    box.innerHTML = `<section class="card fill-msg done"><i class="bx bx-check-circle"></i><h1>${esc(s.thanks ? 'Готово' : 'Ответ принят')}</h1><p class="mut pre">${esc(s.thanks || 'Ваш ответ успешно зарегистрирован.')}</p>${score}${reviewHtml(res)}${again ? '<button class="btn" type="button" id="again">Заполнить форму ещё раз</button>' : ''}</section>`;
    document.getElementById('again')?.addEventListener('click', () => location.reload());
    scrollTo({ top: 0 });
    postHeight();
  };

  ff.addEventListener('submit', async e => {
    e.preventDefault();
    if (previewMode) return;
    const vis = apply();
    const bad = validate(vis);
    if (bad) { cardOf(bad).scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    const answers = {};
    for (const q of qs) {
      if (q.type === 'section' || !vis[q.id]) continue;
      const v = read(q);
      if (L.empty(v) || (typeof v === 'string' && !v.trim())) continue;
      answers[q.id] = typeof v === 'string' ? v.trim() : v;
    }
    const btn = document.getElementById('send');
    btn.disabled = true; btn.classList.add('loading');
    const { data, error: err } = await sb.rpc('submit_response', { p_slug: form.slug, p_answers: answers, p_started: started, p_hp: document.getElementById('hp').value || null, p_device: DEVICE });
    btn.disabled = false; btn.classList.remove('loading');
    if (err) {
      const [code, qid] = String(err.message || '').split(':');
      if (qid && cardOf(qid)) {
        setErr(qid, { required: 'Это обязательный вопрос.', range: 'Значение вне допустимых границ.', long: 'Слишком длинный ответ.' }[code] || 'Ответ не прошёл проверку.');
        cardOf(qid).scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      if (code === 'already') return card('bx-check-circle', 'Ответ уже отправлен', 'Форма принимает один ответ на аккаунт.');
      if (ERR[code]) return card(...ERR[code]);
      console.error('[submit]', err);
      return toast('Ответ не отправился: нет связи с сервером.', 'bad');
    }
    done(data || {});
  });
  document.getElementById('clear').onclick = () => {
    ff.reset();
    box.querySelectorAll('.scale [aria-pressed=true]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    box.querySelectorAll('.range-control').forEach(c => { const input = c.querySelector('input'); c.querySelector('output').textContent = input.value; syncRange(input); });
    box.querySelectorAll('.fill-toggle span').forEach(x => x.textContent = 'Нет');
    box.querySelectorAll('input[type=radio]').forEach(r => { r.dataset.was = ''; });
    box.querySelectorAll('textarea').forEach(x => { x.style.height = ''; });
    box.querySelectorAll('select').forEach(x => x.dispatchEvent(new Event('change')));
    for (const k of Object.keys(A)) delete A[k];
    for (const k of Object.keys(files)) { files[k] = []; drawFiles(qs.find(x => x.id === k)); }
    qs.forEach(q => setErr(q.id, ''));
    apply();
  };
  apply();
})();
