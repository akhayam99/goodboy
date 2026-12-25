import { vi } from 'vitest';
import { TAP_MAX_MS } from '../features/voice/tapOrHoldOf';

type PassParams = {
  readonly ms: number;
};

type Waiting = {
  readonly run: () => void;
  readonly dueAt: number;
};

const clock = { ahead: 0 };

const waiting = new Map<unknown, Waiting>();

const realNow = performance.now.bind(performance);

const realSetTimeout = globalThis.setTimeout;

const realClearTimeout = globalThis.clearTimeout;

const startHoldClock = (): void => {
  clock.ahead = 0;
  waiting.clear();
  vi.spyOn(performance, 'now').mockImplementation(() => realNow() + clock.ahead);
  vi.spyOn(globalThis, 'setTimeout').mockImplementation((run, ms, ...rest) => {
    if (ms !== TAP_MAX_MS) {
      return realSetTimeout(run, ms, ...rest);
    }
    const handle = realSetTimeout(() => undefined, 0);
    waiting.set(handle, { run: () => run(...rest), dueAt: performance.now() + ms });
    return handle;
  });
  vi.spyOn(globalThis, 'clearTimeout').mockImplementation((handle) => {
    waiting.delete(handle);
    realClearTimeout(handle);
  });
};

const passHoldTime = ({ ms }: PassParams): void => {
  clock.ahead += ms;
  for (const [handle, { run, dueAt }] of [...waiting]) {
    if (dueAt <= performance.now()) {
      waiting.delete(handle);
      run();
    }
  }
};

export const holdClock = { start: startHoldClock, pass: passHoldTime };
