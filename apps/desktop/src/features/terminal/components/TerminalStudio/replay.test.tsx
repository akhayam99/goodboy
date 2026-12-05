// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import type { IsoDateTime, Session, SessionId, WorkspaceId } from '@goodboy/types';
import type { TerminalTab, TerminalTabId } from '../../../../shared/types/terminal';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';

type Listener = (event: { payload: unknown }) => void;

type Harness = {
  writes: string[];
  listeners: Map<string, Listener[]>;
  ring: { bytes: string; total: number };
  snapshotGate: Promise<void> | null;
  constructed: number;
  snapshots: number;
};

const harness = vi.hoisted((): Harness => ({
  writes: [],
  listeners: new Map(),
  ring: { bytes: '', total: 0 },
  snapshotGate: null,
  constructed: 0,
  snapshots: 0,
}));

vi.mock('@xterm/xterm/css/xterm.css', () => ({}));
vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80;
    rows = 24;
    options = {};
    unicode = { activeVersion: '' };
    constructor() {
      harness.constructed += 1;
    }
    refresh() {}
    clearTextureAtlas() {}
    loadAddon() {}
    open() {}
    attachCustomKeyEventHandler() {}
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
    write(data: Uint8Array | string) {
      harness.writes.push(typeof data === 'string' ? data : new TextDecoder().decode(data));
    }
    writeln(data: string) {
      harness.writes.push(data);
    }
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
    onDidChangeResults() {
      return { dispose() {} };
    }
  },
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
    const group = harness.listeners.get(name) ?? [];
    group.push(handler);
    harness.listeners.set(name, group);
    return () => undefined;
  }),
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (command: string) => {
    if (command === 'terminal_list_live') {
      return [];
    }
    if (command !== 'terminal_snapshot') {
      return undefined;
    }
    harness.snapshots += 1;
    await harness.snapshotGate;
    const tail = harness.ring.bytes.slice(-262_144);
    return {
      data: btoa(tail),
      offset: harness.ring.total - tail.length,
      exitCode: null,
    };
  }),
}));

vi.mock('../../../../shared/components/GenericTerminalPanel/LazyGenericTerminalPanel', async () => {
  const panel = await import('../../../../shared/components/GenericTerminalPanel');
  return { LazyGenericTerminalPanel: panel.GenericTerminalPanel };
});

import { TerminalStudio } from './index';
import { terminalOutputBus } from '../../outputBus';
import { terminalInstanceCache } from '../../../../shared/components/GenericTerminalPanel/terminalInstanceCache';
import { brandedId } from '../../../../features/history/testing/brandedId';

type IdParams = {
  readonly value: string;
};

const isSessionId = (value: string): value is SessionId => value.length > 0;
const isTabId = (value: string): value is TerminalTabId => value.length > 0;

const sessionIdOf = ({ value }: IdParams): SessionId => {
  if (!isSessionId(value)) {
    throw new Error('empty session id');
  }
  return value;
};

const tabIdOf = ({ value }: IdParams): TerminalTabId => {
  if (!isTabId(value)) {
    throw new Error('empty tab id');
  }
  return value;
};

const SESSION_ID = sessionIdOf({ value: 'session-1' });
const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'workspace-1' });
const NOW = brandedId<IsoDateTime>({ value: '2026-10-10T09:12:00.000Z' });

const SESSION: Session = {
  id: SESSION_ID,
  workspaceId: WORKSPACE_ID,
  goal: 'Round settlement totals to minor units',
  state: { kind: 'idle', lastActivityAt: NOW },
  contextSlots: [],
  providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
  permissionMode: 'default',
  workflowRuns: [],
  autoRun: false,
  titleUserEdited: true,
  createdAt: NOW,
  updatedAt: NOW,
};

const BACKGROUND_ID = tabIdOf({ value: 'session-1::t1' });
const FOREGROUND_ID = tabIdOf({ value: 'session-1::t2' });

const buildTab = (id: TerminalTabId): TerminalTab => ({
  id,
  owner: { kind: 'session', sessionId: SESSION_ID },
  title: id,
  cwd: '/repo',
  status: 'running',
  createdAt: 0,
});

type EmitParams = {
  readonly terminalId: string;
  readonly text: string;
};

const emitOutput = ({ terminalId, text }: EmitParams): void => {
  const offset = harness.ring.total;
  harness.ring.bytes += text;
  harness.ring.total += text.length;
  for (const handler of harness.listeners.get('terminal-output') ?? []) {
    handler({ payload: { sessionId: terminalId, data: btoa(text), offset } });
  }
};

