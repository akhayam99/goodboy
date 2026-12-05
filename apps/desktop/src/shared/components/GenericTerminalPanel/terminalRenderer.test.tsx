// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { installFakeResizeObserver } from '../../../test/fakeResizeObserver';

type Harness = {
  constructed: number;
  atlasClears: number;
  webglLoaded: number;
  webglDisposed: number;
  lossHandlers: Array<() => void>;
  isWebglBroken: boolean;
  options: Array<Record<string, unknown>>;
};

const harness = vi.hoisted((): Harness => ({
  constructed: 0,
  atlasClears: 0,
  webglLoaded: 0,
  webglDisposed: 0,
  lossHandlers: [],
  isWebglBroken: false,
  options: [],
}));

vi.mock('@xterm/xterm/css/xterm.css', () => ({}));
vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80;
    rows = 24;
    options = {};
    unicode = { activeVersion: '' };
    constructor(options: Record<string, unknown>) {
      harness.constructed += 1;
      harness.options.push(options);
    }
    loadAddon(addon: { readonly isWebgl?: boolean }) {
      if (addon.isWebgl === true && harness.isWebglBroken) {
        throw new Error('WebGL2 not supported');
      }
    }
    open() {}
    attachCustomKeyEventHandler() {}
    clearTextureAtlas() {
      harness.atlasClears += 1;
    }
    refresh() {}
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
    onData() {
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
    isWebgl = true;
    constructor() {
      harness.webglLoaded += 1;
    }
    onContextLoss(handler: () => void) {
      harness.lossHandlers.push(handler);
    }
    dispose() {
      harness.webglDisposed += 1;
    }
  },
}));
vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: class {} }));
vi.mock('@xterm/addon-clipboard', () => ({ ClipboardAddon: class {} }));
vi.mock('@xterm/addon-unicode11', () => ({ Unicode11Addon: class {} }));
vi.mock('@xterm/addon-search', () => ({
  SearchAddon: class {
    onDidChangeResults() {
      return { dispose() {} };
    }
  },
}));

import { applyDocumentTheme } from '../../lib/theme';
import { GenericTerminalPanel } from './index';
import type { TerminalDriver, TerminalRenderer } from './terminalPanelTypes';

const driver: TerminalDriver = {
  write: () => undefined,
  resize: () => undefined,
  onOutput: async () => () => undefined,
  onExit: async () => () => undefined,
};

type PanelParams = {
  readonly isKeptAlive?: boolean;
  readonly renderer?: TerminalRenderer;
};

const panel = ({ isKeptAlive = false, renderer = 'webgl' }: PanelParams = {}) => (
  <GenericTerminalPanel
    terminalId="payments-api::t1"
    driver={driver}
    isActive
    isKeptAlive={isKeptAlive}
    renderer={renderer}
  />
);

const fonts = new EventTarget();

beforeEach(() => {
  harness.constructed = 0;
  harness.atlasClears = 0;
  harness.webglLoaded = 0;
  harness.webglDisposed = 0;
  harness.lossHandlers.length = 0;
  harness.isWebglBroken = false;
  harness.options.length = 0;
  installFakeResizeObserver();
  Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, 'fonts');
  vi.unstubAllGlobals();
});

describe('the terminal panel without WebGL2', () => {
  it('keeps the terminal on the default renderer instead of crashing', () => {
    harness.isWebglBroken = true;
    render(panel());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the terminal renderer', () => {
  it('draws with the GPU by default and without it when the setting asks for the plain one', () => {
    const view = render(panel({ renderer: 'plain' }));
    expect(harness.webglLoaded).toBe(0);

    view.rerender(panel({ renderer: 'webgl' }));
    expect(harness.webglLoaded).toBe(1);

    view.rerender(panel({ renderer: 'plain' }));
    expect(harness.webglDisposed).toBe(1);
  });

  it('loads the GPU renderer again after a lost context when it is switched back', () => {
    const view = render(panel());
    act(() => harness.lossHandlers[0]?.());
    view.rerender(panel({ renderer: 'plain' }));
    view.rerender(panel({ renderer: 'webgl' }));

    expect(harness.webglLoaded).toBe(2);
  });

  it('refreshes the glyph atlas once when a font loads, the window shows again or the theme changes', () => {
    render(panel());
    expect(harness.atlasClears).toBe(0);

    act(() => {
      fonts.dispatchEvent(new Event('loadingdone'));
    });
    expect(harness.atlasClears).toBe(1);

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(harness.atlasClears).toBe(1);

    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(harness.atlasClears).toBe(2);

    act(() => applyDocumentTheme({ theme: 'light' }));
    expect(harness.atlasClears).toBe(3);
    act(() => applyDocumentTheme({ theme: 'dark' }));
  });

  it('opens with the bundled font, a blinking cursor and selection that works inside programs', () => {
    render(panel());

    expect(harness.options[0]).toMatchObject({
      fontFamily: "'JetBrains Mono', monospace",
      cursorBlink: true,
      cursorInactiveStyle: 'outline',
      macOptionClickForcesSelection: true,
    });
  });
});

describe('a terminal kept alive', () => {
  it('moves to the new container with one terminal and a fresh atlas', () => {
    const first = render(panel({ isKeptAlive: true }));
    first.unmount();
    expect(harness.constructed).toBe(1);

    render(panel({ isKeptAlive: true }));

    expect(harness.constructed).toBe(1);
    expect(harness.atlasClears).toBe(1);
    expect(harness.webglLoaded).toBe(1);
  });

  it('is rebuilt from scratch when it is not kept', () => {
    const first = render(panel());
    first.unmount();

    render(panel());

    expect(harness.constructed).toBe(2);
  });
});
