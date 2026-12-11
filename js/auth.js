(() => {
  const cfg = window.CQ_CONFIG;
  const root = document.documentElement;
  const message = document.getElementById('msg');
  const buttons = Array.from(document.querySelectorAll('#yandex,#topLogin,#ctaLogin'));
  const dashboardUrl = new URL('dashboard/', location.href).href;
  const back = location.href.split('#')[0].split('?')[0];
  const showBoot = () => {
    root.classList.add('booting');
    document.getElementById('landingBoot')?.setAttribute('aria-hidden', 'false');
  };
  const ready = () => {
    root.classList.remove('booting');
    document.getElementById('landingBoot')?.setAttribute('aria-hidden', 'true');
  };
  const say = value => {
    if (message) {
      message.textContent = value;
      message.dataset.state = value ? 'bad' : '';
    }
    if (value && typeof UI !== 'undefined' && typeof UI.toast === 'function') UI.toast(value, 'bad');
  };
  const setBusy = busy => buttons.forEach(button => {
    button.disabled = busy;
    button.classList.toggle('loading', busy);
  });

  if (!cfg?.SUPABASE_URL || !cfg?.SUPABASE_ANON_KEY || !window.supabase?.createClient) {
    ready();
    return;
  }

  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  let redirecting = false;
  const openDashboard = () => {
    if (redirecting) return;
    redirecting = true;
    showBoot();
    location.replace(dashboardUrl);
  };

  const beginLogin = async () => {
    if (buttons.some(button => button.disabled)) return;
    setBusy(true);
    say('');
    try {
      const { error } = await sb.auth.signInWithOAuth({
        provider: cfg.YANDEX_PROVIDER || 'custom:yandex',
        options: { redirectTo: back }
      });
      if (error) {
        setBusy(false);
        say('Не удалось открыть вход через Яндекс. Попробуйте ещё раз.');
        ready();
      }
    } catch (error) {
      setBusy(false);
      say('Не удалось открыть вход через Яндекс. Попробуйте ещё раз.');
      ready();
    }
  };
  const yandexButton = document.getElementById('yandex');
  if (yandexButton) {
    const clearPressed = () => yandexButton.classList.remove('pressed');
    yandexButton.addEventListener('pointerdown', () => yandexButton.classList.add('pressed'));
    document.addEventListener('pointerup', clearPressed, true);
    document.addEventListener('pointercancel', clearPressed, true);
    yandexButton.addEventListener('keydown', e => {
      if (e.key === ' ' || e.key === 'Enter') yandexButton.classList.add('pressed');
    });
    yandexButton.addEventListener('keyup', clearPressed);
    yandexButton.addEventListener('blur', clearPressed);
  }
  buttons.forEach(button => button.addEventListener('click', beginLogin));

  sb.auth.onAuthStateChange((event, session) => {
    if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) openDashboard();
  });

  const params = new URLSearchParams(`${location.search}&${location.hash.slice(1)}`);
  const hasAuthCallback = params.has('code') || params.has('access_token') || params.has('refresh_token');
  if (hasAuthCallback) showBoot();

  if (params.has('error') || params.has('error_description')) {
    say('Вход через Яндекс не завершился. Попробуйте ещё раз.');
    history.replaceState(null, '', back);
    ready();
    return;
  }

  sb.auth.getSession().then(({ data, error }) => {
    if (data?.session) {
      openDashboard();
      return;
    }
    if (hasAuthCallback) {
      setTimeout(() => {
        if (!redirecting) ready();
      }, 4000);
      return;
    }
    if (error) say('Не удалось проверить текущий сеанс.');
    ready();
  }).catch(() => {
    say('Не удалось проверить текущий сеанс.');
    ready();
  });
})();
