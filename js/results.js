window.FormResults = C => {
  const { $, esc, nf, L, S, sb, toast, plural } = C;
  const pane = () => $('paneAnswers');
  let mode = C.store.get('resMode') === 'list' ? 'list' : 'sum';
  let days = +C.store.get('resDays') || 30;
  let shown = 20;
  let loading = null;
  let fresh = new Set();
  let openText = new Set();
  let loadedAt = 0;

  const load = async () => {
    if (loading) return loading;
    const f = S.form; if (!f) return;
    const want = f.id;
    loading = (async () => {
      const rows = [];
      for (let from = 0; from < 20000; from += 1000) {
        const { data, error } = await sb.from('responses').select('*').eq('form_id', want).order('created_at', { ascending: false }).range(from, from + 999);
        if (error) { console.error('[responses]', error); toast('Ответы не загрузились.', 'bad'); break; }
        rows.push(...data);
        if (data.length < 1000) break;
      }
      if (S.form?.id === want) {
        S.responses = rows;
        loadedAt = Date.now();
        if (rows.length !== S.form.response_count && rows.length < 20000) { S.form.response_count = rows.length; C.head(); }
      }
    })();
    await loading;
    loading = null;
  };

  const questions = () => S.form.questions.filter(q => q.type !== 'section');
  const dayKey = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const niceMax = v => { if (v <= 4) return v <= 2 ? 2 : 4; const p = Math.pow(10, Math.floor(Math.log10(v))); for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) { const t = m * p; if (t >= v && t % 2 === 0) return t; } return 10 * p; };
  const dur = s => s == null ? 'нет данных' : s < 60 ? `${s} с` : s < 3600 ? `${Math.floor(s / 60)} мин ${s % 60 ? (s % 60) + ' с' : ''}`.trim() : `${Math.floor(s / 3600)} ч ${Math.round(s % 3600 / 60)} мин`;
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const median = arr => { const s = [...arr].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const fmtN = n => nf(Math.round(n * 100) / 100);

  const chart = (el, daily) => {
    const N = daily.length, top = niceMax(Math.max(1, ...daily.map(d => d.n)));
    const fmt = new Intl.DateTimeFormat('ru', { month: 'short', day: 'numeric' });
    const fmtL = new Intl.DateTimeFormat('ru', { weekday: 'short', month: 'short', day: 'numeric' });
    const Lx = N - 1, axis = new Set([0, Math.round(Lx / 3), Math.round(2 * Lx / 3), Lx]);
    el.innerHTML = `<div class="ch-y">${[top, top / 2, 0].map(v => `<span>${nf(v)}</span>`).join('')}</div>` +
      `<div class="bplot"><div class="bgrid"><i></i><i></i><i></i></div><div class="bcols">` +
      daily.map((d, i) => { const h = (d.n / top * 100).toFixed(2); return `<div class="bc${i === Lx ? ' now' : ''}" style="--h:${h}%"><i style="height:${h}%"></i><span class="tip${i > N * .75 ? ' left' : i < N * .25 ? ' right' : ''}"><b>${esc(fmtL.format(d.d))}</b><span>Ответов<em>${nf(d.n)}</em></span></span></div>`; }).join('') +
      `</div>${daily.every(d => !d.n) ? '<div class="ch-empty"><span>За этот период ответов нет</span></div>' : ''}</div>` +
      `<div class="ch-x">${daily.map((d, i) => `<span>${axis.has(i) ? `<b>${esc(fmt.format(d.d))}</b>` : ''}</span>`).join('')}</div>`;
  };

  const optLabel = (q, id) => (q.options || []).find(o => o.id === id)?.label || 'Без текста';
  const fileSize = b => b == null ? '' : b < 1024 ? `${b} Б` : b < 1048576 ? `${Math.round(b / 1024)} КБ` : `${(b / 1048576).toFixed(1).replace('.', ',')} МБ`;

  const summary = q => {
    const rs = S.responses;
    const vals = rs.map(r => r.answers?.[q.id]).filter(v => !L.empty(v));
    const n = vals.length;
    const quiz = S.form.settings?.quiz && L.num(q.quiz?.points) > 0;
    let bodyHtml = '';
    if (L.CHOICE.includes(q.type)) {
      const counts = new Map((q.options || []).map(o => [o.id, 0]));
      const others = [];
      let otherN = 0;
      for (const v of vals) for (const x of v) {
        if (typeof x === 'string' && x.startsWith('=')) { otherN++; others.push(x.slice(1)); }
        else counts.set(x, (counts.get(x) || 0) + 1);
      }
      const rows = [...counts].map(([id, c]) => ({ id, label: optLabel(q, id), c, good: (q.quiz?.correct || []).includes(id) }));
      if (otherN || q.other) rows.push({ id: '=', label: 'Другое', c: otherN });
      const max = Math.max(1, ...rows.map(r => r.c));
      bodyHtml = `<ol class="rk">${rows.map(r => `<li style="--p:${r.c ? Math.max(2, r.c / max * 100).toFixed(1) : 0}%"><span class="rk-n">${quiz && r.good ? '<i class="bx bx-check good"></i>' : ''}<span>${esc(r.label)}</span></span><b>${nf(r.c)}<small>${pct(r.c, n)}%</small></b></li>`).join('')}</ol>` +
        (others.length ? `<div class="others"><span class="lbl">свои варианты</span>${[...new Set(others)].slice(0, 12).map(o => `<span class="chip-a">${esc(o)}</span>`).join('')}</div>` : '');
    } else if (q.type === 'scale') {
      const min = L.num(q.min) ?? 1, max = L.num(q.max) ?? 5;
      const counts = Array.from({ length: max - min + 1 }, () => 0);
      let sum = 0;
      for (const v of vals) { const k = Number(v) - min; if (counts[k] !== undefined) counts[k]++; sum += Number(v); }
      const top = Math.max(1, ...counts);
      bodyHtml = `<div class="scale-sum"><div class="sc-avg"><b>${n ? fmtN(sum / n) : 'нет'}</b><span>в среднем из ${max}</span></div><div class="sc-bars">${counts.map((c, i) => `<div class="sc-col"><span class="sc-c">${c ? nf(c) : ''}</span><i style="height:${Math.max(3, c / top * 100)}%"></i><span class="sc-k">${min + i}</span></div>`).join('')}</div></div>` +
        (q.min_label || q.max_label ? `<div class="sc-labels"><span>${esc(q.min_label || '')}</span><span>${esc(q.max_label || '')}</span></div>` : '');
    } else if (q.type === 'range') {
      const nums = vals.map(Number).filter(Number.isFinite);
      const min = L.num(q.min) ?? 0, max = L.num(q.max) ?? 100;
      bodyHtml = nums.length ? `<div class="scale-sum"><div class="sc-avg"><b>${fmtN(nums.reduce((a, b) => a + b, 0) / nums.length)}</b><span>в среднем</span></div><div class="sc-labels"><span>${min}</span><span>${max}</span></div></div>` : '';
    } else if (q.type === 'toggle') {
      const yes = vals.filter(Boolean).length, no = n - yes;
      bodyHtml = `<ol class="rk"><li><span class="rk-n">Да</span><b>${nf(yes)}<small>${pct(yes, n)}%</small></b></li><li><span class="rk-n">Нет</span><b>${nf(no)}<small>${pct(no, n)}%</small></b></li></ol>`;
    } else if (q.type === 'number') {
      const nums = vals.map(Number).filter(Number.isFinite);
      bodyHtml = nums.length ? `<div class="num-sum">${[['среднее', nums.reduce((a, b) => a + b, 0) / nums.length], ['медиана', median(nums)], ['минимум', Math.min(...nums)], ['максимум', Math.max(...nums)]].map(([l, v]) => `<div><span class="lbl">${l}</span><b>${fmtN(v)}</b></div>`).join('')}</div>` : '';
    } else if (q.type === 'file') {
      const files = vals.flat();
      bodyHtml = `<ul class="files">${files.slice(0, openText.has(q.id) ? 200 : 8).map(fl => `<li><button class="lnk" type="button" data-file="${esc(fl.p)}"><i class="bx bx-file"></i><span>${esc(fl.n || 'файл')}</span></button><small>${esc(fileSize(fl.s))}</small></li>`).join('')}</ul>` +
        (files.length > 8 && !openText.has(q.id) ? `<button class="lnk more-a" type="button" data-more="${q.id}">Показать все (${nf(files.length)})</button>` : '');
    } else {
      const lim = openText.has(q.id) ? 300 : 8;
      bodyHtml = `<ul class="texts">${vals.slice(0, lim).map(v => `<li>${esc(L.label(q, v))}</li>`).join('')}</ul>` +
        (vals.length > lim ? `<button class="lnk more-a" type="button" data-more="${q.id}">Показать все (${nf(vals.length)})</button>` : '');
    }
    let quizLine = '';
    if (quiz) {
      const scored = rs.filter(r => !L.empty(r.answers?.[q.id]));
      const good = scored.filter(r => isGood(q, r.answers[q.id])).length;
      quizLine = `<span class="tagx acc"><i class="bx bx-trophy"></i>верно ${pct(good, scored.length)}%</span>`;
    }
    const [tl, ic] = L.TYPES[q.type];
    return `<article class="card qs-card"><div class="qs-h"><div><b>${esc(q.title || 'Без названия')}</b><span class="qc-meta"><span><i class="bx ${ic}"></i>${tl}</span><span>${nf(n)} ${plural(n, 'ответ', 'ответа', 'ответов')}</span>${quizLine}</span></div></div>${n ? bodyHtml : '<p class="mut">Пока без ответов.</p>'}</article>`;
  };

  const isGood = (q, v) => {
    if (L.CHOICE.includes(q.type)) {
      const a = [...v].sort().join('|'), b = [...(q.quiz?.correct || [])].sort().join('|');
      return a === b;
    }
    const acc = q.quiz?.accept || [];
    if (q.type === 'number' || q.type === 'scale' || q.type === 'range') return acc.some(x => L.num(x) !== null && L.num(x) === Number(v));
    return acc.some(x => x.trim().toLowerCase() === String(v).trim().toLowerCase());
  };

  const DEV = { mobile: ['bx-mobile', 'телефон'], tablet: ['bx-tab', 'планшет'], desktop: ['bx-desktop', 'компьютер'] };
  const responseCard = (r, i) => {
    const total = S.responses.length;
    const when = new Date(r.created_at);
    const dt = when.toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    const dev = DEV[r.device];
    const items = questions().filter(q => !L.empty(r.answers?.[q.id])).map(q => {
      const v = r.answers[q.id];
      const val = q.type === 'file'
        ? v.map(fl => `<button class="lnk" type="button" data-file="${esc(fl.p)}"><i class="bx bx-file"></i>${esc(fl.n || 'файл')}</button>`).join(' ')
        : esc(L.label(q, v));
      const mark = S.form.settings?.quiz && L.num(q.quiz?.points) > 0 ? (isGood(q, v) ? '<i class="bx bx-check good"></i>' : '<i class="bx bx-x bad"></i>') : '';
      return `<div class="ra"><dt>${esc(q.title || 'Без названия')}</dt><dd>${mark}${val}</dd></div>`;
    }).join('');
    return `<article class="card rcard${fresh.has(r.id) ? ' fresh' : ''}" data-r="${r.id}">
      <div class="rc-h"><b>№ ${nf(total - i)}</b><span class="mut">${esc(dt)}</span>${dev ? `<span class="mut"><i class="bx ${dev[0]}"></i>${dev[1]}</span>` : ''}${r.duration != null ? `<span class="mut"><i class="bx bx-time-five"></i>${dur(r.duration)}</span>` : ''}${r.source === 'site' ? '<span class="tagx">со своего сайта</span>' : ''}${r.max_score != null ? `<span class="tagx acc"><i class="bx bx-trophy"></i>${fmtN(r.score)} из ${fmtN(r.max_score)}</span>` : ''}
        <span class="grow"></span>${C.can('editor') ? `<button class="icon-sm" type="button" data-rdel="${r.id}"><i class="bx bx-trash"></i></button>` : ''}</div>
      ${r.who ? `<div class="rc-who">${C.personHtml({ name: r.who.name, email: r.who.email })}</div>` : ''}
      <dl class="rlist">${items || '<p class="mut">Пустой ответ.</p>'}</dl>
    </article>`;
  };

  const render = async first => {
    const f = S.form; if (!f) return;
    const el = pane();
    if (first) shown = 20;
    if (first && S.responses !== null && Date.now() - loadedAt > 1500) {
      const n = S.responses.length;
      const top = S.responses[0]?.id;
      load().then(() => { if (S.form?.id === f.id && !el.hidden && (S.responses.length !== n || S.responses[0]?.id !== top)) render(); });
    }
    if (S.responses === null) {
      el.innerHTML = '<div class="empty"><span class="spin"></span></div>';
      await load();
      if (S.form?.id !== f.id || el.hidden) return;
    }
    const rs = S.responses;
    if (!rs.length) {
      el.innerHTML = `<div class="card empty-big"><i class="bx bx-bar-chart-alt-2"></i><h2>Ответов пока нет</h2><p class="mut">${f.status === 'open' ? 'Новые ответы появятся здесь сами, без перезагрузки.' : 'Форма пока не принимает ответы: сначала её нужно опубликовать.'}</p><div class="tpl-row"><a class="btn solid acc-btn" href="#/form/${f.id}/share"><i class="bx bx-send"></i><span>Отправить форму</span></a></div></div>`;
      return;
    }
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const byDay = new Map();
    for (const r of rs) { const k = dayKey(r.created_at); byDay.set(k, (byDay.get(k) || 0) + 1); }
    const daily = Array.from({ length: days }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - days + 1 + i); return { d, n: byDay.get(dayKey(d)) || 0 }; });
    const today = byDay.get(dayKey(new Date())) || 0;
    const durs = rs.map(r => r.duration).filter(x => x != null && x > 0 && x < 86400);
    const quiz = rs.filter(r => r.max_score != null && Number(r.max_score) > 0);
    const tiles = [
      ['всего ответов', nf(rs.length)],
      ['сегодня', nf(today)],
      ['обычно заполняют за', durs.length ? dur(Math.round(median(durs))) : 'нет данных'],
      quiz.length ? ['средний результат', `${pct(quiz.reduce((a, r) => a + Number(r.score) / Number(r.max_score), 0), quiz.length)}%`] : ['последний ответ', esc(C.ago(rs[0].created_at))]
    ];
    el.innerHTML = `<div class="res${first ? ' anim' : ''}">
      <article class="card frame2">
        <div class="tiles" style="--n:4">${tiles.map(([l, v]) => `<div class="mt"><span class="lbl">${l}</span><span class="mt-v"><b>${v}</b></span></div>`).join('')}</div>
        <div class="inset chart-box sm"><div class="ib-h"><h3>Ответы по дням</h3><div class="seg" id="rDays">${[14, 30, 90].map(d => `<button type="button" data-days="${d}" aria-pressed="${d === days}">${d} дн</button>`).join('')}</div></div><div class="bchart" id="rChart"></div></div>
      </article>
      <div class="res-bar"><nav class="ptabs" id="rMode"><button type="button" data-m="sum" aria-selected="${mode === 'sum'}">Сводка</button><button type="button" data-m="list" aria-selected="${mode === 'list'}">По одному</button></nav><span class="grow"></span>
        <a class="btn sm" href="${C.liveLink(f)}" target="_blank" rel="noopener"><i class="bx bx-broadcast"></i><span>Живой экран</span></a>
        <button class="btn sm" type="button" id="rCsv"><i class="bx bx-download"></i><span>CSV для Excel</span></button></div>
      <div class="rbody">${mode === 'sum' ? questions().map(summary).join('') : rs.slice(0, shown).map(responseCard).join('') + (rs.length > shown ? `<div class="vmore"><button class="btn" type="button" id="rMore">Показать ещё</button></div>` : '')}</div>
    </div>`;
    chart($('rChart'), daily);
    C.paintPeople(el);
    fresh.clear();
  };

  const csv = () => {
    const f = S.form, qs = questions();
    const login = f.settings?.login, quiz = f.settings?.quiz;
    const head = ['Время', ...(login ? ['Почта', 'Имя'] : []), ...(quiz ? ['Баллы', 'Из'] : []), ...qs.map(q => q.title || 'Без названия')];
    const cell = v => { const s = String(v ?? ''); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = [head.map(cell).join(';')];
    for (const r of [...S.responses].reverse()) {
      const d = new Date(r.created_at);
      const row = [d.toLocaleString('ru'), ...(login ? [r.who?.email || '', r.who?.name || ''] : []), ...(quiz ? [r.score ?? '', r.max_score ?? ''] : []),
        ...qs.map(q => { const v = r.answers?.[q.id]; if (L.empty(v)) return ''; return q.type === 'file' ? v.map(x => x.n).join(', ') : L.label(q, v).replace(/\n/g, ' '); })];
      lines.push(row.map(cell).join(';'));
    }
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(f.title || 'form').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'form'}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const openFile = async path => {
    const w = window.open('', '_blank');
    const { data, error } = await sb.storage.from('uploads').createSignedUrl(path, 300);
    if (error || !data?.signedUrl) { w?.close(); return toast('Файл не открылся.', 'bad'); }
    if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
  };

  let wired = false;
  const wire = () => {
    if (wired) return; wired = true;
    pane().addEventListener('click', async e => {
      const t = e.target;
      const dd = t.closest('[data-days]');
      if (dd) { days = +dd.dataset.days; C.store.set('resDays', days); return render(); }
      const m = t.closest('[data-m]');
      if (m) { mode = m.dataset.m; C.store.set('resMode', mode); shown = 20; return render(); }
      if (t.closest('#rMore')) { shown += 30; return render(); }
      if (t.closest('#rCsv')) return csv();
      const more = t.closest('[data-more]');
      if (more) { openText.add(more.dataset.more); return render(); }
      const fl = t.closest('[data-file]');
      if (fl) return openFile(fl.dataset.file);
      const del = t.closest('[data-rdel]');
      if (del) {
        const r = S.responses.find(x => x.id === del.dataset.rdel);
        const ok = await C.dialog({ title: 'Удалить ответ?', text: 'Ответ пропадёт из сводки и выгрузки насовсем.', ok: 'Удалить', danger: true });
        if (!ok) return;
        await C.withBusy(del, async () => {
          const files = questions().filter(q => q.type === 'file').flatMap(q => (r.answers?.[q.id] || []).map(x => x.p)).filter(Boolean);
          const { error } = await sb.from('responses').delete().eq('id', r.id);
          if (error) return toast(C.errText(error), 'bad');
          if (files.length) await sb.storage.from('uploads').remove(files).catch(() => {});
          S.responses = S.responses.filter(x => x.id !== r.id);
          S.form.response_count = Math.max(0, S.form.response_count - 1);
          const li = S.forms.find(x => x.id === S.form.id); if (li) li.response_count = S.form.response_count;
          C.head(); render(); toast('Ответ удалён.');
        });
      }
    });
  };

  let rt = null;
  const onInsert = row => {
    if (S.responses && !S.responses.some(r => r.id === row.id)) S.responses.unshift(row);
    if (S.responses) S.form.response_count = Math.max(S.form.response_count, S.responses.length); else S.form.response_count++;
    S.form.last_response_at = row.created_at;
    const li = S.forms.find(x => x.id === S.form.id); if (li) { li.response_count = S.form.response_count; li.last_response_at = row.created_at; }
    fresh.add(row.id);
    C.head();
    if (!pane().hidden) { clearTimeout(rt); rt = setTimeout(render, 250); }
  };

  return { render: first => { wire(); render(first); }, load, onInsert };
};
