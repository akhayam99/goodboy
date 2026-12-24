vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import type { TerminalOwner, TerminalTab, TerminalTabId } from '../../shared/types/terminal';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { terminalOwnerKey } from '../../store/slices/terminal/terminalOwner';
import { screenOf } from '../commands/screenOf';
import { frontTerminalOf } from './frontTerminalOf';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const session = aSession({ goal: 'Retry webhooks', workspaceId: WORKSPACE });
const workspaceOwner: TerminalOwner = { kind: 'workspace', workspaceId: WORKSPACE };
const sessionOwner: TerminalOwner = { kind: 'session', sessionId: session.id };

type TabParams = {
  readonly id: string;
  readonly owner: TerminalOwner;
  readonly cwd: string;
};

const tabOf = ({ id, owner, cwd }: TabParams): TerminalTab => ({
  id: brandId<TerminalTabId>({ value: id }),
  owner,
  title: id,
  cwd,
  status: 'running',
  createdAt: 1,
});

const FIRST = tabOf({ id: 'tab-first', owner: workspaceOwner, cwd: '/work/northwind' });
const SECOND = tabOf({ id: 'tab-second', owner: workspaceOwner, cwd: '/work/northwind' });
const SHELL = tabOf({ id: 'tab-shell', owner: sessionOwner, cwd: '/work/payments-api' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [session],
    currentSessionId: null,
    terminalSelection: null,
    terminalTabs: {
      [terminalOwnerKey({ owner: workspaceOwner })]: [FIRST, SECOND],
      [terminalOwnerKey({ owner: sessionOwner })]: [SHELL],
    },
  });
});

const front = () => frontTerminalOf({ state: store.getState(), workspaceId: WORKSPACE });

describe('frontTerminalOf', () => {
  it('gives the workspace tab the panel shows when two are open and none was picked', () => {
    store
      .getState()
      .openDrawer({ kind: 'terminal', sessionId: null, payload: { terminalId: FIRST.id } });

    expect(front()?.tab.id).toBe(FIRST.id);
    expect(front()?.isOnScreen).toBe(true);
    expect(front()?.worktree.kind).toBe('workspace');
    expect(screenOf({ state: store.getState() }).terminalTabId).toBe(FIRST.id);
  });

  it('follows the tab the person picked in that folder', () => {
    store
      .getState()
      .openDrawer({ kind: 'terminal', sessionId: null, payload: { terminalId: FIRST.id } });
    store.getState().setActiveTerminalTab({ owner: workspaceOwner, tabId: SECOND.id });

    expect(front()?.tab.id).toBe(SECOND.id);
  });

  it('gives the session terminal when its drawer is the one open', () => {
    store.setState({ currentSessionId: session.id });
    store
      .getState()
      .openDrawer({ kind: 'terminal', sessionId: session.id, payload: { terminalId: SHELL.id } });

    expect(front()?.tab.id).toBe(SHELL.id);
    expect(front()?.place).toBe('Retry webhooks');
  });

  it('falls back to the tab the panel would show when no terminal is on screen', () => {
    expect(front()?.tab.id).toBe(SHELL.id);
    expect(front()?.isOnScreen).toBe(false);
  });

  it('gives nothing when no tab is open or no workspace is in front', () => {
    expect(frontTerminalOf({ state: store.getState(), workspaceId: null })).toBeNull();
    store.setState({ terminalTabs: {} });

    expect(front()).toBeNull();
  });
});
