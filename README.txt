forms: как запустить

1. База (Supabase, проект tsnjgxgzytixebuxxbdz)
   SQL Editor → вставить весь supabase/schema.sql → Run.
   Файл можно запускать повторно: он ничего не ломает и не удаляет.
   Создаются таблицы, правила доступа, корзины avatars и uploads, Realtime для ответов.

2. Вход через Яндекс
   oauth.yandex.ru → приложение (можно то же, что у analytics):
     Redirect URI: https://tsnjgxgzytixebuxxbdz.supabase.co/auth/v1/callback
     Доступы: почта, имя и фамилия, аватар.
   Supabase → Authentication → Sign In / Providers → Custom provider:
     Provider Identifier: yandex
     Display Name: Яндекс
     Configuration Method: Manual configuration
     Authorization URL: https://oauth.yandex.ru/authorize
     Token URL: https://oauth.yandex.ru/token
     UserInfo URL: https://tsnjgxgzytixebuxxbdz.supabase.co/functions/v1/yandex-auth
     Issuer (если обязательно): https://oauth.yandex.ru
     JWKS: пусто
     Client ID / Client Secret: из приложения Яндекса
     Scopes: login:email, login:info, login:avatar
     Allow users without email: выключено
   Authentication → URL Configuration:
     Site URL: https://cqforms.pages.dev
     Redirect URLs: https://cqforms.pages.dev/**

3. Функции (обе без проверки JWT)
   supabase functions deploy yandex-auth --no-verify-jwt
   supabase functions deploy submit --no-verify-jwt
   yandex-auth: прокладка для UserInfo, секреты не нужны.
   submit: приём ответов со своих HTML-форм. Если сайт будет не на cqforms.pages.dev,
   добавьте секрет APP_URL=https://ваш-адрес (туда ведёт страница «Спасибо»).

4. Сайт (Cloudflare Pages)
   Залить папку целиком. _headers (политика безопасности) и _redirects (короткие ссылки /f/код) уже внутри.
   В _headers прописан адрес Supabase: если проект сменится, поменяйте его там и в js/config.js.
   js/config.js: впишите SUPPORT_EMAIL, он появится в профиле и в документах.

Шрифт Liter (Liter-Regular.woff2 и .ttf) лежит в папке fonts и подключается локально из css/forms.css: внешние сервисы шрифтов не нужны, _headers менять не требуется.
Сборка от 4 декабря 2026: ссылки на css и js содержат ?v=20261204-2, при следующем выпуске меняйте это число.

5. Проверка
   Войти → создаётся организация «Личное» → «Новая форма» → «Опубликовать» → открыть ссылку в другом браузере → ответить.
   Ответ появится во вкладке «Ответы» без перезагрузки. Если не появляется сам: Database → Publications →
   supabase_realtime → включить таблицу responses.
