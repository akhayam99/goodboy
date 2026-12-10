// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import type { ReactNode } from 'react';
import { selectIsMainEmpty } from '../../shared/navigation/selectIsMainEmpty';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { brandedId } from '../history/testing/brandedId';
import { ToastProvider } from '../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { useCommandEntries } from './hooks/useCommandEntries';
import type { PaletteEntry } from './types';

const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION_ID = brandedId<SessionId>({ value: 'session-ledger-core' });

const PLACE_KINDS: ReadonlySet<PaletteEntry['kind']> = new Set(['goto', 'page']);

const DOCK_KEYS: ReadonlySet<string> = new Set(['goto:terminal', 'goto:browser']);

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [], db_execute: { rowsAffected: 1 } });
});

afterEach(cleanup);

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <ToastProvider>{children}</ToastProvider>
);

const placeRowsOf = (): ReadonlyArray<PaletteEntry> => {
  const { result } = renderHook(() => useCommandEntries(), { wrapper });
  return result.current.filter(
    (entry) =>
      PLACE_KINDS.has(entry.kind) && entry.key.startsWith('goto:') && entry.step === undefined,
  );
};

const STATES = [
  {
    name: 'a session',
    set: () =>
      useAppStore.setState({
        workspaces: [aWorkspace({ id: WORKSPACE_ID, name: 'Harborline' })],
        currentWorkspaceId: WORKSPACE_ID,
        sessions: [aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID, goal: 'Round totals' })],
        currentSessionId: SESSION_ID,
      }),
  },
  {
    name: 'a workspace without a session',
    set: () =>
      useAppStore.setState({
        workspaces: [aWorkspace({ id: WORKSPACE_ID, name: 'Harborline' })],
        currentWorkspaceId: WORKSPACE_ID,
        currentSessionId: null,
      }),
  },
  {
    name: 'no workspace',
    set: () => useAppStore.setState({ workspaces: [], currentWorkspaceId: null }),
  },
] as const;

describe('every Go to row of the palette reaches a place', () => {
  it.each(STATES)('runs each row without throwing with $name', ({ set }) => {
    set();
    const rows = placeRowsOf();

    for (const row of rows) {
      expect(() => row.run(), row.key).not.toThrow();
    }
  });

  it('puts a navigation target in the store for each place row of a workspace', () => {
    STATES[1].set();
    const rows = placeRowsOf();

    expect(rows.length).toBeGreaterThan(5);
    const unmoved = rows
      .filter((row) => !DOCK_KEYS.has(row.key))
      .filter((row) => {
        const before = useAppStore.getState();
        if (row.key === 'goto:home' && selectIsMainEmpty({ state: before })) {
          return false;
        }
        row.run();
        return useAppStore.getState() === before;
      });

    expect(unmoved.map((row) => row.key)).toEqual([]);
  });
});
