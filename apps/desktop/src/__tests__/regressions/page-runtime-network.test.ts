// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const RUNTIME_DIR = resolve(__dirname, '../../../src-tauri/src/browser/page_runtime');
const MODULES = ['prelude.js', 'console.js', 'errors.js', 'network.js'];
const SCRIPT = MODULES.map((name) => readFileSync(resolve(RUNTIME_DIR, name), 'utf8')).join('');

type Header = readonly [string, string];

type ResponseParams = {
  readonly headers: readonly Header[];
  readonly onClone: () => void;
};

type FetchFn = (input: unknown, init?: unknown) => unknown;

type GlobalWindow = {
  fetch: FetchFn;
  WebSocket: typeof FakeSocket;
  EventSource: typeof FakeSource;
  console: { log: (...args: unknown[]) => unknown };
  [key: string]: unknown;
};

type Probe = {
  readonly window: GlobalWindow;
  readonly networkCount: () => number;
};

const responseOf = ({ headers, onClone }: ResponseParams) => ({
  type: 'basic',
  status: 200,
  headers: new Map(headers),
  clone: () => {
    onClone();
    return { body: null };
  },
});

class FakeSocket {
  static readonly OPEN = 1;
  readonly listeners: string[] = [];
  addEventListener(name: string) {
    this.listeners.push(name);
  }
  send() {
    return undefined;
  }
}

class FakeSource {
  static readonly CLOSED = 2;
  addEventListener() {
    return undefined;
  }
  close() {
    return undefined;
  }
}

type WorldParams = {
  readonly fetch: (input: unknown, init?: unknown) => unknown;
  readonly isWorker?: boolean;
};

const worldOf = ({ fetch, isWorker = false }: WorldParams): Probe => {
  const window: GlobalWindow = {
    URL,
    location: { href: 'https://acme.example/', origin: 'https://acme.example' },
    performance: { now: () => 1 },
    console: { log: () => undefined },
    addEventListener: () => undefined,
    TextDecoder,
    fetch,
    WebSocket: FakeSocket,
    EventSource: FakeSource,
    document: isWorker ? undefined : {},
  };
  window['window'] = window;
  const context = createContext(window);
  runInContext(SCRIPT, context);
  return {
    window,
    networkCount: () => Number(runInContext('rings.network.length', context)),
  };
};

const callFetch = (probe: Probe, input: unknown): unknown => probe.window.fetch(input);

