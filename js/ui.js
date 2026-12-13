(() => {
  const root = document.documentElement;
  const R = root.dataset.root || '';
  const head = document.head;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const logo = '<svg data-cq-logo viewBox="0 0 48 48" width="32" height="32" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="13"/><rect x="14" y="18" width="20" height="12" rx="4.5"/><path d="M20.5 22V26"/></svg>';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  let tEl = null, tTimer = null;
  const tHide = () => {
    clearTimeout(tTimer);
    tTimer = null;
    if (!tEl) return;
    const old = tEl;
    tEl = null;
    old.classList.remove('show');
    setTimeout(() => old.remove(), 240);
  };
  const toast = (text, kind = 'ok') => {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    if (tEl && kind !== 'bad' && tEl.classList.contains('bad')) return;
    if (!tEl) {
      const current = document.createElement('div');
      current.className = 'toast ' + kind;
      current.innerHTML = '<span class="toast-ic"><i></i></span><span class="toast-txt"></span><button class="toast-close" type="button"><i class="bx bx-x"></i></button>';
      current.querySelector('.toast-close').addEventListener('click', tHide);
      tEl = current;
      box.appendChild(current);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (tEl === current && current.isConnected) current.classList.add('show');
      }));
    }
    tEl.className = 'toast ' + kind + (tEl.classList.contains('show') ? ' show' : '');
    tEl.querySelector('.toast-ic i').className = 'bx ' + (kind === 'bad' ? 'bx-error-circle' : 'bx-check');
    tEl.querySelector('.toast-txt').textContent = text;
    clearTimeout(tTimer);
    tTimer = setTimeout(tHide, kind === 'bad' ? 4600 : 3200);
  };

  const glideMem = new Map();
  const glideRO = 'ResizeObserver' in window ? new ResizeObserver(list => list.forEach(e => glide(e.target, true))) : null;
  const glide = (box, silent) => {
    const act = box.querySelector(':scope > button[aria-pressed="true"], :scope > button[aria-selected="true"]');
    let th = box.querySelector(':scope > .glide-thumb');
    if (!act || !act.offsetWidth) { if (th) th.style.opacity = '0'; return; }
    const key = box.id || box;
    const r = { x: act.offsetLeft, y: act.offsetTop, w: act.offsetWidth, h: act.offsetHeight, br: getComputedStyle(act).borderRadius };
    const put = (el, v) => { el.style.transform = `translate(${v.x}px,${v.y}px)`; el.style.width = v.w + 'px'; el.style.height = v.h + 'px'; el.style.borderRadius = v.br; };
    if (!th) {
      th = document.createElement('span');
      th.className = 'glide-thumb';
      box.prepend(th);
      box.classList.add('has-glide');
      if (glideRO && !box.dataset.glideObs) { box.dataset.glideObs = '1'; glideRO.observe(box); }
      const prev = glideMem.get(key);
      th.style.transition = 'none';
      put(th, prev && !calm() ? prev : r);
      void th.offsetWidth;
      th.style.transition = '';
    }
    th.style.opacity = '1';
    if (silent) { th.style.transition = 'none'; put(th, r); void th.offsetWidth; th.style.transition = ''; }
    else put(th, r);
    glideMem.set(key, r);
  };
  const GLIDE = '.seg, .ptabs, .theme-pick, .acc-pick, .theme-seg';
  const glideAll = scope => (scope.matches?.(GLIDE) ? [scope] : []).concat([...(scope.querySelectorAll?.(GLIDE) || [])]).forEach(b => glide(b));

  let openCs = null;
  const closeCs = () => {
    if (!openCs) return;
    openCs.classList.remove('open');
    openCs.querySelector('.cs-btn').setAttribute('aria-expanded', 'false');
    openCs = null;
  };
  const anchor = (wrap, btn, pop) => {
    const r = btn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, gap = wrap.classList.contains('cs') ? 4 : 6;
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    pop.style.top = (wrap.classList.contains('up') ? Math.max(8, r.top - h - gap) : r.bottom + gap) + 'px';
  };
  const float = (wrap, btn, pop, cap) => {
    Object.assign(pop.style, { position: 'fixed', right: 'auto', bottom: 'auto' });
    const r = btn.getBoundingClientRect(), below = innerHeight - r.bottom - 14, above = r.top - 14;
    if (cap) {
      pop.style.minWidth = '';
      pop.style.width = r.width + 'px';
      pop.style.maxHeight = cap + 'px';
    }
    const need = pop.offsetHeight;
    const up = below < need && above > below;
    wrap.classList.toggle('up', up);
    if (cap) pop.style.maxHeight = Math.max(120, Math.min(cap, up ? above : below)) + 'px';
    anchor(wrap, btn, pop);
  };
  const buildCs = sel => {
    if (sel.dataset.cs) return;
    sel.dataset.cs = '1';
    const wrap = document.createElement('div');
    wrap.className = 'cs' + (sel.classList.contains('sm') ? ' sm' : '') + (sel.classList.contains('type-sel') ? ' wide' : '') + (sel.classList.contains('full') ? ' full' : '') + (sel.classList.contains('blk') ? ' blk' : '');
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.tabIndex = -1;
    wrap.insertAdjacentHTML('beforeend', '<button type="button" class="cs-btn" aria-haspopup="listbox" aria-expanded="false"><span class="cs-val"></span><i class="bx bx-chevron-down"></i></button><div class="cs-menu" role="listbox"></div>');
    const btn = wrap.querySelector('.cs-btn'), menu = wrap.querySelector('.cs-menu');
    const sync = () => {
      const o = sel.options[sel.selectedIndex];
      wrap.querySelector('.cs-val').textContent = o ? o.textContent : '';
      btn.disabled = sel.disabled;
    };
    const draw = () => {
      menu.innerHTML = [...sel.options].map((o, i) => `<button type="button" class="cs-opt" role="option" data-i="${i}" aria-selected="${i === sel.selectedIndex}"${o.disabled ? ' disabled' : ''}><span>${esc(o.textContent)}</span><i class="bx bx-check"></i></button>`).join('');
    };
    const pick = i => {
      if (sel.selectedIndex !== i) {
        sel.selectedIndex = i;
        sync();
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
      closeCs();
      btn.focus({ preventScroll: true });
    };
    btn.addEventListener('click', e => {
      e.stopPropagation();
      if (openCs === wrap) return closeCs();
      closeCs();
      draw();
      float(wrap, btn, menu, 280);
      wrap.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      openCs = wrap;
      menu.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    });
    menu.addEventListener('click', e => { const o = e.target.closest('.cs-opt'); if (o && !o.disabled) pick(+o.dataset.i); });
    btn.addEventListener('keydown', e => {
      if (!['ArrowDown', 'ArrowUp'].includes(e.key) || openCs === wrap) return;
      e.preventDefault();
      let i = sel.selectedIndex + (e.key === 'ArrowDown' ? 1 : -1);
      while (sel.options[i]?.disabled) i += e.key === 'ArrowDown' ? 1 : -1;
      if (i >= 0 && i < sel.options.length) pick(i);
    });
    menu.addEventListener('keydown', e => {
      const items = [...menu.querySelectorAll('.cs-opt:not(:disabled)')];
      const at = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(items.length - 1, at + 1)]?.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); items[Math.max(0, at - 1)]?.focus(); }
    });
    sel.addEventListener('change', sync);
    new MutationObserver(sync).observe(sel, { childList: true, attributes: true, subtree: true });
    sync();
  };

  const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const MONTHS_G = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseDay = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const VALUE = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  let openDp = null;
  const closeDp = () => { if (!openDp) return; openDp.classList.remove('open'); openDp.querySelector('.dp-btn').setAttribute('aria-expanded', 'false'); openDp = null; };
  const buildDp = inp => {
    if (inp.dataset.dp) return;
    inp.dataset.dp = '1';
    const withTime = inp.type === 'datetime-local';
    const panel = !!inp.closest('.setp');
    const wrap = document.createElement('div');
    wrap.className = 'dp' + (inp.classList.contains('fi') ? ' full' : '') + (panel ? ' panel' : '');
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);
    inp.tabIndex = -1;
    wrap.insertAdjacentHTML('beforeend', `<button type="button" class="dp-btn" aria-haspopup="dialog" aria-expanded="false"><i class="bx bx-calendar"></i><span class="dp-val"></span></button><button type="button" class="dp-clear"><i class="bx bx-x"></i></button><div class="dp-pop"><div class="dp-head"><button type="button" class="icon-sm" data-m="-1"><i class="bx bx-chevron-left"></i></button><b class="dp-title"></b><button type="button" class="icon-sm" data-m="1"><i class="bx bx-chevron-right"></i></button></div><div class="dp-week">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<span>${d}</span>`).join('')}</div><div class="dp-days"></div>${withTime ? '<div class="dp-time"><i class="bx bx-time-five"></i><input class="dp-h" inputmode="numeric" maxlength="2" placeholder="18"><span>:</span><input class="dp-mi" inputmode="numeric" maxlength="2" placeholder="00"><button type="button" class="btn sm solid dp-ok">Готово</button></div>' : ''}<div class="dp-foot"><button type="button" class="lnk dp-today">Сегодня</button></div></div>`);
    const btn = wrap.querySelector('.dp-btn'), pop = wrap.querySelector('.dp-pop'), days = wrap.querySelector('.dp-days');
    let view = null, pickDay = null;
    const get = () => VALUE.get.call(inp);
    const sync = () => {
      const v = get(), d = parseDay(v);
      let txt = '';
      if (d) {
        txt = `${d.getDate()} ${MONTHS_G[d.getMonth()]} ${d.getFullYear()}`;
        if (withTime) { const t = /T(\d{2}):(\d{2})/.exec(v); if (t) txt += `, ${t[1]}:${t[2]}`; }
      }
      wrap.querySelector('.dp-val').textContent = txt || (withTime ? 'Дата и время' : 'Выберите дату');
      wrap.classList.toggle('dp-none', !txt);
      btn.disabled = inp.disabled;
    };
    Object.defineProperty(inp, 'value', { configurable: true, get() { return get(); }, set(v) { VALUE.set.call(inp, v); sync(); } });
    const lim = k => parseDay(inp.getAttribute(k));
    const draw = () => {
      const lo = lim('min'), hi = lim('max'), today = ymd(new Date()), cur = pickDay ? ymd(pickDay) : '';
      wrap.querySelector('.dp-title').textContent = `${MONTHS[view.getMonth()]} ${view.getFullYear()}`;
      const first = new Date(view.getFullYear(), view.getMonth(), 1);
      const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
      let html = '';
      for (let i = 0; i < 42; i++) {
        const d = new Date(start); d.setDate(start.getDate() + i);
        const k = ymd(d), off = d.getMonth() !== view.getMonth();
        const dis = (lo && d < lo) || (hi && d > hi);
        html += `<button type="button" data-d="${k}" class="${off ? 'off' : ''}${k === today ? ' now' : ''}" aria-pressed="${k === cur}"${dis ? ' disabled' : ''}>${d.getDate()}</button>`;
      }
      days.innerHTML = html;
    };
    const timeOf = () => {
      const h = Math.min(23, Math.max(0, parseInt(wrap.querySelector('.dp-h').value, 10) || 0));
      const m = Math.min(59, Math.max(0, parseInt(wrap.querySelector('.dp-mi').value, 10) || 0));
      return `${pad(h)}:${pad(m)}`;
    };
    const commit = () => {
      if (!pickDay) return;
      inp.value = ymd(pickDay) + (withTime ? 'T' + timeOf() : '');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const open = () => {
      closeCs(); closeDp(); closeTm();
      const v = get();
      pickDay = parseDay(v);
      view = new Date((pickDay || new Date()).getFullYear(), (pickDay || new Date()).getMonth(), 1);
      if (withTime) {
        const t = /T(\d{2}):(\d{2})/.exec(v);
        wrap.querySelector('.dp-h').value = t ? t[1] : '18';
        wrap.querySelector('.dp-mi').value = t ? t[2] : '00';
      }
      draw();
      if (!panel) float(wrap, btn, pop);
      wrap.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      openDp = wrap;
    };
    btn.addEventListener('click', e => { e.stopPropagation(); if (openDp === wrap) closeDp(); else open(); });
    wrap.querySelector('.dp-clear').addEventListener('click', e => {
      e.stopPropagation(); closeDp();
      inp.value = '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
    pop.addEventListener('click', e => {
      e.stopPropagation();
      const m = e.target.closest('[data-m]');
      if (m) { view.setMonth(view.getMonth() + +m.dataset.m); return draw(); }
      const d = e.target.closest('[data-d]');
      if (d && !d.disabled) {
        pickDay = parseDay(d.dataset.d);
        if (withTime) { draw(); wrap.querySelector('.dp-h').focus(); return; }
        commit(); closeDp(); btn.focus({ preventScroll: true }); return;
      }
      if (e.target.closest('.dp-today')) { pickDay = new Date(); pickDay.setHours(0, 0, 0, 0); view = new Date(pickDay.getFullYear(), pickDay.getMonth(), 1); if (withTime) return draw(); commit(); closeDp(); return; }
      if (e.target.closest('.dp-ok')) { if (!pickDay) { pickDay = new Date(); pickDay.setHours(0, 0, 0, 0); } commit(); closeDp(); btn.focus({ preventScroll: true }); }
    });
    pop.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.dp-time input')) { e.preventDefault(); pop.querySelector('.dp-ok').click(); } });
    new MutationObserver(sync).observe(inp, { attributes: true, attributeFilter: ['disabled', 'value'] });
    sync();
  };
  document.addEventListener('click', e => { if (openDp && !e.target.closest('.dp.open')) closeDp(); });

  let tmEl = null, tmFor = null;
  const themeMode = () => { let m = null; try { m = localStorage.getItem('theme'); } catch (e) {} return m || (root.dataset.sys ? 'system' : 'dark'); };
  const closeTm = () => {
    if (!tmEl) return;
    const panel = tmEl, trigger = tmFor;
    tmEl = null; tmFor = null;
    trigger?.setAttribute('aria-expanded', 'false');
    trigger?.classList.remove('on');
    panel.classList.add('closing');
    const remove = () => { if (panel.isConnected) panel.remove(); };
    panel.addEventListener('transitionend', e => { if (e.target === panel && e.propertyName === 'opacity') remove(); }, { once: true });
    setTimeout(remove, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220);
  };

  const DP = 'input[type=date], input[type=datetime-local]';
  const enhance = scope => {
    if (!scope.querySelectorAll) return;
    if (scope.matches?.('select.sel')) buildCs(scope);
    scope.querySelectorAll('select.sel').forEach(buildCs);
    if (scope.matches?.(DP)) buildDp(scope);
    scope.querySelectorAll(DP).forEach(buildDp);
  };
  document.addEventListener('click', e => { if (openCs && !e.target.closest('.cs.open')) closeCs(); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (openCs) { const b = openCs.querySelector('.cs-btn'); closeCs(); b.focus(); }
    if (openDp) { const b = openDp.querySelector('.dp-btn'); closeDp(); b.focus(); }
    if (tmEl) { const b = tmFor; closeTm(); b?.focus(); }
  });
  addEventListener('resize', () => { closeCs(); closeDp(); closeTm(); });
  addEventListener('scroll', closeTm, { passive: true });
  addEventListener('scroll', e => {
    if (openCs && !openCs.contains(e.target)) anchor(openCs, openCs.querySelector('.cs-btn'), openCs.querySelector('.cs-menu'));
    if (openDp && !openDp.classList.contains('panel') && !openDp.contains(e.target)) anchor(openDp, openDp.querySelector('.dp-btn'), openDp.querySelector('.dp-pop'));
  }, { capture: true, passive: true });
  document.addEventListener('click', e => { if (tmEl && !e.target.closest('.tm') && !e.target.closest('[data-theme-btn]')) closeTm(); }, true);

  const start = () => {
    enhance(document.body);
    glideAll(document.body);
    new MutationObserver(list => {
      for (const m of list) {
        for (const n of m.addedNodes) if (n.nodeType === 1) { enhance(n); glideAll(n); }
        if (m.type === 'attributes' && m.target.closest) {
          const box = m.target.closest(GLIDE);
          if (box && m.target.parentElement === box) glide(box);
        }
        if (m.type === 'childList' && m.target.matches?.(GLIDE)) glide(m.target);
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected', 'hidden'] });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.toast = toast;
  window.UI = { esc, toast, logo, glide, enhance };
  UI.closePopups = () => { closeCs(); closeDp(); closeTm(); };

  if (!head.querySelector('link[rel="manifest"]')) head.insertAdjacentHTML('beforeend', `<link rel="manifest" href="${R}manifest.json">`);
  const tint = head.querySelector('meta[name="theme-color"]') || head.appendChild(Object.assign(document.createElement('meta'), { name: 'theme-color' }));
  const favicon = head.querySelector('link[rel="icon"][type="image/svg+xml"]');
  document.querySelectorAll('[data-logo]').forEach(el => { el.innerHTML = logo; });

  const sysLight = matchMedia('(prefers-color-scheme: light)');
  const resolve = m => m === 'system' ? (sysLight.matches ? 'light' : 'dark') : m;
  const accentColors = () => {
    const styles = getComputedStyle(root);
    return {
      bg: styles.getPropertyValue('--accent').trim() || '#f2f4f7',
      fg: styles.getPropertyValue('--accent-fg').trim() || '#0e1013'
    };
  };
  const landing = () => document.body?.classList.contains('landing-page');
  const logoColors = () => landing() ? { bg: '#d0d1d4', fg: '#191a1e' } : accentColors();
  const paintLogo = () => {
    const { bg, fg } = logoColors();
    document.querySelectorAll('svg[data-cq-logo]').forEach(svg => {
      const rects = svg.querySelectorAll('rect');
      if (rects[0]) rects[0].setAttribute('fill', bg);
      if (rects[1]) rects[1].setAttribute('stroke', fg);
      svg.querySelectorAll('path').forEach(path => path.setAttribute('stroke', fg));
    });
  };
  const paintFavicon = () => {
    if (!favicon) return;
    const { bg, fg } = logoColors();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="44" height="44" rx="13" fill="${bg}"/><rect x="14" y="18" width="20" height="12" rx="4.5" stroke="${fg}"/><path d="M20.5 22V26" stroke="${fg}"/></svg>`;
    favicon.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
  };
  const paintTheme = () => {
    const dark = root.dataset.theme === 'dark';
    paintLogo();
    paintFavicon();
    document.querySelectorAll('[data-theme-icon]').forEach(i => { i.className = 'bx ' + (dark ? 'bx-sun' : 'bx-moon'); });
    tint.content = dark ? '#111317' : '#f4f5f7';
  };
  const applyTheme = theme => {
    root.dataset.theme = theme;
    paintTheme();
    document.dispatchEvent(new Event('themechange'));
  };
  UI.paintLogo = paintLogo;
  document.addEventListener('themechange', () => { paintLogo(); paintFavicon(); });
  UI.themeMode = themeMode;
  UI.setTheme = mode => {
    try { localStorage.setItem('theme', mode); } catch (e) {}
    const next = resolve(mode);
    if (next === root.dataset.theme) { paintTheme(); document.dispatchEvent(new Event('themechange')); return; }
    if (document.startViewTransition && !calm()) document.startViewTransition(() => applyTheme(next));
    else if (!calm()) {
      root.classList.add('theme-transition');
      applyTheme(next);
      setTimeout(() => root.classList.remove('theme-transition'), 380);
    } else applyTheme(next);
  };
  sysLight.addEventListener('change', () => { if (themeMode() === 'system') applyTheme(resolve('system')); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-theme-btn]');
    if (b) { e.stopPropagation(); UI.setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'); }
  });
  paintTheme();

  addEventListener('storage', e => {
    if (e.key === 'theme' && e.newValue) applyTheme(resolve(e.newValue));
    if (e.key === 'accent' && !root.dataset.lockAccent) { root.dataset.accent = e.newValue || 'mono'; document.dispatchEvent(new Event('themechange')); }
  });
})();