const flush = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

let store: StoryStore;

type StudioOnParams = {
  readonly activeId: TerminalTabId;
};

const studioOn = ({ activeId }: StudioOnParams) => (
  <TerminalStudio
    workspaceId={WORKSPACE_ID}
    terminalId={activeId}
    sessionId={SESSION_ID}
    onClose={() => undefined}
  />
);

type MountDockParams = {
  readonly activeId: TerminalTabId;
};

const mountDock = ({ activeId }: MountDockParams) => render(studioOn({ activeId }));

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  installFakeResizeObserver();
  harness.writes.length = 0;
  harness.ring = { bytes: '', total: 0 };
  harness.snapshotGate = null;
  harness.constructed = 0;
  harness.snapshots = 0;
  store.setState({
    sessions: [SESSION],
    terminalTabs: { [SESSION_ID]: [buildTab(BACKGROUND_ID), buildTab(FOREGROUND_ID)] },
  });
});

afterEach(() => {
  cleanup();
  terminalOutputBus.forget({ terminalId: BACKGROUND_ID });
  terminalOutputBus.forget({ terminalId: FOREGROUND_ID });
});

describe('terminal output while a terminal is in the background', () => {
  it('shows the last line of a tab that printed 2000 chunks with no panel mounted', async () => {
    await terminalOutputBus.register();
    const view = mountDock({ activeId: FOREGROUND_ID });
    await flush();
    for (let index = 0; index < 2000; index++) {
      emitOutput({ terminalId: BACKGROUND_ID, text: `line-${index}\n` });
    }
    harness.writes.length = 0;

    act(() => view.rerender(studioOn({ activeId: BACKGROUND_ID })));
    await flush();

    const shown = harness.writes.join('');
    expect(shown).toContain('line-1999\n');
    expect(shown.endsWith('line-1999\n')).toBe(true);
  });

  it('writes an event inside the snapshot once and an event past it once', async () => {
    await terminalOutputBus.register();
    emitOutput({ terminalId: BACKGROUND_ID, text: 'aaaa' });
    let release: () => void = () => undefined;
    harness.snapshotGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    mountDock({ activeId: BACKGROUND_ID });
    await flush();

    emitOutput({ terminalId: BACKGROUND_ID, text: 'bbbb' });
    const snapshotRing = { ...harness.ring };
    emitOutput({ terminalId: BACKGROUND_ID, text: 'cccc' });
    harness.ring = snapshotRing;
    release();
    await flush();

    const shown = harness.writes.join('');
    expect(shown.split('aaaa').length - 1).toBe(1);
    expect(shown.split('bbbb').length - 1).toBe(1);
    expect(shown.split('cccc').length - 1).toBe(1);
  });
});

describe('terminals stay alive across tab switches', () => {
  it('builds one terminal per tab and replays each snapshot once', async () => {
    const view = mountDock({ activeId: FOREGROUND_ID });
    await flush();
    for (const activeId of [BACKGROUND_ID, FOREGROUND_ID, BACKGROUND_ID, FOREGROUND_ID]) {
      act(() => view.rerender(studioOn({ activeId })));
      await flush();
    }

    expect(harness.constructed).toBe(2);
    expect(harness.snapshots).toBe(2);
  });

  it('keeps writing the output of the tab you left', async () => {
    await terminalOutputBus.register();
    const view = mountDock({ activeId: BACKGROUND_ID });
    await flush();
    act(() => view.rerender(studioOn({ activeId: FOREGROUND_ID })));
    await flush();
    harness.writes.length = 0;

    emitOutput({ terminalId: BACKGROUND_ID, text: 'settled-batch-17\r\n' });
    await flush();

    expect(harness.writes.join('')).toContain('settled-batch-17');
    act(() => view.rerender(studioOn({ activeId: BACKGROUND_ID })));
    await flush();
    expect(harness.writes.join('').split('settled-batch-17').length - 1).toBe(1);
  });

  it('drops the terminal of a tab that closes', async () => {
    const view = mountDock({ activeId: BACKGROUND_ID });
    await flush();
    act(() => view.rerender(studioOn({ activeId: FOREGROUND_ID })));
    await flush();
    expect(terminalInstanceCache.sizeOf()).toBe(2);

    act(() =>
      store.getState().closeTerminalTab({
        owner: { kind: 'session', sessionId: SESSION_ID },
        tabId: BACKGROUND_ID,
      }),
    );
    await flush();

    expect(terminalInstanceCache.sizeOf()).toBe(1);
  });
});
