// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type AgentId, type SessionId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useFixNow } from '.';

type StoredNote = {
  readonly body: string;
  readonly status: string;
};

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION_ID = brandId<SessionId>({ value: 'session-ledger-rounding' });
const PATH = 'src/ledger/rounding.ts';
const LINE = { side: 'new', lineNumber: 42 } as const;
const BODY = 'Round half to even';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  const workspace = buildStoryWorkspace({
    id: WORKSPACE_ID,
    name: 'Harborline',
    slug: 'harborline',
  });
  await insertWorkspace({ db, workspace });
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, 'Round the ledger', 'idle', 1, 1)",
    [SESSION_ID, WORKSPACE_ID],
  );
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: WORKSPACE_ID,
    setAgentConfig: async () => undefined,
  });
});

afterEach(cleanup);

const storedNotes = (): Promise<ReadonlyArray<StoredNote>> =>
  rowsOf<StoredNote>({ sql: 'SELECT body, status FROM diff_comments' });

describe('Fix now', () => {
  it('saves the comment, then starts one fix for that comment alone', async () => {
    const spawnAgent = vi.fn(async (..._args: ReadonlyArray<unknown>) =>
      brandId<AgentId>({ value: 'agent-fix' }),
    );
    useAppStore.setState({ spawnAgent });
    await useAppStore.getState().addDiffComment(SESSION_ID, PATH, 'An older comment', LINE);
    const { result } = renderHook(() => useFixNow({ sessionId: SESSION_ID }));

    await act(() => result.current.fixNow(PATH, LINE, BODY));

    expect((await storedNotes()).map((note) => note.body)).toEqual(['An older comment', BODY]);
    expect(spawnAgent).toHaveBeenCalledTimes(1);
    const sent = JSON.stringify(spawnAgent.mock.calls[0]);
    expect(sent).toContain(BODY);
    expect(sent).not.toContain('An older comment');
    expect(result.current.startErrors).toEqual({});
  });

  it('keeps the comment open, with the reason, when only the start fails', async () => {
    useAppStore.setState({
      spawnAgent: async () => {
        throw new Error('No agent is set up');
      },
    });
    const { result } = renderHook(() => useFixNow({ sessionId: SESSION_ID }));

    await act(() => result.current.fixNow(PATH, LINE, BODY));

    expect(await storedNotes()).toEqual([{ body: BODY, status: 'open' }]);
    expect(Object.values(result.current.startErrors)).toEqual([
      "The comment is saved, but the fix didn't start. No agent is set up",
    ]);
  });

  it('rejects when the comment itself was not saved, and starts nothing', async () => {
    const spawnAgent = vi.fn(async () => brandId<AgentId>({ value: 'agent-fix' }));
    useAppStore.setState({
      spawnAgent,
      addDiffComment: async () => {
        throw new Error('The database is locked');
      },
    });
    const { result } = renderHook(() => useFixNow({ sessionId: SESSION_ID }));

    await expect(result.current.fixNow(PATH, LINE, BODY)).rejects.toThrow('The database is locked');

    expect(await storedNotes()).toEqual([]);
    expect(spawnAgent).not.toHaveBeenCalled();
  });
});
