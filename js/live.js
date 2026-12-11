(async () => {
  const cfg = window.CQ_CONFIG;
  const root = document.documentElement;
  const { esc } = UI;
  const L = window.FormLogic;
  const $ = id => document.getElementById(id);
  const nf = n => new Intl.NumberFormat('ru').format(n);
  const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k > 1 && k < 5 ? b : k === 1 ? a : c; };
  $('lvBrand').innerHTML = '<span class="brand-ic">' + UI.logo + '</span><span>forms</span>';
  UI.paintLogo();
  const id = new URLSearchParams(location.search).get('id') || '';
  const sb = supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  const fail = (title, text, link) => {
    $('live').innerHTML = `<section class="card fill-msg lv-fail"><i class="bx bx-tv"></i><h1>${esc(title)}</h1><p class="mut">${esc(text)}</p>${link ? `<a class="btn solid acc-btn" href="${link}">Перейти</a>` : ''}</section>`;
  };
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return fail('Нужно войти', 'Живой экран открывается из аккаунта forms.', '../');
  const { data: form } = await sb.from('forms').select('id, slug, title, questions, settings, status').eq('id', id).maybeSingle();
  if (!form) return fail('Форма не нашлась', 'Её удалили или к ней нет доступа.', '../dashboard/');
  root.dataset.accent = form.settings?.accent || 'mono'; root.dataset.lockAccent = '1'; document.dispatchEvent(new Event('themechange'));
  document.title = `${form.title || 'Без названия'} · живой экран`;
  const link = new URL('../f/' + form.slug, location.href).href;
  const qr = qrcode(0, 'M'); qr.addData(link); qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`;
  $('lvQr').innerHTML = `<svg viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#1d2024"/></svg>`;
  $('lvUrl').textContent = link.replace(/^https?:\/\//, '');

  const qs = form.questions.filter(q => !['section', 'file'].includes(q.type));
  let rows = [];
  let cur = Math.max(0, qs.findIndex(q => q.id === location.hash.slice(3)));
  let navTarget = cur;
  let navToken = 0;
  let lastAt = null;

  const load = async () => {
    for (let from = 0; from < 20000; from += 1000) {
      const { data, error } = await sb.from('responses').select('id, answers, created_at').eq('form_id', form.id).order('created_at', { ascending: true }).range(from, from + 999);
      if (error) break;
      rows.push(...data);
      if (data.length < 1000) break;
    }
    lastAt = rows[rows.length - 1]?.created_at || null;
  };

  const bump = el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
  const optLabel = (q, oid) => q.options?.find(o => o.id === oid)?.label || 'Без текста';
  const syncNav = () => {
    const disabled = qs.length <= 1;
    ['lvPrev', 'lvNext'].forEach(id => {
      const button = $(id);
      button.disabled = disabled;
      button.setAttribute('aria-disabled', String(disabled));
    });
  };
  const draw = fresh => {
    syncNav();
    $('lvN').textContent = nf(rows.length);
    $('lvNl').textContent = plural(rows.length, 'ответ', 'ответа', 'ответов');
    if (fresh) bump($('lvN'));
    if (!qs.length) { $('lvQ').textContent = form.title || 'Без названия'; $('lvBody').innerHTML = '<p class="mut">В форме нет вопросов, которые можно показать на экране.</p>'; return; }
    const q = qs[cur];
    $('lvK').textContent = `Вопрос ${cur + 1} из ${qs.length}`;
    $('lvQ').textContent = q.title || 'Без названия';
    $('lvDots').innerHTML = qs.length > 1 ? qs.map((_, i) => `<button type="button" data-i="${i}" aria-pressed="${i === cur}"></button>`).join('') : '';
    const vals = rows.map(r => r.answers?.[q.id]).filter(v => !L.empty(v));
    const body = $('lvBody');
    if (L.CHOICE.includes(q.type)) {
      const counts = new Map((q.options || []).map(o => [o.id, 0]));
      let other = 0;
      for (const v of vals) for (const x of v) { if (x.startsWith('=')) other++; else counts.set(x, (counts.get(x) || 0) + 1); }
      const list = [...counts].map(([k, c]) => ({ k, l: optLabel(q, k), c }));
      if (q.other || other) list.push({ k: '=', l: 'Другое', c: other });
      const max = Math.max(1, ...list.map(x => x.c)), total = vals.length;
      if (body.dataset.q !== q.id || body.dataset.kind !== 'bars') {
        body.dataset.q = q.id; body.dataset.kind = 'bars';
        body.innerHTML = `<ol class="lv-bars">${list.map(x => `<li data-k="${esc(x.k)}"><div class="lv-l"><span>${esc(x.l)}</span><b></b></div><div class="lv-track"><i></i></div></li>`).join('')}</ol>`;
      }
      for (const x of list) {
        const li = body.querySelector(`[data-k="${CSS.escape(x.k)}"]`); if (!li) continue;
        li.querySelector('b').textContent = `${total ? Math.round(x.c / total * 100) : 0}% · ${nf(x.c)}`;
        li.querySelector('i').style.width = `${x.c ? Math.max(1.5, x.c / max * 100) : 0}%`;
        li.classList.toggle('top1', x.c === max && x.c > 0);
      }
      return;
    }
    if (q.type === 'scale') {
      const min = L.num(q.min) ?? 1, max = L.num(q.max) ?? 5;
      const counts = Array.from({ length: max - min + 1 }, () => 0);
      let sum = 0;
      for (const v of vals) { const k = Number(v) - min; if (counts[k] !== undefined) counts[k]++; sum += Number(v); }
      const top = Math.max(1, ...counts);
      if (body.dataset.q !== q.id || body.dataset.kind !== 'scale') {
        body.dataset.q = q.id; body.dataset.kind = 'scale';
        body.innerHTML = `<div class="lv-scale"><div class="lv-avg"><b></b><span>в среднем из ${max}</span></div><div class="lv-cols">${counts.map((_, i) => `<div class="lv-col"><span class="c"></span><i></i><span class="k">${min + i}</span></div>`).join('')}</div>${q.min_label || q.max_label ? `<div class="sc-labels"><span>${esc(q.min_label || '')}</span><span>${esc(q.max_label || '')}</span></div>` : ''}</div>`;
      }
      body.querySelector('.lv-avg b').textContent = vals.length ? new Intl.NumberFormat('ru', { maximumFractionDigits: 1 }).format(sum / vals.length) : 'нет';
      body.querySelectorAll('.lv-col').forEach((c, i) => { c.querySelector('i').style.height = `${counts[i] ? Math.max(3, counts[i] / top * 100) : 2}%`; c.querySelector('.c').textContent = counts[i] ? nf(counts[i]) : ''; });
      return;
    }
    if (q.type === 'number') {
      const nums = vals.map(Number).filter(Number.isFinite);
      body.dataset.q = q.id; body.dataset.kind = 'num';
      body.innerHTML = `<div class="lv-avg big"><b>${nums.length ? new Intl.NumberFormat('ru', { maximumFractionDigits: 2 }).format(nums.reduce((a, b) => a + b, 0) / nums.length) : 'нет'}</b><span>в среднем${nums.length ? `, от ${nf(Math.min(...nums))} до ${nf(Math.max(...nums))}` : ''}</span></div>`;
      return;
    }
    if (body.dataset.q !== q.id || body.dataset.kind !== 'words') { body.dataset.q = q.id; body.dataset.kind = 'words'; body.innerHTML = '<ul class="lv-words"></ul>'; }
    const ul = body.querySelector('.lv-words');
    const last = vals.slice(-40).reverse();
    ul.innerHTML = last.length ? last.map((v, i) => `<li class="${fresh && i === 0 ? 'new' : ''}">${esc(L.label(q, v))}</li>`).join('') : '<li class="mut none-w">Ответов пока нет</li>';
  };

  const go = i => {
    if (qs.length <= 1) return;
    const target = (i + qs.length) % qs.length;
    if (target === navTarget) return;
    navTarget = target;
    const token = ++navToken;
    const nodes = [$('lvK'), $('lvQ'), $('lvBody'), $('lvDots')];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
      nodes.forEach(el => el.getAnimations?.().forEach(a => a.cancel()));
      cur = target;
      history.replaceState(null, '', '#q=' + qs[cur].id);
      $('lvBody').dataset.q = '';
      draw();
      return;
    }
    const fades = nodes.map(el => {
      el.getAnimations().forEach(a => a.cancel());
      return el.animate(
        [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-9px)' }],
        { duration: 130, easing: 'cubic-bezier(.4,0,.2,1)' }
      ).finished.catch(() => {});
    });
    Promise.all(fades).then(() => {
      if (token !== navToken) return;
      cur = target;
      history.replaceState(null, '', '#q=' + qs[cur].id);
      $('lvBody').dataset.q = '';
      draw();
      nodes.forEach(el => el.animate(
        [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }
      ));
    });
  };
  $('lvPrev').onclick = () => { if (qs.length > 1) go(navTarget - 1); };
  $('lvNext').onclick = () => { if (qs.length > 1) go(navTarget + 1); };
  $('lvDots').onclick = e => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i); };
  $('lvFull').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); };
  document.addEventListener('fullscreenchange', () => { $('lvFull').firstElementChild.className = 'bx ' + (document.fullscreenElement ? 'bx-exit-fullscreen' : 'bx-fullscreen'); });
  addEventListener('keydown', e => {
    if (e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(navTarget + 1); }
    if (e.key === 'ArrowLeft') go(navTarget - 1);
    if (e.key === 'f' || e.key === 'F' || e.key === 'а' || e.key === 'А') $('lvFull').click();
  });

  const add = r => {
    if (rows.some(x => x.id === r.id)) return;
    rows.push(r);
    if (!lastAt || r.created_at > lastAt) lastAt = r.created_at;
    draw(true);
  };
  await load();
  draw();
  sb.channel('live-' + form.id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'responses', filter: `form_id=eq.${form.id}` }, p => { if (p.new) add(p.new); })
    .subscribe();
  setInterval(async () => {
    if (document.hidden) return;
    let q = sb.from('responses').select('id, answers, created_at').eq('form_id', form.id).order('created_at', { ascending: true }).limit(500);
    if (lastAt) q = q.gt('created_at', lastAt);
    const { data } = await q;
    (data || []).forEach(add);
  }, 8000);
  addEventListener('themechange', () => draw());
})();
