// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { pressShortcut } from '../../../__tests__/helpers/pressKey';
import { useFindShortcut } from '../../hooks/useFindShortcut';
import { installFakeResizeObserver } from '../../../test/fakeResizeObserver';

type KeyHandler = (event: KeyboardEvent) => boolean;

type Harness = {
  options: Array<Record<string, unknown>>;
  handler: KeyHandler | null;
  inputs: Array<string>;
  onData: ((data: string) => void) | null;
};

const harness = vi.hoisted((): Harness => ({
  options: [],
  handler: null,
  inputs: [],
  onData: null,
}));

vi.mock('../../platform', () => ({ currentPlatform: () => 'darwin' }));
vi.mock('@xterm/xterm/css/xterm.css', () => ({}));
vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80;
    rows = 24;
    options = {};
    unicode = { activeVersion: '' };
    constructor(options: Record<string, unknown>) {
      harness.options.push(options);
    }
    loadAddon() {}
    open() {}
    attachCustomKeyEventHandler(handler: KeyHandler) {
      harness.handler = handler;
    }
    input(data: string) {
      harness.inputs.push(data);
      harness.onData?.(data);
    }
    buffer = { active: { length: 0, getLine: () => undefined } };
    hasSelection() {
      return false;
    }
    onSelectionChange() {
      return { dispose() {} };
    }
    registerLinkProvider() {
      return { dispose() {} };
    }
    onData(handler: (data: string) => void) {
      harness.onData = handler;
      return { dispose() {} };
    }
    write() {}
    writeln() {}
    dispose() {}
    focus() {}
  },
}));
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    fit() {}
  },
}));
vi.mock('@xterm/addon-webgl', () => ({
  WebglAddon: class {
    onContextLoss() {}
    dispose() {}
  },
}));
vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: class {} }));
vi.mock('@xterm/addon-clipboard', () => ({ ClipboardAddon: class {} }));
vi.mock('@xterm/addon-unicode11', () => ({ Unicode11Addon: class {} }));
vi.mock('@xterm/addon-search', () => ({
  SearchAddon: class {
    clearDecorations() {}
    findNext() {}
    findPrevious() {}
    onDidChangeResults() {
      return { dispose() {} };
    }
  },
}));

import { GenericTerminalPanel, type TerminalDriver } from './index';

type FindHostProps = {
  readonly driver: TerminalDriver;
  readonly onUnclaimed: () => void;
};

const FindHost = ({ driver, onUnclaimed }: FindHostProps) => {
  useFindShortcut({ onUnclaimed });
  return <GenericTerminalPanel terminalId="payments-api::t1" driver={driver} isActive />;
};

type DriverParams = {
  readonly hasSnapshot?: boolean;
};

const buildDriver = ({ hasSnapshot = false }: DriverParams = {}) => {
  const writes: Array<string> = [];
  const sizes: Array<string> = [];
  const driver: TerminalDriver = {
    write: (data) => {
      writes.push(data);
    },
    resize: (cols, rows) => {
      sizes.push(`${cols}x${rows}`);
    },
    onOutput: async () => () => undefined,
    onExit: async () => () => undefined,
    ...(hasSnapshot
      ? {
          snapshot: async () => ({
            bytes: new TextEncoder().encode('Northwind ledger-core\r\n'),
            offset: 0,
            exitCode: null,
          }),
        }
      : {}),
  };
  return { driver, writes, sizes };
};

type PressParams = {
  readonly key: string;
  readonly init: KeyboardEventInit;
};

const press = ({ key, init }: PressParams): boolean => {
  const handler = harness.handler;
  if (handler === null) {
    throw new Error('no key handler');
  }
  return handler(new KeyboardEvent('keydown', { key, cancelable: true, ...init }));
};

beforeEach(() => {
  harness.options.length = 0;
  harness.handler = null;
  harness.inputs.length = 0;
  harness.onData = null;
  installFakeResizeObserver();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('typing in the terminal panel', () => {
  it('leaves newline translation to the pty', () => {
    const { driver } = buildDriver();
    render(<GenericTerminalPanel terminalId="payments-api::t1" driver={driver} isActive />);
    expect(harness.options[0]).not.toHaveProperty('convertEol');
  });

  it('sends the mac editing sequences through the one input path', () => {
    const { driver, writes } = buildDriver();
    render(<GenericTerminalPanel terminalId="payments-api::t1" driver={driver} isActive />);

    expect(press({ key: 'ArrowLeft', init: { altKey: true } })).toBe(false);
    expect(press({ key: 'ArrowLeft', init: { metaKey: true } })).toBe(false);
    expect(press({ key: 'ArrowRight', init: { metaKey: true } })).toBe(false);

    expect(writes).toEqual(['\x1bb', '\x01', '\x05']);
  });

  it('lets a plain key through to the terminal', () => {
    const { driver, writes } = buildDriver();
    render(<GenericTerminalPanel terminalId="payments-api::t1" driver={driver} isActive />);

    expect(press({ key: 'a', init: {} })).toBe(true);
    expect(writes).toEqual([]);
  });

  it('leaves copy and paste to the terminal', () => {
    const { driver, writes } = buildDriver();
    render(<GenericTerminalPanel terminalId="payments-api::t1" driver={driver} isActive />);

    expect(press({ key: 'c', init: { metaKey: true } })).toBe(true);
    expect(press({ key: 'v', init: { metaKey: true } })).toBe(true);
    expect(writes).toEqual([]);
  });

  it('sends nothing from the editing keys in a read only panel', () => {
    const { driver, writes } = buildDriver();
    render(
      <GenericTerminalPanel terminalId="payments-api::t1" driver={driver} isActive readOnly />,
    );

    press({ key: 'ArrowLeft', init: { altKey: true } });

    expect(writes).toEqual([]);
  });
});

describe('a terminal that replays its snapshot', () => {
  it('nudges the size once so a running program redraws', async () => {
    const frames: Array<FrameRequestCallback> = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    const { driver, sizes } = buildDriver({ hasSnapshot: true });
    render(<GenericTerminalPanel terminalId="payments-api::t1" driver={driver} isActive />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    while (frames.length > 0) {
      frames.shift()?.(0);
    }

    expect(sizes.slice(-2)).toEqual(['80x23', '80x24']);
  });
});

describe('Edit > Find in the terminal panel', () => {
  it('opens the find bar of the focused terminal and never the page one', () => {
    const { driver } = buildDriver();
    const onUnclaimed = vi.fn();
    render(<FindHost driver={driver} onUnclaimed={onUnclaimed} />);
    const group = screen.getByRole('group', { name: 'Terminal' });
    const screenArea = document.createElement('div');
    screenArea.className = 'xterm';
    const keys = document.createElement('textarea');
    screenArea.appendChild(keys);
    group.appendChild(screenArea);
    keys.focus();

    act(() => {
      pressShortcut({ id: 'find.view' });
    });

    expect(screen.getByRole('textbox', { name: 'Find in terminal' })).toBeDefined();
    expect(onUnclaimed).not.toHaveBeenCalled();
  });

  it('leaves the chord to the page when the terminal is not focused', () => {
    const { driver } = buildDriver();
    const onUnclaimed = vi.fn();
    render(<FindHost driver={driver} onUnclaimed={onUnclaimed} />);

    act(() => {
      pressShortcut({ id: 'find.view' });
    });

    expect(screen.queryByRole('textbox', { name: 'Find in terminal' })).toBeNull();
    expect(onUnclaimed).toHaveBeenCalledTimes(1);
  });
});
