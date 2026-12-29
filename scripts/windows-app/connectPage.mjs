import { waitFor } from './waitFor.mjs';

const CALL_TIMEOUT_MS = 30_000;

const targetAt = async ({ port }) => {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  return targets.find(({ type, url }) => type === 'page' && url.includes('tauri.localhost'));
};

export const connectPage = async ({ port, timeoutMs }) => {
  const target = await waitFor({
    step: 'reach the page of the app',
    find: () => targetAt({ port }),
    timeoutMs,
  });
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    socket.addEventListener('open', done, { once: true });
    socket.addEventListener('error', () => fail(new Error('the page refused the connection')), {
      once: true,
    });
  });
  const waiting = new Map();
  let lastId = 0;
  socket.addEventListener('message', ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    const call = waiting.get(id);
    if (call === undefined) {
      return;
    }
    waiting.delete(id);
    clearTimeout(call.timer);
    if (error !== undefined) {
      call.fail(new Error(error.message));
      return;
    }
    call.done(result);
  });
  const send = ({ method, params = {} }) =>
    new Promise((done, fail) => {
      lastId += 1;
      const id = lastId;
      const timer = setTimeout(() => {
        waiting.delete(id);
        fail(new Error(`${method}: no answer after ${CALL_TIMEOUT_MS} ms`));
      }, CALL_TIMEOUT_MS);
      waiting.set(id, { done, fail, timer });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const read = async ({ expression }) => {
    const { result, exceptionDetails } = await send({
      method: 'Runtime.evaluate',
      params: { expression, returnByValue: true, awaitPromise: true },
    });
    if (exceptionDetails !== undefined) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
    return result.value;
  };
  return { send, read, close: () => socket.close() };
};
