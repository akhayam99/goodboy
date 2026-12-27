import { sleep } from '../sleep.mjs';

const WAITS_MS = [1000, 3000];
const READ_TIMEOUT_MS = 15000;
const MISSING = 404;

const readOnce = async ({ url, load }) => {
  try {
    const response = await load(url, { signal: AbortSignal.timeout(READ_TIMEOUT_MS) });
    if (!response.ok) {
      return { picture: null, reason: `HTTP ${response.status}` };
    }
    const body = Buffer.from(await response.arrayBuffer()).toString('base64');
    const type = response.headers.get('content-type') ?? 'application/octet-stream';
    return { picture: { status: response.status, type, body }, reason: null };
  } catch (error) {
    return { picture: null, reason: error.message };
  }
};

export const createPictureCache = ({ load = fetch, wait = sleep, warn = console.warn } = {}) => {
  const known = new Map();
  const readPatiently = async ({ url }) => {
    let last = await readOnce({ url, load });
    for (const ms of WAITS_MS) {
      if (last.picture !== null) {
        break;
      }
      await wait(ms);
      last = await readOnce({ url, load });
    }
    if (last.picture === null) {
      warn(`check-page: ${url} did not load in ${WAITS_MS.length + 1} tries (${last.reason})`);
      return { status: MISSING, type: 'text/plain', body: '' };
    }
    return last.picture;
  };
  const read = ({ url }) => {
    if (!known.has(url)) {
      known.set(url, readPatiently({ url }));
    }
    return known.get(url);
  };
  return { read };
};
