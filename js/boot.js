(() => {
  const root = document.documentElement;
  let theme = null;
  let accent = null;
  try {
    theme = localStorage.getItem('theme');
    accent = localStorage.getItem('accent');
  } catch (error) {}

  if (!theme) theme = root.dataset.sys ? 'system' : 'dark';
  const systemLight = window.matchMedia?.('(prefers-color-scheme: light)').matches;
  root.dataset.theme = theme === 'system' ? (systemLight ? 'light' : 'dark') : theme;
  root.dataset.accent = accent || 'mono';

  if (root.dataset.boot === 'auth') {
    let hasSessionHint = false;
    try {
      const projectRef = new URL(window.CQ_CONFIG?.SUPABASE_URL || '').hostname.split('.')[0];
      const params = new URLSearchParams(`${location.search}&${location.hash.slice(1)}`);
      hasSessionHint = !!localStorage.getItem(`sb-${projectRef}-auth-token`) || params.has('code') || params.has('access_token') || params.has('refresh_token');
    } catch (error) {}
    if (hasSessionHint) root.classList.add('booting');
  }
})();
