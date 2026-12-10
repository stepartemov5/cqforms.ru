export async function onRequest(context) {
  const url = new URL(context.request.url);
  url.pathname = '/f/index.html';
  url.searchParams.set('id', context.params.slug);
  return context.next(new Request(url, context.request));
}
