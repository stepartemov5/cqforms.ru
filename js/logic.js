window.FormLogic = (() => {
  const empty = v => v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length);
  const num = v => {
    const s = String(v ?? '').trim().replace(',', '.');
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  };
  const match = (op, val, ans) => {
    if (op === 'answered') return !empty(ans);
    if (op === 'empty') return empty(ans);
    if (empty(ans)) return false;
    if (Array.isArray(ans)) {
      if (op === 'eq') return ans.includes(val ?? '');
      if (op === 'neq') return !ans.includes(val ?? '');
      return false;
    }
    const s = String(ans).trim().toLowerCase(), v = String(val ?? '').trim().toLowerCase();
    if (op === 'gt' || op === 'lt') {
      const a = num(s), b = num(v);
      if (a !== null && b !== null) return op === 'gt' ? a > b : a < b;
      return op === 'gt' ? s > v : s < v;
    }
    if (op === 'eq') {
      const a = num(s), b = num(v);
      if (a !== null && b !== null) return a === b;
      return s === v;
    }
    if (op === 'neq') return !match('eq', val, ans);
    if (op === 'has') return s.includes(v);
    return false;
  };
  const visibility = (questions, answers) => {
    const vis = {};
    let sec = true;
    for (const q of questions) {
      let me = true;
      const l = q.logic;
      if (l && l.q) me = !!vis[l.q] && match(l.op, l.v, answers[l.q]);
      if (q.type === 'section') { sec = me; vis[q.id] = sec; continue; }
      vis[q.id] = me && sec;
    }
    return vis;
  };
  const CHOICE = ['single', 'multi', 'select'];
  const OPS = {
    choice: [['eq', 'выбран вариант'], ['neq', 'не выбран вариант'], ['answered', 'есть ответ'], ['empty', 'нет ответа']],
    numeric: [['eq', 'равно'], ['gt', 'больше'], ['lt', 'меньше'], ['answered', 'есть ответ'], ['empty', 'нет ответа']],
    text: [['eq', 'равно'], ['neq', 'не равно'], ['has', 'содержит'], ['answered', 'есть ответ'], ['empty', 'нет ответа']],
    other: [['answered', 'есть ответ'], ['empty', 'нет ответа']]
  };
  const opsFor = type => CHOICE.includes(type) ? OPS.choice : ['number', 'scale', 'range', 'date'].includes(type) ? OPS.numeric : ['text', 'long', 'email', 'phone'].includes(type) ? OPS.text : OPS.other;
  const TYPES = {
    text: ['Короткий ответ', 'bx-text'],
    long: ['Длинный ответ', 'bx-align-left'],
    single: ['Один из списка', 'bx-radio-circle-marked'],
    multi: ['Несколько из списка', 'bx-checkbox-checked'],
    select: ['Выпадающий список', 'bx-list-ul'],
    scale: ['Шкала', 'bx-slider-alt'],
    range: ['Ползунок', 'bx-slider'],
    toggle: ['Переключатель', 'bx-toggle-right'],
    number: ['Число', 'bx-hash'],
    date: ['Дата', 'bx-calendar'],
    email: ['Почта', 'bx-envelope'],
    phone: ['Телефон', 'bx-phone'],
    file: ['Файл', 'bx-paperclip'],
    section: ['Раздел', 'bx-bookmark']
  };
  const label = (q, v) => {
    if (v == null) return '';
    if (Array.isArray(v)) {
      if (q.type === 'file') return v.map(f => f.n || 'файл').join(', ');
      return v.map(x => typeof x === 'string' && x.startsWith('=') ? x.slice(1) : (q.options || []).find(o => o.id === x)?.label ?? x).join(', ');
    }
    if (q.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
      const [y, m, d] = v.split('-');
      return `${d}.${m}.${y}`;
    }
    return String(v);
  };
  return { empty, num, match, visibility, opsFor, TYPES, CHOICE, label };
})();