describe('the page runtime network hooks', () => {
  it('never clones a response with no declared size', async () => {
    let clones = 0;
    const response = responseOf({
      headers: [['content-type', 'application/json']],
      onClone: () => (clones += 1),
    });
    const probe = worldOf({ fetch: () => Promise.resolve(response) });
    await callFetch(probe, 'https://acme.example/api');
    expect(clones).toBe(0);
  });

  it('never clones a response above the size cap', async () => {
    let clones = 0;
    const response = responseOf({
      headers: [
        ['content-type', 'application/json'],
        ['content-length', '5000000'],
      ],
      onClone: () => (clones += 1),
    });
    const probe = worldOf({ fetch: () => Promise.resolve(response) });
    await callFetch(probe, 'https://acme.example/api');
    expect(clones).toBe(0);
  });

  it.each(['application/wasm', 'application/octet-stream', 'text/event-stream', 'video/mp4'])(
    'never clones a %s response',
    async (type) => {
      let clones = 0;
      const response = responseOf({
        headers: [
          ['content-type', type],
          ['content-length', '100'],
        ],
        onClone: () => (clones += 1),
      });
      const probe = worldOf({ fetch: () => Promise.resolve(response) });
      await callFetch(probe, 'https://acme.example/file');
      expect(clones).toBe(0);
    },
  );

  it('clones a small declared text response and records the request', async () => {
    let clones = 0;
    const response = responseOf({
      headers: [
        ['content-type', 'application/json'],
        ['content-length', '20'],
      ],
      onClone: () => (clones += 1),
    });
    const probe = worldOf({ fetch: () => Promise.resolve(response) });
    await callFetch(probe, 'https://acme.example/api');
    expect(clones).toBe(1);
    expect(probe.networkCount()).toBe(1);
  });

  it.each(['blob:https://acme.example/0f1e', 'data:text/plain,hello'])(
    'does not record or touch a %s request',
    async (address) => {
      let clones = 0;
      const response = responseOf({
        headers: [
          ['content-type', 'text/plain'],
          ['content-length', '5'],
        ],
        onClone: () => (clones += 1),
      });
      const probe = worldOf({ fetch: () => Promise.resolve(response) });
      const answer = await callFetch(probe, address);
      expect(answer).toBe(response);
      expect(clones).toBe(0);
      expect(probe.networkCount()).toBe(0);
    },
  );

  it('leaves fetch untouched in a worker scope', () => {
    const original = () => Promise.resolve(null);
    const probe = worldOf({ fetch: original, isWorker: true });
    expect(probe.window.fetch).toBe(original);
  });

  it('returns the very response and rejection the page would have got', async () => {
    const response = responseOf({ headers: [], onClone: () => undefined });
    const probe = worldOf({ fetch: () => Promise.resolve(response) });
    expect(await callFetch(probe, 'https://acme.example/a')).toBe(response);
    const failure = new Error('offline');
    const failing = worldOf({ fetch: () => Promise.reject(failure) });
    await expect(callFetch(failing, 'https://acme.example/a')).rejects.toBe(failure);
  });

  it('swallows an error thrown while reading a response', async () => {
    const response = {
      type: 'basic',
      status: 200,
      get headers(): never {
        throw new Error('broken headers');
      },
      clone: () => {
        throw new Error('broken clone');
      },
    };
    const probe = worldOf({ fetch: () => Promise.resolve(response) });
    expect(await callFetch(probe, 'https://acme.example/a')).toBe(response);
  });

  it('keeps the web socket constructor transparent', () => {
    const probe = worldOf({ fetch: () => Promise.resolve(null) });
    const Wrapped = probe.window.WebSocket;
    const socket = new Wrapped();
    expect(socket).toBeInstanceOf(FakeSocket);
    expect(socket).toBeInstanceOf(Wrapped);
    expect(Object.getPrototypeOf(socket)).toBe(FakeSocket.prototype);
    expect(Wrapped.OPEN).toBe(1);
    expect(Wrapped.prototype).toBe(FakeSocket.prototype);
    expect(socket.listeners).toEqual(['open', 'message', 'close']);
  });

  it('keeps the event source constructor transparent', () => {
    const probe = worldOf({ fetch: () => Promise.resolve(null) });
    const Wrapped = probe.window.EventSource;
    const source = new Wrapped();
    expect(source).toBeInstanceOf(FakeSource);
    expect(source).toBeInstanceOf(Wrapped);
    expect(Wrapped.CLOSED).toBe(2);
  });

  it('lets a constructor error reach the page unchanged', () => {
    class Strict extends FakeSocket {
      constructor() {
        super();
        throw new SyntaxError('bad url');
      }
    }
    const window: GlobalWindow = {
      URL,
      location: { href: 'https://acme.example/', origin: 'https://acme.example' },
      performance: { now: () => 1 },
      console: { log: () => undefined },
      addEventListener: () => undefined,
      TextDecoder,
      fetch: () => undefined,
      WebSocket: Strict,
      EventSource: FakeSource,
      document: {},
    };
    window['window'] = window;
    runInContext(SCRIPT, createContext(window));
    const Wrapped = window.WebSocket;
    expect(() => new Wrapped()).toThrow(SyntaxError);
  });

  it('never lets a failing console hook reach the page', () => {
    const probe = worldOf({ fetch: () => Promise.resolve(null) });
    const cons = probe.window.console;
    const hostile = {
      toString: () => {
        throw new Error('hostile');
      },
    };
    expect(() => cons.log(hostile)).not.toThrow();
  });
});
