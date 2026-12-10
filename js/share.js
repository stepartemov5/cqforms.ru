window.FormShare = C => {
  const { $, esc, nf, L, S, sb, toast } = C;
  const cfg = window.CQ_CONFIG;
  const st = () => S.form.settings || (S.form.settings = {});
  const tg = (key, on, label, dis) => `<label class="tg"><input type="checkbox" data-s="${key}"${on ? ' checked' : ''}${dis ? ' disabled' : ''}><i></i><span>${label}</span></label>`;
  const localDT = iso => { if (!iso) return ''; const d = new Date(iso); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

  const copy = async (text, btn) => {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch {} ta.remove();
    }
    if (btn) { const s = btn.querySelector('span'); const was = s?.textContent; if (s) { s.textContent = 'Скопировано'; setTimeout(() => { s.textContent = was; }, 1400); } }
    else toast('Скопировано.');
  };

  const renderSettings = () => {
    const f = S.form, s = st();
    const el = $('paneSettings');
    el.innerHTML = `<div class="setp">
      <div class="sgroup"><h2>Приём ответов</h2><div class="slist">
        <div class="srow"><span class="sl">Статус</span><div class="sv"><div class="seg" id="sStatus">${[['draft', 'Черновик'], ['open', 'Принимает'], ['closed', 'Закрыта']].map(([k, l]) => `<button type="button" data-status="${k}" aria-pressed="${f.status === k}">${l}</button>`).join('')}</div><span class="hint">Черновик видят только участники организации. Закрытую форму можно открыть по ссылке, но ответить нельзя.</span></div></div>
        <div class="srow"><span class="sl">Закрыть автоматически</span><div class="sv"><input type="datetime-local" id="sClose" min="${localDT(new Date().toISOString()).slice(0, 10)}T00:00" value="${localDT(s.close_at)}"><span class="hint">В это время форма перестанет принимать ответы.</span></div></div>
        <div class="srow"><span class="sl">Лимит ответов</span><div class="sv"><div class="row-in narrow"><input type="number" id="sMax" min="1" max="100000" value="${s.max_responses ?? ''}" placeholder="без лимита"></div><span class="hint">Пригодится, когда мест ограниченное число.</span></div></div>
      </div></div>
      <div class="sgroup"><h2>Кто отвечает</h2><div class="slist">
        <div class="srow"><span class="sl">Доступ</span><div class="sv"><div class="seg" id="sLogin"><button type="button" data-login="0" aria-pressed="${!s.login}">Все, у кого есть ссылка</button><button type="button" data-login="1" aria-pressed="${!!s.login}">Только со входом</button></div><span class="hint">${s.login ? 'Один ответ на аккаунт. В ответах будут видны имя и почта человека.' : 'Без входа и регистрации. Кто ответил, видно, только если спросить об этом в форме.'}</span></div></div>
        <div class="srow"><span class="sl">Один ответ с устройства</span><div class="sv">${tg('once', s.once || s.login, s.login ? 'Уже включено входом' : 'Не давать отправить форму повторно', s.login)}<span class="hint">Без входа это мягкое ограничение: в другом браузере форму можно заполнить снова.</span></div></div>
      </div></div>
      <div class="sgroup"><h2>Тест</h2><div class="slist">
        <div class="srow"><span class="sl">Режим теста</span><div class="sv">${tg('quiz', s.quiz, 'Баллы за вопросы и проверка ответов')}<span class="hint">Баллы и верные ответы задаются в вопросах. До отвечающих они не доходят.</span></div></div>
        ${s.quiz ? `<div class="srow"><span class="sl">После отправки</span><div class="sv">${tg('show_score', s.show_score, 'Показать результат')}${tg('show_answers', s.show_answers && s.show_score, 'Показать верные ответы', !s.show_score)}</div></div>` : ''}
      </div></div>
      <div class="sgroup"><h2>Оформление</h2><div class="slist">
        <div class="srow"><span class="sl">Цвет формы</span><div class="sv"><div class="acc-pick" id="sAccent">${C.ACCENTS.map(([k, l, c]) => `<button type="button" data-acc="${k}" aria-pressed="${(s.accent || 'mono') === k}"><i style="--c:${c[document.documentElement.dataset.theme === 'dark' ? 0 : 1]}"></i>${l}</button>`).join('')}</div></div></div>
        <div class="srow"><span class="sl">Текст после отправки</span><div class="sv"><label class="field wide"><textarea id="sThanks" maxlength="1000" placeholder="Спасибо! Ответ записан.">${esc(s.thanks || '')}</textarea></label></div></div>
      </div></div>
      <div class="sgroup"><h2>Дополнительные настройки</h2><div class="slist danger-zone">
        <div class="dz-row"><div class="dz-txt"><h3>Удалить все ответы</h3><p class="mut">Сама форма останется. Ответов сейчас: ${nf(f.response_count)}.</p></div><button class="btn danger" type="button" id="sWipe"${f.response_count ? '' : ' disabled'}>Удалить ответы…</button></div>
        <div class="dz-row"><div class="dz-txt"><h3>Удалить форму</h3><p class="mut">Вместе с ответами и файлами, без возможности вернуть.</p></div><button class="btn danger" type="button" id="sDel">Удалить…</button></div>
      </div></div>
    </div>`;
  };

  let wiredS = false;
  const wireSettings = () => {
    if (wiredS) return; wiredS = true;
    const el = $('paneSettings');
    el.addEventListener('click', async e => {
      const t = e.target;
      const sb2 = t.closest('[data-status]');
      if (sb2) return C.setStatus(sb2.dataset.status);
      const lg = t.closest('[data-login]');
      if (lg) { if (lg.dataset.login === '1') st().login = true; else delete st().login; C.save(); return renderSettings(); }
      const ac = t.closest('[data-acc]');
      if (ac) { if (ac.dataset.acc === 'mono') delete st().accent; else st().accent = ac.dataset.acc; C.save(); return renderSettings(); }
      if (t.closest('#sWipe')) {
        const ok = await C.dialog({ title: 'Удалить все ответы?', text: `Удалятся все ${nf(S.form.response_count)} ответов и файлы из них.`, confirm: 'удалить', ok: 'Удалить ответы', danger: true });
        if (!ok) return;
        await C.withBusy(t.closest('#sWipe'), async () => {
          if (S.form.questions.some(q => q.type === 'file')) await C.removeFiles(S.form.id).catch(() => {});
          const { error } = await sb.from('responses').delete().eq('form_id', S.form.id);
          if (error) return toast(C.errText(error), 'bad');
          S.responses = []; S.form.response_count = 0;
          const li = S.forms.find(x => x.id === S.form.id); if (li) li.response_count = 0;
          C.head(); renderSettings(); toast('Ответы удалены.');
        });
      }
      if (t.closest('#sDel')) {
        const ok = await C.dialog({ title: 'Удалить форму?', text: 'Форма исчезнет вместе с ответами и файлами.', confirm: 'удалить', ok: 'Удалить форму', danger: true });
        if (ok) await C.withBusy(t.closest('#sDel'), () => C.deleteForm(S.form.id));
      }
    });
    el.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.s) {
        if (t.checked) st()[t.dataset.s] = true; else delete st()[t.dataset.s];
        if (t.dataset.s === 'quiz' && !t.checked) { delete st().show_score; delete st().show_answers; }
        if (t.dataset.s === 'quiz' && t.checked) st().show_score = true;
        if (t.dataset.s === 'show_score' && !t.checked) delete st().show_answers;
        C.save(); C.head();
        return renderSettings();
      }
      if (t.id === 'sClose') {
        if (!t.value) delete st().close_at;
        else {
          const d = new Date(t.value);
          if (d <= new Date()) { toast('Это время уже прошло.', 'bad'); t.value = localDT(st().close_at); return; }
          st().close_at = d.toISOString();
        }
        C.save(); C.head(); return renderSettings();
      }
      if (t.id === 'sMax') {
        const n = L.num(t.value);
        if (n === null || n < 1) delete st().max_responses; else st().max_responses = Math.min(100000, Math.round(n));
        t.value = st().max_responses ?? '';
        C.save(); C.head();
      }
    });
    el.addEventListener('input', e => {
      if (e.target.id === 'sThanks') { if (e.target.value.trim()) st().thanks = e.target.value; else delete st().thanks; C.save(); }
    });
  };

  const qrSvg = (text, dark) => {
    const q = qrcode(0, 'M');
    q.addData(text); q.make();
    const n = q.getModuleCount(), pad = 2;
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + pad} ${y + pad}h1v1h-1z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + pad * 2} ${n + pad * 2}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="${dark || '#1d2024'}"/></svg>`;
  };
  C.qrSvg = qrSvg;

  const keyOf = q => q.key || q.id;
  const htmlExample = () => {
    const f = S.form;
    const action = `${cfg.SUPABASE_URL}/functions/v1/submit?f=${f.slug}`;
    const files = f.questions.some(q => q.type === 'file');
    const lines = [`<form action="${action}" method="post"${files ? ' enctype="multipart/form-data"' : ''}>`];
    for (const q of f.questions) {
      if (q.type === 'section') continue;
      const k = keyOf(q), req = q.required ? ' required' : '', t = (q.title || k).replace(/</g, '&lt;');
      if (L.CHOICE.includes(q.type) && q.type !== 'select') {
        lines.push(`  <fieldset>`, `    <legend>${t}</legend>`);
        for (const o of q.options || []) lines.push(`    <label><input type="${q.type === 'multi' ? 'checkbox' : 'radio'}" name="${k}" value="${(o.label || '').replace(/"/g, '&quot;')}"${q.type === 'single' ? req : ''}> ${(o.label || '').replace(/</g, '&lt;')}</label>`);
        lines.push(`  </fieldset>`);
        continue;
      }
      lines.push(`  <label>${t}`);
      if (q.type === 'select') { lines.push(`    <select name="${k}"${req}>`); for (const o of q.options || []) lines.push(`      <option>${(o.label || '').replace(/</g, '&lt;')}</option>`); lines.push('    </select>'); }
      else if (q.type === 'long') lines.push(`    <textarea name="${k}"${req}></textarea>`);
      else {
        const type = { email: 'email', phone: 'tel', number: 'number', scale: 'number', date: 'date', file: 'file' }[q.type] || 'text';
        const extra = q.type === 'scale' ? ` min="${L.num(q.min) ?? 1}" max="${L.num(q.max) ?? 5}"` : q.type === 'file' ? ' multiple' : '';
        lines.push(`    <input type="${type}" name="${k}"${extra}${req}>`);
      }
      lines.push('  </label>');
    }
    lines.push('  <input name="_gotcha" tabindex="-1" autocomplete="off" style="display:none">', '  <button type="submit">Отправить</button>', '</form>');
    return lines.join('\n');
  };

  const render = () => {
    const f = S.form, s = st();
    const link = C.formLink(f);
    const editor = C.can('editor');
    const off = f.status !== 'open' || C.statusOf(f) !== 'open';
    const el = $('paneShare');
    el.innerHTML = `<div class="sharep">
      ${off ? `<div class="card warn-c"><i class="bx bx-info-circle"></i><div><b>${f.status === 'draft' ? 'Форма пока черновик' : 'Форма сейчас не принимает ответы'}</b><p class="mut">По ссылке форма откроется, но ответ не отправится.</p></div>${editor ? `<button class="btn solid acc-btn" type="button" id="shOpen"><i class="bx bx-globe"></i><span>${f.status === 'draft' ? 'Опубликовать' : 'Открыть приём'}</span></button>` : ''}</div>` : ''}
      <div class="share-grid">
        <article class="card sh-link"><div class="ib-h"><h3>Ссылка</h3></div>
          <div class="link-box"><code id="shUrl">${esc(link)}</code></div>
          <div class="row-btns"><button class="btn sm solid acc-btn" type="button" data-copy="link"><i class="bx bx-copy"></i><span>Скопировать</span></button><a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener"><i class="bx bx-link-external"></i><span>Открыть</span></a></div>
          <p class="hint">Код формы: <b>${esc(f.slug)}</b>. Ссылка остаётся прежней, даже если переименовать форму.</p>
        </article>
        <article class="card sh-qr"><div class="qr" id="shQr">${qrSvg(link)}</div><div class="row-btns"><button class="btn sm" type="button" id="qrPng"><i class="bx bx-download"></i><span>PNG</span></button><button class="btn sm" type="button" id="qrSvg"><i class="bx bx-download"></i><span>SVG</span></button></div></article>
      </div>
      <article class="card"><div class="ib-h"><h3><i class="bx bx-broadcast"></i> Живой экран</h3><a class="btn sm" href="${esc(C.liveLink(f))}" target="_blank" rel="noopener"><i class="bx bx-tv"></i><span>Открыть</span></a></div>
        <p class="mut">Страница для проектора: большой QR-код и результаты, которые меняются сразу после каждого ответа. Лучше всего работает с вопросами «один из списка», «несколько» и шкалой.</p></article>
      <article class="card"><div class="ib-h"><h3><i class="bx bx-code-alt"></i> Встроить на сайт</h3><button class="btn sm" type="button" data-copy="embed"><i class="bx bx-copy"></i><span>Скопировать</span></button></div>
        <p class="mut">Код для страницы сайта: форма появится прямо на ней.</p>
        <pre class="code" id="shEmbed">${esc(`<iframe src="${link}?embed=1" width="100%" height="760" style="border:0;max-width:760px" loading="lazy"></iframe>`)}</pre></article>
      <article class="card own"><div class="ib-h"><h3><i class="bx bx-code-block"></i> Своя форма на сайте</h3>${editor ? tg('site', s.site, s.site ? 'Включено' : 'Выключено') : ''}</div>
        <p class="mut">Для сайтов, где форма уже свёрстана. Заявки с неё попадут сюда так же, как ответы по ссылке, вместе с файлами.</p>
        <div id="sitePanel" class="own-panel${s.site ? ' open' : ''}"${s.site ? '' : ' inert'}>
          <div class="own-panel-in"><div class="own-panel-content">

          <div class="kv"><span class="lbl">адрес для action</span><div class="link-box"><code id="shAction">${esc(`${cfg.SUPABASE_URL}/functions/v1/submit?f=${f.slug}`)}</code><button class="icon-sm" type="button" data-copy="action"><i class="bx bx-copy"></i></button></div></div>
          ${editor ? `<div class="own-set">
            <label class="field"><span>Принимать только с доменов</span><input id="shDomains" value="${esc((s.site_domains || []).join(', '))}" placeholder="example.com, shop.example.com" spellcheck="false"></label>
            <label class="field"><span>После отправки вести на</span><input id="shRedirect" value="${esc(s.site_redirect || '')}" placeholder="https://example.com/thanks" spellcheck="false"></label>
          </div><p class="hint">Пусто в первом поле: принимать отовсюду. Пусто во втором: откроется стандартная страница «Спасибо».</p>
          </div></div>
        </div>
          <div class="keys"><span class="lbl">поля формы (name)</span>${f.questions.filter(q => q.type !== 'section').map(q => `<div class="key-row"><span class="ell">${esc(q.title || 'Без названия')}</span>${editor ? `<input class="line-in mono" data-key="${q.id}" value="${esc(keyOf(q))}" maxlength="40" spellcheck="false">` : `<code>${esc(keyOf(q))}</code>`}</div>`).join('')}</div>
          <div class="ib-h"><span class="lbl">пример HTML</span><button class="btn sm" type="button" data-copy="html"><i class="bx bx-copy"></i><span>Скопировать</span></button></div>
          <pre class="code" id="shHtml">${esc(htmlExample())}</pre>
          <p class="hint">Варианты ответа сопоставляются по тексту. Незнакомое значение сохранится как свой вариант. Скрытое поле _gotcha ловит ботов.</p>` : ''}
      </article>
    </div>`;
  };

  const download = (blob, name) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  let wired = false;
  const wire = () => {
    if (wired) return; wired = true;
    const el = $('paneShare');
    el.addEventListener('click', async e => {
      const t = e.target;
      const c = t.closest('[data-copy]');
      if (c) {
        const f = S.form;
        const text = { link: C.formLink(f), embed: $('shEmbed').textContent, action: `${cfg.SUPABASE_URL}/functions/v1/submit?f=${f.slug}`, html: htmlExample() }[c.dataset.copy];
        return copy(text, c.querySelector('span') ? c : null);
      }
      if (t.closest('#shOpen')) { await C.setStatus('open'); return render(); }
      if (t.closest('#qrSvg')) return download(new Blob([qrSvg(C.formLink(S.form))], { type: 'image/svg+xml' }), `qr-${S.form.slug}.svg`);
      if (t.closest('#qrPng')) {
        const img = new Image();
        img.onload = () => {
          const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
          const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, 1024, 1024);
          cv.toBlob(b => download(b, `qr-${S.form.slug}.png`), 'image/png');
        };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qrSvg(C.formLink(S.form)));
      }
    });
    el.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.s === 'site') {
        if (t.checked) st().site = true; else delete st().site;
        const panel = $('sitePanel');
        const label = t.closest('.tg')?.querySelector('span');
        if (label) label.textContent = t.checked ? 'Включено' : 'Выключено';
        panel.inert = !t.checked;
        requestAnimationFrame(() => panel.classList.toggle('open', t.checked));
        return C.save();
      }
      if (t.id === 'shDomains') {
        const list = t.value.split(/[\s,;]+/).map(x => x.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')).filter(x => /^(\*\.)?[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(x)).slice(0, 20);
        if (list.length) st().site_domains = list; else delete st().site_domains;
        t.value = list.join(', ');
        return C.save();
      }
      if (t.id === 'shRedirect') {
        const v = t.value.trim();
        if (v && !/^https:\/\/[^\s]+$/.test(v)) { toast('Адрес должен начинаться с https://', 'bad'); t.value = st().site_redirect || ''; return; }
        if (v) st().site_redirect = v; else delete st().site_redirect;
        return C.save();
      }
      if (t.dataset.key) {
        const q = S.form.questions.find(x => x.id === t.dataset.key);
        let v = t.value.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
        if (!v || S.form.questions.some(x => x !== q && keyOf(x) === v)) { if (v) toast('Такой ключ уже есть.', 'bad'); v = keyOf(q); }
        if (v === q.id) delete q.key; else q.key = v;
        t.value = keyOf(q);
        $('shHtml').textContent = htmlExample();
        C.save();
      }
    });
  };

  return {
    render: () => { wire(); render(); },
    renderSettings: () => { wireSettings(); renderSettings(); }
  };
};
