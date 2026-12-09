// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { brandedId } from '../history/testing/brandedId';
import { ToastProvider } from '../../shared/components/Toast';
import { LOCAL_SHORTCUTS } from '../../shared/keyboard/localShortcuts';
import { SHORTCUTS } from '../../shared/keyboard/registry';
import { boundShortcutIds } from '../../shared/keyboard/testing/boundShortcutIds';
import { RAIL_ORDER } from '../../shared/navigation/destinations';
import { placeShortcutOf } from '../../shared/navigation/placeShortcutOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { lensDestinations } from '../session/lens-destinations';
import { destinationEntryOf } from './destinationEntryOf';
import { destinationPaletteKeyOf } from './destinationPaletteKeyOf';
import { useCommandEntries } from './hooks/useCommandEntries';
import type { PaletteEntry } from './types';

const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION_ID = brandedId<SessionId>({ value: 'session-ledger-core' });

const ALL_TOOLS = { linear: true, gitlab: true, jira: true, slack: true } as const;

const PLACE_ROWS_WITHOUT_THEIR_KEY: ReadonlyArray<string> = [
  'home',
  'board',
  'inbox',
  'chat',
  'calendar',
  'workflows',
  'impact',
  'connections',
  'settings',
];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [] });
  useAppStore.setState({
    workspaces: [aWorkspace({ id: WORKSPACE_ID, name: 'Harborline' })],
    currentWorkspaceId: WORKSPACE_ID,
    sessions: [aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID, goal: 'Round totals' })],
    currentSessionId: SESSION_ID,
  });
});

afterEach(cleanup);

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <ToastProvider>{children}</ToastProvider>
);

const rowsOf = (): ReadonlyArray<PaletteEntry> => {
  const { result } = renderHook(() => useCommandEntries(), { wrapper });
  return result.current;
};

const rowsWithoutSession = (): ReadonlyArray<PaletteEntry> => {
  useAppStore.setState({ currentSessionId: null });
  return rowsOf();
};

describe('the keys the palette rows show', () => {
  it('shows no key that nothing reads', () => {
    const reads = new Set<string>([...boundShortcutIds(), ...Object.keys(LOCAL_SHORTCUTS)]);
    const shown = [...rowsOf(), ...rowsWithoutSession()].flatMap((row) =>
      row.shortcut === undefined ? [] : [{ key: row.key, shortcut: row.shortcut }],
    );

    expect(shown.length).toBeGreaterThan(5);
    expect(shown.filter((row) => !reads.has(row.shortcut))).toEqual([]);
  });

  it('shows a key only for an id the registry has', () => {
    const unknown = [...rowsOf(), ...rowsWithoutSession()].filter(
      (row) => row.shortcut !== undefined && !Object.hasOwn(SHORTCUTS, row.shortcut),
    );

    expect(unknown.map((row) => row.key)).toEqual([]);
  });

  it('puts every lens key of the registry on a row of the session', () => {
    const lensKeys = Object.keys(SHORTCUTS).filter((id) => id.startsWith('lens.'));
    const rows = lensDestinations({ isBranchless: false, connectedTools: ALL_TOOLS }).map(
      (destination) => destinationEntryOf({ sessionId: SESSION_ID, destination }),
    );
    const shown = new Set<string | undefined>(rows.map((row) => row.shortcut));

    expect(lensKeys.filter((id) => !shown.has(id))).toEqual([]);
    expect(rows.every((row) => row.key.startsWith('lens:'))).toBe(true);
  });

  it('lists the lens rows a session can reach, each with its key', () => {
    const lensRows = rowsOf().filter((row) => row.key.startsWith('lens:'));

    expect(lensRows.length).toBeGreaterThan(5);
    expect(lensRows.filter((row) => row.shortcut === undefined).map((row) => row.key)).toEqual([]);
  });

  it('shows the place key on a Go to row, until the rows are fixed one by one', () => {
    const rows = rowsOf();
    const missing = RAIL_ORDER.flatMap((id) => {
      const expected = placeShortcutOf({ id });
      if (id === 'help' || expected === undefined) {
        return [];
      }
      const row = rows.find((candidate) => candidate.key === destinationPaletteKeyOf({ id }));
      return row?.shortcut === expected ? [] : [id];
    });

    expect(missing).toEqual(PLACE_ROWS_WITHOUT_THEIR_KEY);
  });
});
