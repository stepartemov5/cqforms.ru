export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathSlug = url.pathname.split('/').filter(Boolean).at(-1);
  const slug = String(context.params?.slug || pathSlug || '').trim();

  if (!slug || slug === 'f') {
    return new Response('Форма не найдена.', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }

  url.pathname = '/f/index.html';
  url.searchParams.set('id', slug);

  return context.next(new Request(url, context.request));
}
