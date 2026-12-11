(() => {
  const root = document.documentElement;
  const header = document.querySelector('.landing-header');
  const syncHeader = () => header?.classList.toggle('scrolled', window.scrollY > 6);
  syncHeader();
  window.addEventListener('scroll', syncHeader, { passive: true });

  document.querySelectorAll('.qa .q').forEach(button => {
    button.addEventListener('click', () => {
      const item = button.closest('.qa');
      const open = !item.hasAttribute('data-open');
      document.querySelectorAll('.qa[data-open]').forEach(other => {
        if (other === item) return;
        other.removeAttribute('data-open');
        other.querySelector('.q')?.setAttribute('aria-expanded', 'false');
      });
      if (open) item.setAttribute('data-open', '');
      else item.removeAttribute('data-open');
      button.setAttribute('aria-expanded', String(open));
    });
  });

  const demo = document.getElementById('demo');
  const counts = [4, 7, 19, 46, 52];
  const avgFmt = new Intl.NumberFormat('ru', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const word = n => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? 'ответов' : k === 1 ? 'ответ' : k > 1 && k < 5 ? 'ответа' : 'ответов'; };
  let demoVote = null;
  try {
    const saved = localStorage.getItem('cqforms.landing.demoVote');
    if (saved !== null && /^[0-4]$/.test(saved)) demoVote = Number(saved);
  } catch {}
  if (demoVote !== null) counts[demoVote]++;
  demo?.querySelectorAll('.demo-scale button').forEach((x, i) => {
    x.setAttribute('aria-pressed', String(i === demoVote));
  });
  const paint = hot => {
    if (!demo) return;
    const total = counts.reduce((a, b) => a + b, 0), max = Math.max(...counts);
    const avg = counts.reduce((a, c, i) => a + c * (i + 1), 0) / total;
    demo.querySelector('[data-avg]').textContent = avgFmt.format(avg);
    demo.querySelector('[data-total]').textContent = `${new Intl.NumberFormat('ru').format(total)} ${word(total)}`;
    demo.querySelectorAll('.demo-bar').forEach((bar, i) => {
      bar.style.setProperty('--h', (counts[i] / max * 84).toFixed(2) + '%');
      bar.querySelector('em').textContent = counts[i];
      bar.classList.toggle('hot', i === hot);
    });
  };
  demo?.querySelector('.demo-scale').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    const i = +b.dataset.v - 1;
    if (demoVote === i) {
      counts[i]--;
      demoVote = null;
      try { localStorage.removeItem('cqforms.landing.demoVote'); } catch {}
    } else {
      if (demoVote !== null) counts[demoVote]--;
      counts[i]++;
      demoVote = i;
      try { localStorage.setItem('cqforms.landing.demoVote', String(i)); } catch {}
    }
    demo.querySelectorAll('.demo-scale button').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.v - 1 === demoVote)));
    paint(demoVote);
  });

  const items = [...document.querySelectorAll('[data-rise]')];
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    paint(-1);
    return;
  }
  root.classList.add('rise-on');
  const io = new IntersectionObserver(list => list.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('in');
    io.unobserve(entry.target);
    if (entry.target === demo) setTimeout(() => paint(demoVote ?? -1), 380);
  }), { rootMargin: '0px 0px -8% 0px', threshold: .12 });
  items.forEach(el => io.observe(el));
})();
