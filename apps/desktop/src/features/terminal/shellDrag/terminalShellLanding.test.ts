// @vitest-environment happy-dom

import { brandId, type WorkspaceId } from '@goodboy/types';
import { dockLandingProbe } from '@goodboy/ui/drop-marks';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { importStore, resetStoryStore, type StoryStore } from '../../../store/storyHarness';
import { dockGridOwner } from '../../../store/slices/drawer/dockGridWrites';
import { layoutOf } from '../../../store/slices/drawer/dockTabs/layoutOf';
import { EMPTY_DRAWER_GRID, type DrawerRequest } from '../../../store/slices/drawer/state';
import { terminalLayoutOf } from '../../../store/slices/drawer/terminalPanels/terminalLayoutOf';
import { terminalPanelsOf } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import { terminalShellLandingOf } from './terminalShellLandingOf';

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

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-ledger-core' });
const DEV = brandId<TerminalTabId>({ value: 'tab-harborline-dev' });
const TEST = brandId<TerminalTabId>({ value: 'tab-harborline-test' });

const TERMINAL: DrawerRequest = { kind: 'terminal', sessionId: null, payload: { terminalId: DEV } };
const BROWSER: DrawerRequest = { kind: 'browser', sessionId: null, payload: null };

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

const dockKeysOf = () => {
  const grid = store.getState().drawerGrid ?? EMPTY_DRAWER_GRID;
  return terminalLayoutOf({
    columns: layoutOf({ columns: grid.columns, tabs: grid.tabs }).columns.map((column) =>
      column.map((panel) => panel.kind),
    ),
    panels: terminalPanelsOf({ grid }),
  });
};

describe('the landing of a torn shell', () => {
  beforeEach(async () => {
    await resetStoryStore();
    dockGridOwner.take({ sessionId: null });
    store.getState().openDrawer(BROWSER);
    store.getState().openDrawer(TERMINAL);
  });

  it('asks the dock for the same layout the tear commits', async () => {
    const asked: Array<ReadonlyArray<ReadonlyArray<string>>> = [];
    const stop = dockLandingProbe.publish({
      probe: ({ columns, key }) => {
        asked.push(columns);
        return { isFitting: key === 'terminal:2', rect: null };
      },
    });
    const landing = terminalShellLandingOf({ from: 'terminal', side: 'down', known: [DEV, TEST] });
    stop();
    await store.getState().splitTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: TEST,
      side: 'down',
      known: [DEV, TEST],
    });

    expect(landing.isFitting).toBe(true);
    expect(asked).toEqual([dockKeysOf()]);
  });
});
