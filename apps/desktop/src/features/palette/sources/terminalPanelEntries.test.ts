// @vitest-environment happy-dom

import { waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TerminalTab, TerminalTabId } from '../../../shared/types/terminal';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { dockGridOwner } from '../../../store/slices/drawer/dockGridWrites';
import { EMPTY_DRAWER_GRID } from '../../../store/slices/drawer/state';
import { terminalPanelsOf } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import { brandedId } from '../../history/testing/brandedId';
import { harborline, mountOf, paymentsApi, sessionOf } from '../../workspace/testing/sessionColumn';
import { terminalPanelEntries } from './terminalPanelEntries';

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

const session = sessionOf({ goal: 'Retry the webhook' });
const payments = mountOf({ session, project: paymentsApi });

type TabParams = {
  readonly ordinal: number;
  readonly title: string;
};

const tabOf = ({ ordinal, title }: TabParams): TerminalTab => ({
  id: brandedId<TerminalTabId>({ value: `${session.id}::t${ordinal}` }),
  owner: { kind: 'session', sessionId: session.id },
  title,
  cwd: payments.worktreePath,
  mountId: payments.mountId,
  status: 'running',
  createdAt: ordinal,
});

const DEV = tabOf({ ordinal: 1, title: 'dev' });
const TEST = tabOf({ ordinal: 2, title: 'test' });
const LOGS = tabOf({ ordinal: 3, title: 'logs' });
const BUILD = tabOf({ ordinal: 4, title: 'build' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  dockGridOwner.take({ sessionId: null });
  store.setState({
    workspaces: [harborline],
    currentWorkspaceId: harborline.id,
    projects: [paymentsApi],
    sessions: [session],
    sessionProjectMounts: { [session.id]: [payments] },
    terminalTabs: { [session.id]: [DEV, TEST, LOGS, BUILD] },
  });
  store
    .getState()
    .openDrawer({ kind: 'terminal', sessionId: null, payload: { terminalId: DEV.id } });
});

const entries = () =>
  terminalPanelEntries({ grid: store.getState().drawerGrid ?? EMPTY_DRAWER_GRID, sessionId: null });

const labels = () => entries().map((entry) => entry.label);

const find = ({ label }: { readonly label: string }) => {
  const entry = entries().find((candidate) => candidate.label === label);
  if (entry === undefined) {
    throw new Error(`the palette lists ${label}`);
  }
  return entry;
};

describe('the palette entries of the Terminal panels', () => {
  it('offers to split the shell shown, to the right and down', () => {
    expect(labels()).toEqual(['Split dev right', 'Split dev down']);
  });

  it('splits the shown shell into a new panel when the entry runs', async () => {
    find({ label: 'Split dev right' }).run();

    await waitFor(() =>
      expect(
        terminalPanelsOf({ grid: store.getState().drawerGrid ?? EMPTY_DRAWER_GRID }).map(
          (panel) => panel.key,
        ),
      ).toEqual(['terminal', 'terminal:2']),
    );
  });

  it('lists every panel, with a way to close each extra one', async () => {
    find({ label: 'Split dev right' }).run();
    await waitFor(() => expect(labels()).toContain('Close Terminal panel, dev'));

    expect(labels()).toEqual(['Split test right', 'Split test down', 'Close Terminal panel, dev']);
  });

  it('offers no split at three panels and none for a panel with one shell', async () => {
    find({ label: 'Split dev right' }).run();
    await waitFor(() => expect(labels()).toContain('Close Terminal panel, dev'));
    find({ label: 'Split test down' }).run();
    await waitFor(() =>
      expect(labels().filter((label) => label.startsWith('Close'))).toHaveLength(2),
    );

    expect(labels().filter((label) => label.startsWith('Split'))).toEqual([]);
  });
});
