const MEDIA_URLS = 'https://raw.githubusercontent.com/akhayam99/goodboy-media/*';

export const servePictures = async ({ cdp, cache, urlPattern = MEDIA_URLS }) => {
  const open = new Set();
  const answer = async ({ requestId, request }) => {
    const { status, type, body } = await cache.read({ url: request.url });
    await cdp.send('Fetch.fulfillRequest', {
      requestId,
      responseCode: status,
      responseHeaders: [
        { name: 'content-type', value: type },
        { name: 'access-control-allow-origin', value: '*' },
      ],
      body,
    });
  };
  cdp.on('Fetch.requestPaused', (params) => {
    const answering = answer(params).finally(() => open.delete(answering));
    open.add(answering);
  });
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern }] });
  const settled = async () => {
    while (open.size > 0) {
      await Promise.all([...open]);
    }
  };
  return { settled };
};
