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
import { RETIRED_NAMES } from '../../__tests__/regressions/retiredNames';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { buildCommandList } from './commandList';
import { EMPTY_FRECENCY } from './frecency';
import { useCommandEntries } from './hooks/useCommandEntries';
import type { PaletteEntry } from './types';

const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION_ID = brandedId<SessionId>({ value: 'session-ledger-core' });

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

const entriesOf = (): ReadonlyArray<PaletteEntry> => {
  const { result } = renderHook(() => useCommandEntries(), { wrapper });
  return result.current;
};

describe('the labels of the palette rows', () => {
  it('uses no retired name on a row or on a step row', () => {
    const labels = entriesOf()
      .filter((entry) => !entry.key.startsWith('lens:'))
      .flatMap((entry) => [
        entry.label,
        ...(entry.step?.()?.entries.map((choice) => choice.label) ?? []),
      ]);
    const hits = labels.flatMap((label) =>
      RETIRED_NAMES.filter((name) => name.pattern.test(label)).map(
        (name) => `${label}: ${name.id}`,
      ),
    );

    expect(hits).toEqual([]);
  });

  it('lists no two rows with the same label on the empty list', () => {
    const sections = buildCommandList({
      query: '',
      entries: entriesOf(),
      scopeVerbs: [],
      scopeTitle: null,
      scopeKey: null,
      parentVerbs: [],
      parentTitle: null,
      frecency: EMPTY_FRECENCY,
      now: 0,
    });
    const labels = sections.flatMap((section) => section.rows.map((row) => row.item.label));
    const repeated = labels.filter((label, index) => labels.indexOf(label) !== index);

    expect(labels.length).toBeGreaterThan(5);
    expect(repeated).toEqual([]);
  });
});
