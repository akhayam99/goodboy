// @vitest-environment happy-dom

import { brandId } from '@goodboy/types';
import { saveSessionDockGrid } from '@goodboy/db';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { importStore, resetStoryStore, type StoryStore } from '../../../store/storyHarness';
import { dockGridOwner } from '../../../store/slices/drawer/dockGridWrites';
import {
  sessionTerminalOwner,
  terminalOwnerKey,
} from '../../../store/slices/terminal/terminalOwner';
import { openDockCard } from './openDockCard';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const OTHER_ID = brandId<SessionId>({ value: 'session-northwind' });
const KEY = terminalOwnerKey({ owner: sessionTerminalOwner({ sessionId: SESSION_ID }) });
const TOOL = { kind: 'terminal', sessionId: SESSION_ID, cwd: '/repos/ledger-core' } as const;
const TARGET = { at: 'beside', key: 'browser', side: 'after' } as const;

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

const terminalState = () => ({
  tabs: (store.getState().terminalTabs[KEY] ?? []).map((tab) => tab.id),
  active: store.getState().activeTerminalTab[KEY],
});

describe('a branch dropped into the dock as a terminal', () => {
  beforeEach(async () => {
    await resetStoryStore();
    store.setState({ sessions: [aSession({ id: SESSION_ID })], currentSessionId: SESSION_ID });
    dockGridOwner.take({ sessionId: SESSION_ID });
    store.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });
    store.getState().addTerminalTab({
      owner: sessionTerminalOwner({ sessionId: SESSION_ID }),
      cwd: '/repos/notify-relay',
    });
  });

  it('opens a new terminal tab only once the dock took it', async () => {
    expect(await openDockCard({ tool: TOOL, target: TARGET })).toBe(true);

    const { tabs, active } = terminalState();
    expect(tabs).toHaveLength(2);
    expect(active).toBe(tabs[1]);
    expect(
      store
        .getState()
        .drawerGrid.columns.flat()
        .map((panel) => panel.kind),
    ).toContain('terminal');
  });

  it('leaves the terminal tabs as they were when the dock write fails', async () => {
    const before = terminalState();
    vi.mocked(saveSessionDockGrid).mockRejectedValueOnce(new Error('database is locked'));

    expect(await openDockCard({ tool: TOOL, target: TARGET })).toBe(false);

    expect(terminalState()).toEqual(before);
  });

  it('leaves the terminal tabs as they were when the session is no longer current', async () => {
    const before = terminalState();
    dockGridOwner.take({ sessionId: OTHER_ID });

    expect(await openDockCard({ tool: TOOL, target: TARGET })).toBe(false);

    expect(terminalState()).toEqual(before);
  });
});
