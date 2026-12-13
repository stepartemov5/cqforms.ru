(async () => {
  const cfg = window.CQ_CONFIG;
  const root = document.documentElement;
  const ROOT = root.dataset.root || '';
  const HOME = ROOT || './';
  const sb = supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return location.replace(HOME);

  const $ = id => document.getElementById(id);
  const { esc, toast } = UI;
  const withBusy = async (button, action) => {
    if (!button) return action();
    if (button.dataset.busy === '1') return;
    button.dataset.busy = '1';
    button.disabled = true;
    button.classList.add('loading');
    try { return await action(); }
    finally {
      if (button.isConnected) {
        button.disabled = false;
        button.classList.remove('loading');
        delete button.dataset.busy;
      }
    }
  };
  const L = window.FormLogic;
  const nf = (n, o) => new Intl.NumberFormat('ru', o).format(n);
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }
  };
  const uid = p => p + Math.random().toString(36).slice(2, 8);
  const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k > 1 && k < 5 ? b : k === 1 ? a : c; };
  const ago = iso => {
    if (!iso) return '';
    const d = new Date(iso), mins = (Date.now() - d) / 60000;
    if (mins < 1) return 'Только что';
    if (mins < 60) return `${Math.floor(mins)} мин назад`;
    const day0 = new Date(); day0.setHours(0, 0, 0, 0);
    const hm = d.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
    if (d >= day0) return `Сегодня в ${hm}`;
    if (d >= day0 - 864e5) return `Вчера в ${hm}`;
    return d.toLocaleDateString('ru', { day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  };

  let user = session.user;
  const S = { orgs: [], org: store.get('org'), forms: [], form: null, responses: null, invites: [], people: null };
  const RANK = { owner: 4, admin: 3, editor: 2, viewer: 1 };
  const ROLE_NAME = { owner: 'Владелец', admin: 'Админ', editor: 'Редактор', viewer: 'Читатель' };
  const ROLE_DESC = {
    owner: 'Может всё, включая удаление организации и назначение владельцев.',
    admin: 'Приглашает людей, меняет роли, создаёт и правит формы.',
    editor: 'Создаёт и правит формы, удаляет ответы.',
    viewer: 'Смотрит формы и ответы, ничего не меняет.'
  };
  const org = () => S.orgs.find(o => o.id === S.org);
  const can = min => (RANK[org()?.role] || 0) >= RANK[min];

  const finishBoot = () => {
    const boot = $('boot');
    if (boot.hidden || boot.classList.contains('out')) return;
    boot.classList.add('out');
    setTimeout(() => { boot.hidden = true; }, 260);
  };

  const meta = () => user.user_metadata || {};
  const ym = () => ({ ...(meta().custom_claims || {}), ...meta() });
  const idName = () => { const m = ym(); return m.full_name || m.name || m.display_name || m.real_name || m.login || ''; };
  const myName = () => meta().cq_name || idName() || user.email || '';
  const myAvatar = () => {
    const m = ym(), a = m.cq_avatar;
    if (a === 'none') return '';
    return a || m.avatar_url || m.picture || (m.default_avatar_id && String(m.is_avatar_empty) !== 'true' ? `https://avatars.yandex.net/get-yapic/${m.default_avatar_id}/islands-200` : '');
  };
  const picCache = new Map();
  const pic = (url, done) => {
    const hit = picCache.get(url);
    if (hit) { done(hit.cloneNode()); return true; }
    const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer';
    img.onload = () => { picCache.set(url, img); done(img.cloneNode()); };
    img.src = url;
    return false;
  };
  const paintMe = el => {
    const url = myAvatar(), n = myName(), ok = !!url && /^https:\/\//.test(url);
    const hasImg = el.firstElementChild?.tagName === 'IMG';
    if (!ok) { el.dataset.shown = ''; el.textContent = (n[0] || '?').toUpperCase(); return; }
    if (el.dataset.shown === url && hasImg) return;
    const put = img => { if (!el.isConnected || myAvatar() !== url) return; el.dataset.shown = url; el.replaceChildren(img); };
    if (pic(url, put)) return;
    if (!hasImg) el.textContent = (n[0] || '?').toUpperCase();
  };
  const personHtml = p => {
    const name = (p?.name || '').trim(), mail = p?.email || '', av = /^https:\/\//.test(p?.avatar || '') ? p.avatar : '';
    return `<span class="person"><span class="me-dot"${av ? ` data-av="${esc(av)}"` : ''}>${esc(((name || mail)[0] || '?').toUpperCase())}</span>` +
      `<span class="person-t"><b>${esc(name || mail)}</b>${name && mail ? `<small>${esc(mail)}</small>` : ''}</span></span>`;
  };
  const paintPeople = box => box.querySelectorAll('[data-av]').forEach(el => {
    const url = el.dataset.av; el.removeAttribute('data-av');
    pic(url, img => { if (el.isConnected) el.replaceChildren(img); });
  });
  const paintHeader = () => {
    if (!$('who').querySelector('.me-dot')) $('who').innerHTML = '<span class="me-dot"></span><span class="me-txt"><b></b><small></small></span>';
    paintMe($('who').firstChild);
    $('who').querySelector('b').textContent = myName();
    $('who').querySelector('small').textContent = user.email || '';
    $('amName').textContent = myName();
    $('amMail').textContent = user.email || '';
    if ($('pfShown')) $('pfShown').textContent = myName();
  };
  paintHeader();
  const signOut = button => withBusy(button, async () => {
    await flush();
    await sb.auth.signOut();
    location.replace(HOME);
  });
  const sidePanel = $('sidePanel');
  const who = $('who');
  const orgSwitcherPanel = $('orgSwitchPanel');
  const setOrgPanel = on => {
    orgSwitcherPanel.classList.toggle('open', on);
    orgSwitcherPanel.inert = !on;
    $('swBtn').setAttribute('aria-expanded', String(on));
  };
  const themeQuick = $('sideThemeSeg');
  const setPanel = on => { sidePanel.classList.toggle('open', on); sidePanel.inert = !on; who.setAttribute('aria-expanded', String(on)); };
  const paintThemeSeg = () => themeQuick.querySelectorAll('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeSet === UI.themeMode())));
  who.onclick = () => { if (matchMedia('(max-width: 860px)').matches) { setPanel(false); go('#/profile'); } else setPanel(!sidePanel.classList.contains('open')); };
  $('swBtn').onclick = () => setOrgPanel(!orgSwitcherPanel.classList.contains('open'));
  orgSwitcherPanel.addEventListener('click', e => {
    const b = e.target.closest('[data-switch-org]');
    if (b) {
      const id = b.dataset.switchOrg;
      if (id === S.org) return setOrgPanel(false);
      return withBusy(b, async () => { await switchOrg(id); setOrgPanel(false); });
    }
    if (e.target.closest('#swSettings')) setOrgPanel(false);
  });
  document.addEventListener('click', e => {
    if (orgSwitcherPanel.classList.contains('open') && !e.target.closest('#orgSwitcher')) setOrgPanel(false);
  });
  themeQuick.addEventListener('click', e => {
    const t = e.target.closest('[data-theme-set]');
    if (t) UI.setTheme(t.dataset.themeSet);
  });
  sidePanel.addEventListener('click', e => { if (e.target.closest('a')) setPanel(false); });
  document.addEventListener('click', e => { if (sidePanel.classList.contains('open') && !e.target.closest('#sidePanel') && !e.target.closest('#who')) setPanel(false); });
  addEventListener('hashchange', () => { setPanel(false); setOrgPanel(false); });
  document.addEventListener('themechange', paintThemeSeg);
  paintThemeSeg();
  $('amOut').onclick = e => signOut(e.currentTarget);
  $('out').onclick = e => signOut(e.currentTarget);

  const errText = e => {
    const m = String(e?.message || e || '');
    if (/last_owner/.test(m)) return 'В организации должен остаться хотя бы один владелец.';
    if (/exists/.test(m)) return 'Этот человек уже в списке.';
    if (/bad_email/.test(m)) return 'В адресе почты ошибка.';
    if (/too_many/.test(m)) return 'Лимит исчерпан.';
    if (/403|forbidden|42501|permission|row-level security|rls/i.test(m)) return 'Нет прав на выполнение операции в базе данных.';
    return 'Сервер вернул ошибку, изменения не применились.';
  };

  const syncGlide = (container, silent) => { if (container) UI.glide(container, silent); };
  const syncAllGlides = () => document.querySelectorAll('.seg, .ptabs, .acc-pick, .theme-pick, .theme-seg').forEach(box => UI.glide(box, true));
  addEventListener('resize', syncAllGlides, { passive: true });

  let dialogResolve = null, lastActionElement = null;
  document.addEventListener('click', e => { lastActionElement = e.target.closest('button, a'); }, true);
  const dialog = o => new Promise(res => {
    const d = $('actionPanel');
    const home = $('ws');
    if (dialogResolve) dialogResolve(null);
    dialogResolve = res;
    const trigger = lastActionElement;
    const orgGrid = trigger?.closest('.org-card')?.parentElement;
    const row = trigger?.closest('.qc,.frow,.srow,.mrow,.dz-row,.org-card,.rcard,.rrow');
    const list = row?.closest('.slist');
    const group = list?.closest('.sgroup');
    const anchor = orgGrid?.classList.contains('org-grid')
      ? orgGrid
      : group || list || row || trigger?.parentElement;
    if (anchor?.isConnected && anchor.parentElement && !d.contains(anchor)) {
      anchor.parentElement.insertBefore(d, anchor.nextSibling);
    } else {
      home.insertBefore(d, home.firstElementChild);
    }
    const focusBack = document.activeElement;
    $('dlgT').textContent = o.title;
    $('dlgD').textContent = o.text || '';
    $('dlgD').hidden = !o.text;
    $('dlgF').hidden = !o.input && !o.confirm;
    $('dlgL').innerHTML = o.confirm ? `Для подтверждения введите <span class="cmd">${esc(o.confirm)}</span>` : esc(o.label || '');
    $('dlgIn').value = o.value || '';
    $('dlgIn').placeholder = o.placeholder || '';
    $('dlgIn').maxLength = o.max || 200;
    const yes = $('dlgYes');
    yes.textContent = o.ok || 'Готово';
    yes.classList.toggle('bad', !!o.danger);
    d.classList.toggle('action-panel-danger', !!o.danger);
    const sync = () => {
      yes.disabled = o.confirm ? $('dlgIn').value.trim() !== o.confirm : o.input ? !$('dlgIn').value.trim() : false;
    };
    sync();
    $('dlgIn').oninput = sync;
    let closed = false;
    const close = value => {
      if (closed) return;
      closed = true;
      d.classList.remove('open');
      clearTimeout(d._t);
      d._t = setTimeout(() => {
        d.hidden = true;
        d.classList.remove('action-panel-danger');
        home.insertBefore(d, home.firstElementChild);
      }, 220);
      document.removeEventListener('keydown', key);
      dialogResolve = null;
      res(value);
      if (focusBack?.isConnected && !focusBack.closest('[hidden]')) focusBack.focus({ preventScroll: true });
    };
    const key = e => {
      if (e.key === 'Escape') close(null);
      if (e.key === 'Enter' && !yes.disabled && document.activeElement !== $('dlgNo')) {
        e.preventDefault();
        yes.click();
      }
    };
    yes.onclick = () => close(o.input ? $('dlgIn').value.trim() : true);
    $('dlgNo').onclick = () => close(null);
    document.addEventListener('keydown', key);
    clearTimeout(d._t);
    d.hidden = false;
    d.classList.remove('open');
    void d.offsetWidth;
    d.classList.add('open');
    requestAnimationFrame(() => (o.input || o.confirm ? $('dlgIn') : $('dlgNo')).focus({ preventScroll: true }));
  });

  const formLink = f => new URL(ROOT + 'f/' + f.slug, location.href).href;
  const liveLink = f => new URL(ROOT + 'live/?id=' + f.id, location.href).href;
  const STATUS = { draft: ['Черновик', 'st-draft'], open: ['Принимает ответы', 'st-open'], closed: ['Закрыта', 'st-closed'] };
  const statusOf = f => {
    const s = f.settings || {};
    if (f.status === 'open' && s.close_at && new Date(s.close_at) <= new Date()) return 'closed';
    if (f.status === 'open' && L.num(s.max_responses) !== null && f.response_count >= L.num(s.max_responses)) return 'closed';
    return f.status;
  };

  const saveTimers = new Map();
  const savingForms = new Map();
  const dirtyForms = new Set();
  const pendingForms = new Map();
  const setSaveState = (st, id = S.form?.id) => {
    if (id && S.form?.id !== id) return;
    const el = $('saveSt');
    el.dataset.st = st;
    el.textContent = st === 'saving' ? 'Сохранение' : st === 'saved' ? 'Сохранено' : st === 'error' ? 'Не сохранилось' : '';
  };
  const scheduleSave = (id, delay) => {
    clearTimeout(saveTimers.get(id));
    saveTimers.set(id, setTimeout(() => flush(id), delay));
  };
  const save = (delay = 700) => {
    if (!S.form) return;
    const id = S.form.id;
    dirtyForms.add(id);
    setSaveState('saving', id);
    scheduleSave(id, delay);
  };
  const flush = async (formId = S.form?.id) => {
    if (!formId) return;
    clearTimeout(saveTimers.get(formId));
    saveTimers.delete(formId);

    const pending = pendingForms.get(formId);
    if (pending) await pending;

    const current = S.form?.id === formId ? S.form : S.forms.find(f => f.id === formId);
    if (!current) {
      dirtyForms.delete(formId);
      return;
    }
    if (!dirtyForms.has(formId)) return;

    const running = savingForms.get(formId);
    if (running) {
      const succeeded = await running;
      if (succeeded && dirtyForms.has(formId)) return flush(formId);
      return;
    }

    dirtyForms.delete(formId);
    const patch = {
      title: current.title,
      description: current.description,
      questions: current.questions,
      settings: current.settings,
      status: current.status
    };
    const request = (async () => {
      try {
        const { data, error } = await sb.from('forms').update(patch).eq('id', formId).select('updated_at').single();
        if (error) throw error;
        current.updated_at = data.updated_at;
        const listItem = S.forms.find(f => f.id === formId);
        if (listItem) Object.assign(listItem, {
          title: current.title,
          status: current.status,
          settings: current.settings,
          updated_at: current.updated_at,
          questions: current.questions
        });
        if (S.form?.id === formId && !dirtyForms.has(formId)) setSaveState('saved', formId);
        return true;
      } catch (error) {
        dirtyForms.add(formId);
        if (S.form?.id === formId) {
          setSaveState('error', formId);
          toast('Изменения не сохранились, новая попытка через пару секунд.', 'bad');
        }
        scheduleSave(formId, 3000);
        return false;
      }
    })();
    savingForms.set(formId, request);
    const succeeded = await request;
    if (savingForms.get(formId) === request) savingForms.delete(formId);
    if (succeeded && dirtyForms.has(formId)) return flush(formId);
  };

  addEventListener('beforeunload', e => {
    if (dirtyForms.size || pendingForms.size) {
      dirtyForms.forEach(id => flush(id));
      e.preventDefault();
    }
  });

  const C = {
    sb, $, esc, nf, toast, store, L, uid, plural, ago, S, can, dialog, withBusy, formLink, liveLink, save, flush, statusOf, STATUS,
    personHtml, paintPeople, errText, user: () => user,
    head: () => renderFormHead(), go: h => go(h), syncGlide, syncAllGlides
  };
  const editor = window.FormEditor(C);
  const results = window.FormResults(C);
  const share = window.FormShare(C);

  const opts = list => list.map(l => ({ id: uid('o'), label: l }));
  const TEMPLATES = window.FormTemplates(uid, opts);

  const loadOrgs = async () => {
    const { data, error } = await sb.rpc('my_orgs');
    if (error) throw error;
    S.orgs = (data || []).map(item => ({
      ...item,
      role: String(item.role || '').trim().toLowerCase()
    }));
    if (!org()) S.org = S.orgs[0]?.id || null;
    if (S.org) store.set('org', S.org);
    await loadOrgMeta().catch(() => {});
  };
  const loadOrgMeta = async () => {
    if (!S.orgs.length) return;
    const { data, error } = await sb.from('orgs').select('id, description').in('id', S.orgs.map(o => o.id));
    if (error) { S.hasDesc = false; return; }
    S.hasDesc = true;
    for (const r of data || []) { const o = S.orgs.find(x => x.id === r.id); if (o) o.description = r.description || ''; }
  };
  const loadInvites = async () => {
    const { data } = await sb.rpc('my_invites');
    S.invites = data || [];
  };
  const loadForms = async () => {
    if (!S.org) { S.forms = []; return; }
    const want = S.org;
    const { data, error } = await sb.from('forms').select('id, slug, title, status, settings, questions, response_count, last_response_at, updated_at, created_at')
      .eq('org_id', want).order('updated_at', { ascending: false });
    if (want !== S.org) return;
    if (error) { toast(errText(error), 'bad'); return; }
    S.forms = data || [];
  };

  const orgAva = (el, o) => {
    const icon = () => { el.dataset.shown = ''; el.innerHTML = '<i class="bx bx-buildings"></i>'; };
    const url = /^https:\/\//.test(o?.avatar || '') ? o.avatar : '';
    if (!url) { icon(); return; }
    if (el.dataset.shown === url && el.firstElementChild) return;
    icon();
    pic(url, img => { if (el.isConnected) { el.dataset.shown = url; el.replaceChildren(img); } });
  };
  const renderSwitcher = () => {
    const o = org();
    orgAva($('swAva'), o);
    $('swName').textContent = o?.name || '';
    const options = $('orgOptions');
    options.innerHTML = S.orgs.map(x => '<button type="button" class="org-option" data-switch-org="' + esc(x.id) + '" aria-pressed="' + (x.id === S.org) + '"><span class="org-ava" data-switch-avatar="' + esc(x.id) + '"></span><span class="org-option-copy"><b>' + esc(x.name) + '</b></span>' + (x.id === S.org ? '<i class="bx bx-check org-option-check"></i>' : '') + '</button>').join('');
    options.querySelectorAll('[data-switch-avatar]').forEach(el => orgAva(el, S.orgs.find(x => x.id === el.dataset.switchAvatar)));
  };
  document.addEventListener('click', e => {
    if (!e.target.closest('.menu-wrap')) closeMenus();
  });
  const switchOrg = async id => {
    setOrgPanel(false);
    if (id === S.org) return;
    await flush();
    S.org = id; store.set('org', id); S.forms = []; S.people = null;
    renderSwitcher();
    await loadForms();
    show();
  };

  const closeMenus = () => document.querySelectorAll('.menu:not([hidden])').forEach(m => {
    m.classList.add('closing');
    m.inert = true;
    m.previousElementSibling?.setAttribute('aria-expanded', 'false');
    clearTimeout(m._closeTimer);
    m._closeTimer = setTimeout(() => {
      if (!m.classList.contains('closing')) return;
      m.hidden = true;
      m.classList.remove('closing');
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220);
  });
  const capCopy = value => { const text = String(value ?? ''); const at = text.search(/[а-яёa-z]/iu); return at < 0 ? text : text.slice(0, at) + text[at].toLocaleUpperCase('ru') + text.slice(at + 1); };
  $('tplGrid').innerHTML = TEMPLATES.map(([k, l, ic, d]) => `<button class="tpl-i${k === 'blank' ? ' blank' : ''}" type="button" data-tpl="${k}"><span class="tpl-ic"><i class="bx ${k === 'blank' ? 'bx-plus' : ic}"></i></span><b>${esc(capCopy(l))}</b><span>${esc(capCopy(d))}</span></button>`).join('');
  $('tplGrid').onclick = e => { const b = e.target.closest('[data-tpl]'); if (b) createForm(b.dataset.tpl, null, b); };
  $('newBtn').onclick = e => createForm('blank', null, e.currentTarget);

  const createForm = (tpl, copy, button) => {
    if (!can('editor')) {
      const currentRole = org()?.role;
      const label = ROLE_NAME[currentRole] || currentRole || 'Не определена';
      return toast(`Создание формы недоступно. Роль в организации: ${label}.`, 'bad');
    }
    const base = copy || TEMPLATES.find(t => t[0] === tpl)[4]();
    const now = new Date().toISOString();
    const row = { id: crypto.randomUUID(), org_id: S.org, title: base.title || '', description: base.description || '', questions: base.questions || [], settings: base.settings || {}, status: 'draft' };
    const local = { ...row, slug: '', response_count: 0, created_at: now, updated_at: now };
    S.forms.unshift(local);
    const o = org(); if (o) o.forms++;
    S.form = local; S.responses = [];
    setSaveState('saving');
    go(`#/form/${local.id}/edit`);
    if (!copy) editor.focusFirst();

    const pendingInsert = sb.from('forms').insert(row).select('slug').single().then(({ data, error }) => {
      if (error) {
        S.forms = S.forms.filter(x => x.id !== local.id);
        if (o) o.forms = Math.max(0, o.forms - 1);
        if (S.form === local) {
          S.form = null;
          setSaveState('error');
          toast(errText(error), 'bad');
          go('#/');
        } else toast('Новая форма не сохранилась.', 'bad');
        return;
      }
      const latest = {
        title: local.title,
        description: local.description,
        questions: local.questions,
        settings: local.settings,
        status: local.status
      };
      Object.assign(local, data, latest);
      if (S.form === local) {
        if (!dirtyForms.has(local.id)) setSaveState('saved', local.id);
        renderFormHead();
      }
    }).catch(error => {
      S.forms = S.forms.filter(x => x.id !== local.id);
      if (o) o.forms = Math.max(0, o.forms - 1);
      if (S.form === local) {
        S.form = null;
        setSaveState('error');
        toast(errText(error), 'bad');
        go('#/');
      }
    }).finally(() => pendingForms.delete(local.id));
    pendingForms.set(local.id, pendingInsert);
  };

  const renderInvites = () => {
    const box = $('invites');
    box.innerHTML = S.invites.map(i => `<div class="invite card" data-inv="${i.id}"><i class="bx bx-envelope-open"></i><div class="inv-t"><b>Вас зовут в «${esc(i.org)}»</b><span class="mut">${i.by?.name || i.by?.email ? esc(i.by.name || i.by.email) + ' зовёт' : 'Приглашение'} с ролью «${ROLE_NAME[i.role]}».</span></div><div class="inv-act"><button class="btn sm solid acc-btn" type="button" data-acc="${i.id}">Принять</button><button class="btn sm ghost" type="button" data-dec="${i.id}">Отклонить</button></div></div>`).join('');
  };
  $('invites').onclick = async e => {
    const a = e.target.closest('[data-acc]'), d = e.target.closest('[data-dec]');
    if (!a && !d) return;
    const b = a || d;
    await withBusy(b, async () => {
      if (a) {
        const { data, error } = await sb.rpc('accept_invite', { p_id: a.dataset.acc });
        if (error) return toast(errText(error), 'bad');
        await Promise.all([loadOrgs(), loadInvites()]);
        await switchOrg(data);
        toast('Теперь вы в команде.');
        renderInvites(); show();
      } else {
        const { error } = await sb.rpc('decline_invite', { p_id: d.dataset.dec });
        if (error) return toast(errText(error), 'bad');
        await loadInvites(); renderInvites();
      }
    });
  };

  let flt = 'all';
  const formRow = f => {
    const st = statusOf(f), [stl, stc] = STATUS[st];
    const qn = (f.questions || []).filter(q => q.type !== 'section').length;
    const href = can('editor') ? `#/form/${f.id}/edit` : `#/form/${f.id}/answers`;
    return `<div class="frow" data-id="${f.id}">
      <a class="fr-main" href="${href}"><span class="fr-ic"><i class="bx ${f.settings?.quiz ? 'bx-trophy' : 'bx-spreadsheet'}"></i></span><span class="fr-t"><b>${esc(f.title || 'Без названия')}</b><small>${nf(qn)} ${plural(qn, 'вопрос', 'вопроса', 'вопросов')}${f.settings?.quiz ? ' · Тест' : ''}</small></span></a>
      <span class="fr-st"><span class="st ${stc}">${stl}</span></span>
      <a class="fr-n" href="#/form/${f.id}/answers"><b>${nf(f.response_count)}</b><span>${plural(f.response_count, 'ответ', 'ответа', 'ответов')}</span></a>
      <span class="fr-d">${esc(ago(f.updated_at))}</span>
      ${can('editor') ? `<div class="fr-m"><a class="icon-sm" href="${esc(formLink(f))}" target="_blank" rel="noopener"><i class="bx bx-link-external"></i></a><button class="icon-sm" type="button" data-dup="${f.id}"><i class="bx bx-duplicate"></i></button><button class="icon-sm bad" type="button" data-del="${f.id}"><i class="bx bx-trash"></i></button></div>` : '<span></span>'}
    </div>`;
  };
  const query = () => $('fq').value.trim().toLowerCase();
  const filtered = () => S.forms.filter(f => (flt === 'all' || statusOf(f) === flt) && (!query() || (f.title || 'без названия').toLowerCase().includes(query())));
  const renderForms = () => {
    renderInvites();
    const total = S.forms.length;
    const open = S.forms.filter(f => statusOf(f) === 'open').length;
    const drafts = S.forms.filter(f => statusOf(f) === 'draft').length;
    const responses = S.forms.reduce((sum, f) => sum + (Number(f.response_count) || 0), 0);
    $('statForms').textContent = nf(total);
    $('statOpen').textContent = nf(open);
    $('statDraft').textContent = nf(drafts);
    $('statResponses').textContent = nf(responses);
    $('formsOrg').textContent = '';
    $('newBtn').hidden = !can('editor');
    $('tplSec').hidden = !can('editor');
    $('fTool').hidden = !S.forms.length;
    const cnt = k => k === 'all' ? S.forms.length : S.forms.filter(f => statusOf(f) === k).length;
    $('fFilter').innerHTML = [['all', 'Все'], ['open', 'Принимают'], ['draft', 'Черновики'], ['closed', 'Закрытые']]
      .map(([k, l]) => `<button type="button" data-flt="${k}" aria-pressed="${k === flt}"><span>${l}</span><b class="cnt">${nf(cnt(k))}</b></button>`).join('');
    if (!S.forms.length) {
      $('formList').innerHTML = `<div class="flist-empty"><b>Форм пока нет</b><span>${can('editor') ? 'Можно начать с пустой формы или с шаблона ниже.' : 'В этой организации ещё нет форм. Создавать их могут редакторы и админы.'}</span></div>`;
      return;
    }
    const list = filtered();
    $('formList').innerHTML = list.length
      ? `<div class="fr-head"><span>Название</span><span>Статус</span><span>Ответы</span><span>Изменена</span><span></span></div>${list.map(formRow).join('')}`
      : `<div class="flist-empty"><b>Ничего не нашлось</b>${query() ? '<span>Попробуйте изменить запрос или проверить написание.</span>' : ''}</div>`;
  };
  $('fFilter').onclick = e => { const b = e.target.closest('[data-flt]'); if (b) { flt = b.dataset.flt; renderForms(); } };
  $('fq').oninput = () => renderForms();
  $('formList').onclick = async e => {
    const tpl = e.target.closest('[data-tpl]');
    if (tpl) return createForm(tpl.dataset.tpl);
    const dup = e.target.closest('[data-dup]');
    if (dup) {
      closeMenus();
      return withBusy(dup, async () => {
        const { data: f, error } = await sb.from('forms').select('*').eq('id', dup.dataset.dup).single();
        if (error) return toast(errText(error), 'bad');
        createForm(null, { title: (f.title || 'Без названия') + ' (копия)', description: f.description, questions: f.questions, settings: f.settings });
      });
    }
    const del = e.target.closest('[data-del]');
    if (del) {
      closeMenus();
      const f = S.forms.find(x => x.id === del.dataset.del);
      const ok = await dialog({ title: 'Удалить форму?', text: `«${f.title || 'Без названия'}» удалится вместе с ответами (${nf(f.response_count)}) без возможности вернуть.`, ok: 'Удалить', danger: true });
      if (ok) await withBusy(del, () => deleteForm(f.id));
    }
  };
  const removeFiles = async formId => {
    const { data } = await sb.storage.from('uploads').list(formId, { limit: 1000 });
    for (const dir of data || []) {
      const { data: files } = await sb.storage.from('uploads').list(`${formId}/${dir.name}`, { limit: 100 });
      const paths = (files || []).map(x => `${formId}/${dir.name}/${x.name}`);
      if (paths.length) await sb.storage.from('uploads').remove(paths);
    }
  };
  const deleteForm = async id => {
    const pending = pendingForms.get(id);
    if (pending) await pending;
    const running = savingForms.get(id);
    if (running) await running;
    if (!S.forms.some(x => x.id === id)) return;
    clearTimeout(saveTimers.get(id));
    saveTimers.delete(id);
    dirtyForms.delete(id);
    const hasFiles = (S.forms.find(x => x.id === id)?.questions || S.form?.questions || []).some(q => q.type === 'file');
    if (hasFiles) await removeFiles(id).catch(() => {});
    const prev = S.forms, o = org();
    S.forms = S.forms.filter(x => x.id !== id);
    if (o) o.forms = Math.max(0, o.forms - 1);
    if (S.form?.id === id) { S.form = null; }
    toast('Форма удалена.');
    if (location.hash.startsWith('#/form/')) go('#/'); else show();
    const { error } = await sb.from('forms').delete().eq('id', id);
    if (error) {
      S.forms = prev; if (o) o.forms++;
      toast(errText(error), 'bad');
      show();
    }
  };
  C.deleteForm = deleteForm;
  C.removeFiles = removeFiles;

  let channel = null, channelFor = null;
  const subscribe = id => {
    if (channelFor === id) return;
    if (channel) sb.removeChannel(channel);
    channel = null; channelFor = id;
    if (!id) return;
    channel = sb.channel('responses-' + id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'responses', filter: `form_id=eq.${id}` }, p => {
        if (S.form?.id !== id || !p.new) return;
        results.onInsert(p.new);
      })
      .subscribe();
  };

  const loadForm = async id => {
    if (S.form?.id === id) return true;
    const cached = S.forms.find(f => f.id === id);
    if (cached) {
      S.form = cached;
      S.responses = null;
      setSaveState('');
      return true;
    }
    const { data, error } = await sb.from('forms').select('*').eq('id', id).maybeSingle();
    if (error || !data) { toast('Форма не нашлась или к ней нет доступа.', 'bad'); go('#/'); return false; }
    if (data.org_id !== S.org && S.orgs.some(o => o.id === data.org_id)) { S.org = data.org_id; store.set('org', S.org); renderSwitcher(); void loadForms(); }
    S.form = data; S.responses = null; setSaveState('');
    return true;
  };
  const syncTitleSize = () => {
    const titleField = $('fTitle');
    const measure = syncTitleSize.measure || (syncTitleSize.measure = document.body.appendChild(Object.assign(document.createElement('span'), { className: 'f-title-measure' })));
    measure.textContent = titleField.value || titleField.placeholder || '';
    titleField.style.width = Math.ceil(measure.getBoundingClientRect().width + 4) + 'px';
    titleField.style.height = 'auto';
    titleField.style.height = titleField.scrollHeight + 'px';
  };
  const syncDescSize = () => {
    const field = $('fDescription');
    if (!field || !field.offsetParent) return;
    field.style.height = 'auto';
    field.style.height = field.scrollHeight + 'px';
  };
  document.fonts?.ready.then(() => { if (S.form) { syncTitleSize(); syncDescSize(); } });
  addEventListener('resize', () => { if (route === 'form') { syncTitleSize(); syncDescSize(); } }, { passive: true });
  const renderFormHead = () => {
    const f = S.form; if (!f) return;
    const st = statusOf(f);
    const titleField = $('fTitle');
    $('fContext').textContent = `${f.title || 'Без названия'} • ${org()?.name || 'Организация'}`;
    if (document.activeElement !== titleField) titleField.value = f.title || '';
    titleField.readOnly = !can('editor');
    const descriptionField = $('fDescription');
    if (descriptionField && document.activeElement !== descriptionField) descriptionField.value = f.description || '';
    if (descriptionField) descriptionField.readOnly = !can('editor');
    syncTitleSize();
    requestAnimationFrame(syncDescSize);
    const qn = f.questions.filter(q => q.type !== 'section').length;
    $('fSub').innerHTML = `<span class="st ${STATUS[st][1]}">${STATUS[st][0]}</span><span>${nf(qn)} ${plural(qn, 'вопрос', 'вопроса', 'вопросов')}</span>${f.settings?.quiz ? '<span class="tagx"><i class="bx bx-trophy"></i>Тест</span>' : ''}`;
    $('fOpen').href = formLink(f);
    $('fOpen').hidden = !f.slug;
    $('fPreview').href = new URL(ROOT + 'f/?id=' + encodeURIComponent(f.id) + '&preview=1', location.href).href;
    $('fPreview').hidden = !f.id;
    $('fCnt').textContent = f.response_count ? nf(f.response_count) : '';
    const sb2 = $('fStatus');
    sb2.hidden = !can('editor');
    const openNow = f.status === 'open';
    sb2.innerHTML = openNow ? '<i class="bx bx-lock-alt"></i><span>Закрыть приём</span>' : `<i class="bx bx-globe"></i><span>${f.status === 'draft' ? 'Опубликовать' : 'Открыть приём'}</span>`;
    sb2.className = 'btn' + (openNow ? '' : ' solid') + (sb2.dataset.busy === '1' ? ' loading' : '');
    document.title = `${f.title || 'Без названия'} · forms`;
  };
  C.setStatus = async status => {
    const f = S.form, b = $('fStatus');
    if (status === 'open' && !f.questions.some(q => q.type !== 'section')) return toast('Без вопросов публиковать нечего.', 'bad');
    if (status === 'open' && f.settings?.close_at && new Date(f.settings.close_at) <= new Date()) { delete f.settings.close_at; toast('Дата закрытия уже прошла, поэтому она сброшена.'); }
    f.status = status;
    renderFormHead();
    save(0);
    return withBusy(b, async () => {
      await flush();
      renderFormHead();
      if (tab === 'settings') share.renderSettings();
      if (status === 'open') toast('Форма открыта для ответов.');
    });
  };
  $('fTitle').addEventListener('input', e => {
    if (!S.form) return;
    if (/[\r\n]/.test(e.currentTarget.value)) e.currentTarget.value = e.currentTarget.value.replace(/[\r\n]+/g, ' ');
    syncTitleSize();
    S.form.title = e.currentTarget.value;
    $('fContext').textContent = `${S.form.title || 'Без названия'} • ${org()?.name || 'Организация'}`;
    document.title = `${S.form.title || 'Без названия'} · forms`;
    save();
  });
  $('fDescription').addEventListener('input', e => {
    if (!S.form) return;
    S.form.description = e.currentTarget.value;
    syncDescSize();
    save();
  });
  $('fTitle').addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    e.currentTarget.blur();
  });
  $('fStatus').onclick = () => C.setStatus(S.form.status === 'open' ? 'closed' : 'open');

  let tab = 'edit';
  $('fTabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b && S.form) go(`#/form/${S.form.id}/${b.dataset.t}`); };

  const ACCENTS = [
    ['mono', 'Обсидиан', ['#f2f4f7', '#13161b']],
    ['flame', 'Терракота', ['#f18a65', '#e56b45']],
    ['indigo', 'Ирис', ['#a6a9ff', '#675bd6']],
    ['blue', 'Фьорд', ['#8db1ff', '#4776d4']],
    ['violet', 'Вереск', ['#c1a9f2', '#9568d4']],
    ['teal', 'Бирюза', ['#80dcd1', '#168f86']],
    ['mint', 'Шалфей', ['#9bdcc2', '#3b9d7d']],
    ['cobalt', 'Лазурит', ['#a2bbff', '#4268c8']],
    ['amber', 'Охра', ['#f1d27b', '#c18a34']],
    ['rose', 'Шиповник', ['#f2adba', '#d64d70']]
  ];
  C.ACCENTS = ACCENTS;
  const renderProfile = () => {
    const m = meta();
    paintMe($('pfAva'));
    $('pfRm').hidden = !myAvatar();
    if (!$('pfName').matches(':focus')) $('pfName').value = m.cq_name || '';
    $('pfName').placeholder = idName() || 'Как вас называть';
    syncSaveProfile();
    $('pfMail').textContent = user.email || 'Не указана';
    $('pfShown').textContent = myName();
    const th = root.dataset.theme, mode = UI.themeMode(), acc = root.dataset.accent || 'mono';
    const ts = $('themeSeg'), as = $('accentSeg');
    if (!ts.querySelector('[data-theme-set]')) ts.innerHTML = [['dark', 'Тёмная', 'bx-moon'], ['light', 'Светлая', 'bx-sun'], ['system', 'Системная', 'bx-desktop']].map(([k, l, ic]) =>
      `<button type="button" class="tp" data-theme-set="${k}" aria-pressed="false"><span class="tp-icon"><i class="bx ${ic}"></i></span><span class="tp-l">${l}</span><i class="bx bx-check tp-check"></i></button>`).join('');
    if (!as.querySelector('[data-accent-set]')) as.innerHTML = ACCENTS.map(([k, l]) => `<button type="button" data-accent-set="${k}" aria-pressed="false"><i></i>${l}</button>`).join('');
    ts.querySelectorAll('[data-theme-set]').forEach(b => { const on = String(b.dataset.themeSet === mode); if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on); });
    as.querySelectorAll('[data-accent-set]').forEach(b => {
      const c = ACCENTS.find(x => x[0] === b.dataset.accentSet)[2];
      b.querySelector('i').style.setProperty('--c', c[th === 'dark' ? 0 : 1]);
      const on = String(b.dataset.accentSet === acc); if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
    });
    if (cfg.SUPPORT_EMAIL) { $('supRow').hidden = false; $('supMail').textContent = cfg.SUPPORT_EMAIL; $('supMail').href = 'mailto:' + cfg.SUPPORT_EMAIL; }
  };
  $('themeSeg').onclick = e => { const b = e.target.closest('[data-theme-set]'); if (b) UI.setTheme(b.dataset.themeSet); };
  $('accentSeg').onclick = e => {
    const b = e.target.closest('[data-accent-set]'); if (!b) return;
    root.dataset.accent = b.dataset.accentSet; store.set('accent', b.dataset.accentSet);
    document.dispatchEvent(new Event('themechange'));
    renderProfile();
  };
  document.addEventListener('themechange', () => { if (route === 'profile') renderProfile(); if (route === 'form' && tab === 'answers') results.render(); if (route === 'form' && tab === 'settings') share.renderSettings(); });
  const saveMeta = async data => {
    const { data: res, error } = await sb.auth.updateUser({ data });
    if (error) throw error;
    user = res.user; paintHeader();
  };
  const AV_MAX = 2 * 1024 * 1024, AV_DIM = 1024;
  const AV_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
  const AV_FILES = Object.values(AV_TYPES).map(e => `avatar.${e}`);
  const loadImg = file => new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('decode')); };
    img.src = url;
  });
  const encode = (cv, type) => new Promise(res => cv.toBlob(b => res(b), type, .9));
  const toAvatar = async file => {
    const img = await loadImg(file);
    const w = img.naturalWidth, h = img.naturalHeight;
    if (AV_TYPES[file.type] && file.size <= AV_MAX && Math.max(w, h) <= AV_DIM) return { blob: file, type: file.type };
    const k = Math.min(1, AV_DIM / Math.max(w, h)), cv = document.createElement('canvas');
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    let type = AV_TYPES[file.type] ? file.type : 'image/png';
    let blob = await encode(cv, type);
    if (!blob || blob.size > AV_MAX) { type = 'image/webp'; blob = await encode(cv, type); }
    if (!blob || blob.size > AV_MAX) throw new Error('too big');
    return { blob, type };
  };
  $('pfFile').onchange = async () => {
    const f = $('pfFile').files[0]; $('pfFile').value = '';
    if (!f) return;
    const lbl = $('pfAvaBtn'); lbl.classList.add('busy');
    try {
      const { blob, type } = await toAvatar(f);
      const name = `avatar.${AV_TYPES[type]}`, path = `${user.id}/${name}`;
      const { error } = await sb.storage.from('avatars').upload(path, blob, { upsert: true, contentType: type, cacheControl: '3600' });
      if (error) throw error;
      await sb.storage.from('avatars').remove(AV_FILES.filter(n => n !== name).map(n => `${user.id}/${n}`)).catch(() => {});
      const { data } = sb.storage.from('avatars').getPublicUrl(path);
      await saveMeta({ cq_avatar: `${data.publicUrl}?v=${Date.now()}` });
      avaShut($('pfActs'));
      renderProfile(); toast('Сохранено.');
    } catch (e) { toast('Фото не загрузилось: нужен PNG, JPG, WebP, GIF или AVIF до 2 МБ.', 'bad'); }
    lbl.classList.remove('busy');
  };
  $('pfRm').onclick = e => withBusy(e.currentTarget, async () => {
    try {
      await sb.storage.from('avatars').remove(AV_FILES.map(n => `${user.id}/${n}`));
      await saveMeta({ cq_avatar: 'none' });
      avaShut($('pfActs'));
      renderProfile();
    } catch (e) { toast('Фото не удалилось.', 'bad'); }
  });
  const avaShut = acts => { acts.classList.remove('open'); acts.inert = true; };
  const avaToggle = (acts, has, file) => { if (!has) return file.click(); acts.inert = !acts.classList.toggle('open'); };
  $('pfAvaBtn').onclick = () => avaToggle($('pfActs'), !!myAvatar(), $('pfFile'));
  function syncSaveProfile() { $('pfSave').disabled = ($('pfName').value.trim().slice(0, 50) || '') === (meta().cq_name || ''); }
  $('pfName').addEventListener('input', syncSaveProfile);
  $('pfSave').onclick = async () => {
    if ($('pfSave').disabled) return;
    const msg = $('pfMsg'); msg.textContent = '';
    const b = $('pfSave'); b.disabled = true; b.classList.add('loading');
    try { await saveMeta({ cq_name: $('pfName').value.trim().slice(0, 50) || null }); toast('Сохранили.'); }
    catch (e) { msg.dataset.state = 'bad'; msg.textContent = 'Имя не сохранилось.'; }
    b.classList.remove('loading'); syncSaveProfile();
  };
  $('pfName').addEventListener('keydown', e => { if (e.key === 'Enter') $('pfSave').click(); });

  const loadPeople = async () => {
    const want = S.org;
    const { data, error } = await sb.rpc('org_people', { p_org: want });
    if (want !== S.org) return;
    if (error) { S.people = []; return; }
    S.people = data || [];
  };
  const roleSelect = (m, mine) => {
    const opts = ['viewer', 'editor', 'admin', ...(mine === 'owner' ? ['owner'] : [])];
    return `<select class="sel sm" data-role="${m.id}">${opts.map(r => `<option value="${r}"${r === m.role ? ' selected' : ''}>${ROLE_NAME[r]}</option>`).join('')}</select>`;
  };
  const renderTeam = () => {
    const o = org(); if (!o) return;
    const mine = o.role, admin = can('admin');
    const people = S.people;
    const owners = (people || []).filter(p => p.role === 'owner' && p.status === 'active').length;
    const me = (people || []).find(p => p.me);
    const roles = ['viewer', 'editor', 'admin', ...(mine === 'owner' ? ['owner'] : [])];
    const waiting = (people || []).filter(p => p.status === 'invited').length;
    const rows = people === null ? '<div class="empty"><span class="spin"></span></div>' : people.map(p => {
      const manage = admin && !p.me && (p.role !== 'owner' || mine === 'owner');
      const who = p.status === 'invited' ? `<span class="person"><span class="me-dot ghost"><i class="bx bx-envelope"></i></span><span class="person-t"><b>${esc(p.email)}</b><small>Ждёт ответа</small></span></span>` : personHtml({ name: p.name, email: p.email, avatar: p.avatar });
      return `<div class="mrow">${who}<div class="mrow-r">${manage ? roleSelect(p, mine) : `<span class="role-tag">${ROLE_NAME[p.role]}</span>`}${manage ? `<button class="btn sm ghost" type="button" data-rm="${p.id}">${p.status === 'invited' ? 'Отменить' : 'Убрать'}</button>` : p.me ? '<span class="me-tag">вы</span>' : ''}</div></div>`;
    }).join('');
    const strip = S.orgs.map(x => `<button type="button" class="org-tab${x.id === S.org ? ' on' : ''}" data-org="${x.id}"><span class="org-ava" data-oava="${x.id}"></span><span class="org-tab-t"><b>${esc(x.name)}</b></span></button>`).join('');
    const photo = admin
      ? `<button type="button" class="ava-btn" id="orgAvaBtn"><span class="org-ava hero" id="orgAvaBig"></span><span class="ava-pen"><i class="bx bx-pencil"></i></span></button><input type="file" id="orgFile" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden>`
      : '<span class="org-ava hero" id="orgAvaBig"></span>';
    const acts = admin ? `<div class="ava-acts" id="orgActs" inert><div><span class="row-btns"><label class="btn sm" for="orgFile"><i class="bx bx-image-add"></i><span>Заменить</span></label><button class="btn sm ghost bad" id="orgRm" type="button"><i class="bx bx-trash"></i><span>Удалить</span></button></span><span class="hint">PNG, JPG или WebP до 2 МБ</span></div></div>` : '';
    $('teamBody').innerHTML = `
      ${S.orgs.length > 1 ? `<nav class="org-strip">${strip}</nav>` : ''}
      <section class="org-hero">
        ${photo}
        <div class="org-hero-t">
          <h2>${esc(o.name)}</h2>
          ${o.description ? `<p>${esc(o.description)}</p>` : ''}
          <div class="org-facts"><span class="role-tag">${ROLE_NAME[mine]}</span><span>${nf(o.forms)} ${plural(o.forms, 'форма', 'формы', 'форм')}</span><span>${nf(o.members)} ${plural(o.members, 'участник', 'участника', 'участников')}</span>${waiting ? `<span>${nf(waiting)} ${plural(waiting, 'приглашение ждёт', 'приглашения ждут', 'приглашений ждут')} ответа</span>` : ''}</div>
          ${acts}
        </div>
      </section>
      <section class="t-sec">
        <div class="t-head"><h2>Участники</h2><p>${admin ? 'Приглашение появится у человека после входа с этой почтой.' : 'Люди, у которых есть доступ к формам организации.'}</p></div>
        <div class="t-body">
          ${admin ? `<div class="inv-form"><input id="invMail" type="email" placeholder="name@example.com" autocomplete="off" spellcheck="false"><div class="seg role-seg" id="invRole">${roles.map(r => `<button type="button" data-v="${r}" aria-pressed="${r === 'editor'}">${ROLE_NAME[r]}</button>`).join('')}</div><button class="btn solid" id="invGo" type="button">Пригласить</button></div>` : ''}
          <div class="mlist">${rows}</div>
        </div>
      </section>
      <section class="t-sec">
        <div class="t-head"><h2>Роли</h2><p>Что может каждый участник организации.</p></div>
        <div class="t-body"><ul class="role-list">${['viewer', 'editor', 'admin', 'owner'].map(r => `<li${r === mine ? ' class="on"' : ''}><div class="role-list-head"><b>${ROLE_NAME[r]}</b>${r === mine ? '<em>Ваша роль</em>' : ''}</div><span>${ROLE_DESC[r]}</span></li>`).join('')}</ul></div>
      </section>
      ${admin ? `<section class="t-sec">
        <div class="t-head"><h2>Организация</h2><p>${S.hasDesc === false ? 'Название' : 'Название и описание'} видят все участники.</p></div>
        <div class="t-body">
          <div class="fld"><span>Название</span><div class="row-in"><input id="orgName" maxlength="60" value="${esc(o.name)}"><button class="btn" id="orgSave" type="button" disabled>Сохранить</button></div></div>
          ${S.hasDesc === false ? '' : `<div class="fld"><span>Описание (необязательно)</span><textarea id="orgDesc" class="in" rows="3" maxlength="280" placeholder="Чем занимается команда">${esc(o.description || '')}</textarea><div class="fld-act"><button class="btn" id="orgDescSave" type="button" disabled>Сохранить описание</button></div></div>`}
        </div>
      </section>` : ''}
      <section class="t-sec">
        <div class="t-head"><h2>Дополнительные настройки</h2></div>
        <div class="t-body"><div class="dz-list">
          <div class="dz-row"><div class="dz-txt"><h3>Выйти из организации</h3><p>${mine === 'owner' && owners <= 1 ? 'Других владельцев нет. Сначала нужен ещё один владелец, либо организацию можно удалить целиком.' : 'Формы организации пропадут из списка. Вернуться получится только по новому приглашению.'}</p></div><button class="btn danger" type="button" id="orgLeave"${mine === 'owner' && owners <= 1 ? ' disabled' : ''}${me ? ` data-me="${me.id}"` : ''}>Выйти</button></div>
          ${mine === 'owner' ? `<div class="dz-row"><div class="dz-txt"><h3>Удалить организацию</h3><p>Вместе с ней удалятся формы (${nf(o.forms)}) и все ответы, без возможности вернуть.</p></div><button class="btn danger" type="button" id="orgDel">Удалить</button></div>` : ''}
        </div></div>
      </section>`;
    paintPeople($('teamBody'));
    $('teamBody').querySelectorAll('[data-oava]').forEach(el => orgAva(el, S.orgs.find(x => x.id === el.dataset.oava)));
    orgAva($('orgAvaBig'), o);
    if ($('orgAvaBtn')) $('orgAvaBtn').onclick = () => avaToggle($('orgActs'), !!o.avatar, $('orgFile'));
    if ($('invRole')) {
      $('invRole').onclick = e => {
        const b = e.target.closest('[data-v]'); if (!b) return;
        $('invRole').querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      };
      requestAnimationFrame(() => syncGlide($('invRole'), true));
    }
    if ($('orgFile')) $('orgFile').onchange = async () => {
      const f = $('orgFile').files[0]; $('orgFile').value = '';
      if (!f) return;
      const lbl = $('orgAvaBtn'); lbl.classList.add('busy');
      try {
        const { blob, type } = await toAvatar(f);
        const name = `avatar.${AV_TYPES[type]}`, path = `org/${o.id}/${name}`;
        const { error } = await sb.storage.from('avatars').upload(path, blob, { upsert: true, contentType: type, cacheControl: '3600' });
        if (error) throw error;
        await sb.storage.from('avatars').remove(AV_FILES.filter(n => n !== name).map(n => `org/${o.id}/${n}`)).catch(() => {});
        const url = `${sb.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
        const { error: e2 } = await sb.from('orgs').update({ avatar: url }).eq('id', o.id);
        if (e2) throw e2;
        o.avatar = url; renderSwitcher(); renderTeam();
      } catch (e) { toast('Фото не загрузилось: нужен PNG, JPG, WebP, GIF или AVIF до 2 МБ.', 'bad'); lbl.classList.remove('busy'); }
    };
    if ($('orgRm')) $('orgRm').onclick = e => withBusy(e.currentTarget, async () => {
      await sb.storage.from('avatars').remove(AV_FILES.map(n => `org/${o.id}/${n}`)).catch(() => {});
      const { error } = await sb.from('orgs').update({ avatar: null }).eq('id', o.id);
      if (error) return toast(errText(error), 'bad');
      o.avatar = null; renderSwitcher(); renderTeam();
    });
    const nameIn = $('orgName');
    if (nameIn) {
      nameIn.oninput = () => { $('orgSave').disabled = !nameIn.value.trim() || nameIn.value.trim() === o.name; };
      nameIn.onkeydown = e => { if (e.key === 'Enter') $('orgSave').click(); };
      $('orgSave').onclick = e => withBusy(e.currentTarget, async () => {
        const v = nameIn.value.trim(); if (!v) return;
        const { error } = await sb.from('orgs').update({ name: v }).eq('id', o.id);
        if (error) return toast(errText(error), 'bad');
        o.name = v; renderSwitcher(); renderTeam(); toast('Название сохранено.');
      });
    }
    const descIn = $('orgDesc');
    if (descIn) {
      const syncDescSave = () => {
        descIn.classList.remove('is-invalid');
        descIn.removeAttribute('aria-invalid');
        const value = descIn.value.trim();
        $('orgDescSave').disabled = !!value && value === (o.description || '');
      };
      syncDescSave();
      descIn.oninput = syncDescSave;
      $('orgDescSave').onclick = e => withBusy(e.currentTarget, async () => {
        const v = descIn.value.trim();
        if (!v) {
          descIn.classList.add('is-invalid');
          descIn.setAttribute('aria-invalid', 'true');
          descIn.focus();
          return;
        }
        descIn.classList.remove('is-invalid');
        descIn.removeAttribute('aria-invalid');
        const { error } = await sb.from('orgs').update({ description: v }).eq('id', o.id);
        if (error) return toast(errText(error), 'bad');
        o.description = v; renderTeam(); toast('Описание сохранено.');
      });
    }
    if ($('invGo')) {
      const go2 = async () => {
        const mail = $('invMail').value.trim();
        if (!mail) return $('invMail').focus();
        const b = $('invGo'); b.disabled = true; b.classList.add('loading');
        const role = $('invRole').querySelector('[aria-pressed="true"]')?.dataset.v || 'editor';
        const { error } = await sb.rpc('invite_member', { p_org: o.id, p_email: mail, p_role: role });
        b.disabled = false; b.classList.remove('loading');
        if (error) return toast(errText(error), 'bad');
        $('invMail').value = '';
        toast('Приглашение отправлено.');
        await loadPeople(); renderTeam();
      };
      $('invGo').onclick = go2;
      $('invMail').onkeydown = e => { if (e.key === 'Enter') go2(); };
    }
    $('orgLeave').onclick = async e => {
      const button = e.currentTarget;
      const id = button.dataset.me; if (!id) return;
      const ok = await dialog({ title: 'Выйти из организации?', text: `Формы «${o.name}» пропадут из списка.`, ok: 'Выйти', danger: true });
      if (!ok) return;
      return withBusy(button, async () => {
        const { error } = await sb.rpc('remove_member', { p_member: id });
        if (error) return toast(errText(error), 'bad');
        await afterOrgGone();
      });
    };
    if ($('orgDel')) $('orgDel').onclick = async e => {
      const button = e.currentTarget;
      const ok = await dialog({ title: 'Удалить организацию?', text: 'Формы, ответы и файлы удалятся насовсем.', confirm: o.name, ok: 'Удалить навсегда', danger: true });
      if (!ok) return;
      return withBusy(button, async () => {
        for (const f of S.forms) if ((f.questions || []).some(q => q.type === 'file')) await removeFiles(f.id).catch(() => {});
        await sb.storage.from('avatars').remove(AV_FILES.map(n => `org/${o.id}/${n}`)).catch(() => {});
        const { error } = await sb.from('orgs').delete().eq('id', o.id);
        if (error) return toast(errText(error), 'bad');
        toast('Организация удалена.');
        await afterOrgGone();
      });
    };
  };

  const ns = { photo: null, url: '', invites: [] };
  const nsPaint = () => {
    const a = $('nsAva');
    if (ns.url) a.replaceChildren(Object.assign(new Image(), { src: ns.url, alt: '' }));
    else a.innerHTML = '<i class="bx bx-image-add"></i>';
    $('nsList').innerHTML = ns.invites.map((v, i) => `<li class="mrow"><span class="person"><span class="me-dot ghost"><i class="bx bx-envelope"></i></span><span class="person-t"><b>${esc(v.email)}</b><small>${ROLE_NAME[v.role]}</small></span></span><button class="icon-sm" type="button" data-nsrm="${i}"><i class="bx bx-x"></i></button></li>`).join('');
    $('nsDescBox').hidden = S.hasDesc === false;
  };
  const openSheet = () => {
    if (ns.url) URL.revokeObjectURL(ns.url);
    Object.assign(ns, { photo: null, url: '', invites: [] });
    $('nsName').value = ''; $('nsDesc').value = ''; $('nsMail').value = '';
    $('nsRole').querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === 'editor')));
    avaShut($('nsActs'));
    nsPaint();
    const sheet = $('orgSheet');
    sheet.inert = false;
    sheet.querySelector('.sheet-scroll').scrollTop = 0;
    sheet.classList.add('open');
    root.classList.add('sheet-on');
    requestAnimationFrame(() => syncGlide($('nsRole'), true));
    setTimeout(() => $('nsName').focus({ preventScroll: true }), 340);
  };
  const closeSheet = () => {
    const sheet = $('orgSheet');
    sheet.classList.remove('open');
    sheet.inert = true;
    root.classList.remove('sheet-on');
  };
  $('orgNewBtn').onclick = openSheet;
  $('nsClose').onclick = closeSheet;
  $('orgSheet').addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  $('nsAvaBtn').onclick = () => avaToggle($('nsActs'), !!ns.photo, $('nsFile'));
  $('nsFile').onchange = async () => {
    const f = $('nsFile').files[0]; $('nsFile').value = '';
    if (!f) return;
    try {
      ns.photo = await toAvatar(f);
      if (ns.url) URL.revokeObjectURL(ns.url);
      ns.url = URL.createObjectURL(ns.photo.blob);
      avaShut($('nsActs'));
      nsPaint();
    } catch (e) { toast('Фото не загрузилось: нужен PNG, JPG, WebP, GIF или AVIF до 2 МБ.', 'bad'); }
  };
  $('nsRm').onclick = () => {
    if (ns.url) URL.revokeObjectURL(ns.url);
    ns.photo = null; ns.url = '';
    avaShut($('nsActs'));
    nsPaint();
  };
  $('nsRole').onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    $('nsRole').querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  };
  const nsAdd = () => {
    const email = $('nsMail').value.trim().toLowerCase();
    if (!email) return $('nsMail').focus();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { $('nsMail').focus(); return toast('В адресе почты ошибка.', 'bad'); }
    if (ns.invites.some(v => v.email === email) || email === (user.email || '').toLowerCase()) return toast('Этот человек уже в списке.', 'bad');
    ns.invites.push({ email, role: $('nsRole').querySelector('[aria-pressed="true"]')?.dataset.v || 'editor' });
    $('nsMail').value = '';
    nsPaint();
    $('nsMail').focus();
  };
  $('nsAdd').onclick = nsAdd;
  $('nsMail').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); nsAdd(); } };
  $('nsList').onclick = e => { const b = e.target.closest('[data-nsrm]'); if (!b) return; ns.invites.splice(+b.dataset.nsrm, 1); nsPaint(); };
  $('nsName').onkeydown = e => { if (e.key === 'Enter') $('nsGo').click(); };
  $('nsGo').onclick = e => withBusy(e.currentTarget, async () => {
    const name = $('nsName').value.trim();
    if (!name) { $('nsName').focus(); return toast('Необходимо указать название организации.', 'bad'); }
    if ($('nsMail').value.trim()) nsAdd();
    const { data: id, error } = await sb.rpc('create_org', { p_name: name });
    if (error || !id) return toast(errText(error), 'bad');
    const fails = [];
    const desc = $('nsDesc').value.trim();
    if (desc && S.hasDesc !== false) {
      const { error: e1 } = await sb.from('orgs').update({ description: desc }).eq('id', id);
      if (e1) fails.push('описание');
    }
    if (ns.photo) {
      try {
        const file = `avatar.${AV_TYPES[ns.photo.type]}`, path = `org/${id}/${file}`;
        const { error: e2 } = await sb.storage.from('avatars').upload(path, ns.photo.blob, { upsert: true, contentType: ns.photo.type, cacheControl: '3600' });
        if (e2) throw e2;
        const url = `${sb.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
        const { error: e3 } = await sb.from('orgs').update({ avatar: url }).eq('id', id);
        if (e3) throw e3;
      } catch (err) { fails.push('фото'); }
    }
    for (const v of ns.invites) {
      const { error: e4 } = await sb.rpc('invite_member', { p_org: id, p_email: v.email, p_role: v.role });
      if (e4) fails.push(v.email);
    }
    closeSheet();
    await loadOrgs();
    await switchOrg(id);
    go('#/team');
    toast(fails.length ? `Организация создана, но не сохранилось: ${fails.join(', ')}.` : 'Организация создана.', fails.length ? 'bad' : 'ok');
  });

  const afterOrgGone = async () => {
    S.org = null; S.forms = []; S.people = null; S.form = null;
    await sb.rpc('ensure_org');
    await loadOrgs();
    await loadForms();
    renderSwitcher();
    go('#/');
  };
  $('teamBody').addEventListener('change', async e => {
    const s = e.target.closest('[data-role]'); if (!s) return;
    const wrap = s.closest('.cs');
    const control = wrap?.querySelector('.cs-btn');
    if (control) control.disabled = true; else s.disabled = true;
    if (wrap) wrap.classList.add('busy');
    const { error } = await sb.rpc('set_member_role', { p_member: s.dataset.role, p_role: s.value });
    if (error) toast(errText(error), 'bad'); else toast('Роль изменена.');
    await loadPeople(); renderTeam();
  });
  $('teamBody').addEventListener('click', async e => {
    const oc = e.target.closest('[data-org]');
    if (oc) { if (oc.dataset.org !== S.org) return withBusy(oc, () => switchOrg(oc.dataset.org)); return; }
    const b = e.target.closest('[data-rm]'); if (!b) return;
    const p = S.people.find(x => x.id === b.dataset.rm);
    const ok = await dialog({ title: p.status === 'invited' ? 'Отменить приглашение?' : 'Убрать из организации?', text: p.status === 'invited' ? p.email : `${p.name || p.email} больше не увидит формы этой организации.`, ok: p.status === 'invited' ? 'Отменить приглашение' : 'Убрать', danger: true });
    if (!ok) return;
    await withBusy(b, async () => {
      const { error } = await sb.rpc('remove_member', { p_member: p.id });
      if (error) return toast(errText(error), 'bad');
      await loadPeople(); await loadOrgs(); renderSwitcher(); renderTeam();
    });
  });

  let route = 'forms';
  let skipNextHashChange = null;
  const go = h => {
    if (location.hash !== h) {
      location.hash = h;
      skipNextHashChange = h;
      show();
    } else show();
  };
  const parse = () => {
    const p = location.hash.replace(/^#\/?/, '').split('/');
    if (p[0] === 'form' && p[1]) return { r: 'form', id: p[1], t: ['edit', 'answers', 'settings', 'share'].includes(p[2]) ? p[2] : 'edit' };
    if (p[0] === 'team' || p[0] === 'profile') return { r: p[0] };
    return { r: 'forms' };
  };
  let entered = false;
  const reveal = el => {
    if (!el || !el.hidden) return;
    el.hidden = false;
    if (entered) return;
    entered = true;
    el.classList.add('enter');
    el.addEventListener('animationend', function done(event) {
      if (event.target !== el) return;
      el.classList.remove('enter');
      el.removeEventListener('animationend', done);
    });
  };
  const swap = (moving, update) => {
    const still = !entered || !moving || document.hidden || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) return update();
    document.startViewTransition(update);
  };
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || route !== 'forms' || $('fTool').hidden) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    $('fq').focus();
  });
  async function show(top) {
    const p = parse();
    closeMenus();
    if (p.r !== 'form' || S.form?.id !== p.id) void flush();
    if (p.r !== 'form') subscribe(null);
    route = p.r;
    document.querySelectorAll('#tabs a').forEach(a => a.setAttribute('aria-current', a.dataset.r === (route === 'form' ? 'forms' : route) ? 'page' : 'false'));
    if (route === 'form') {
      if (S.form?.id !== p.id && !S.forms.some(f => f.id === p.id)) {
        if (!(await loadForm(p.id))) return;
      } else if (S.form?.id !== p.id) {
        S.form = S.forms.find(f => f.id === p.id);
        S.responses = null;
        setSaveState('');
      }
      if (parse().id !== p.id) return;
      tab = p.t;
      if (!can('editor') && (tab === 'edit' || tab === 'settings')) tab = 'answers';
      subscribe(p.id);
    }
    const viewEl = document.querySelector(`[data-view="${route}"]`);
    const paneEl = route === 'form' ? document.querySelector(`.fpane[data-pane="${tab}"]`) : null;
    const moving = !!viewEl?.hidden || !!paneEl?.hidden;
    swap(moving, () => {
      document.querySelectorAll('[data-view]').forEach(v => {
        if (v.dataset.view === route) reveal(v);
        else { v.hidden = true; v.classList.remove('enter'); }
      });
      renderSwitcher();
      finishBoot();
      if (route === 'forms') { document.title = 'Формы · forms'; renderForms(); }
      if (route === 'team') { document.title = 'Команда · forms'; renderTeam(); }
      if (route === 'profile') { document.title = 'Настройки · forms'; renderProfile(); }
      closeSheet();
      if (route === 'form') {
        document.querySelectorAll('#fTabs [data-t]').forEach(b => {
          b.setAttribute('aria-selected', b.dataset.t === tab);
          b.hidden = !can('editor') && (b.dataset.t === 'edit' || b.dataset.t === 'settings');
        });
        document.querySelectorAll('.fpane').forEach(x => { x.hidden = x.dataset.pane !== tab; });
        document.querySelector('[data-view=form]').dataset.tab = tab;
        renderFormHead();
        if (tab === 'edit') editor.render();
        if (tab === 'answers') results.render(true);
        if (tab === 'settings') share.renderSettings();
        if (tab === 'share') share.render();
        if (S.responses === null && tab !== 'answers') results.load();
      }
      if (top) scrollTo({ top: 0 });
      syncAllGlides();
      requestAnimationFrame(syncAllGlides);
    });
    if (route === 'team' && !S.people) { await loadPeople(); if (route === 'team') renderTeam(); }
  }
  addEventListener('hashchange', () => {
    if (skipNextHashChange === location.hash) { skipNextHashChange = null; return; }
    show(true);
  });

  try {
    await sb.rpc('ensure_org');
    await Promise.all([loadOrgs(), loadInvites()]);
    await loadForms();
  } catch (e) {
    toast('Данные не загрузились: сервер не ответил или схема базы не установлена.', 'bad');
  }
  show();
  addEventListener('focus', async () => {
    if (route !== 'forms') return;
    await Promise.all([loadInvites(), loadForms()]);
    if (route === 'forms') renderForms();
  });
})();
