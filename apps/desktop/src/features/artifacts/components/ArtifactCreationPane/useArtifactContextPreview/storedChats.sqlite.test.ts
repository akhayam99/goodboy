// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { insertAgent, insertSession, insertTurnEvent, insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { useArtifactContextPreview } from '.';

const AT = brandId<IsoDateTime>({ value: '2026-12-26T10:00:00.000Z' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION = aSession({
  id: brandId<SessionId>({ value: 'session-ledger' }),
  workspaceId: WORKSPACE_ID,
  goal: 'Settle the ledger',
});
const AGENT = anAgent({
  id: brandId<AgentId>({ value: 'agent-ledger' }),
  sessionId: SESSION.id,
  name: 'Scout',
  kind: 'scout',
  status: 'completed',
  startedAt: AT,
});

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({});
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' }),
  });
  await insertSession(db, SESSION);
  await insertAgent(db, AGENT);
  await insertTurnEvent(db, {
    id: 'event-found',
    sessionId: SESSION.id,
    agentId: AGENT.id,
    event: {
      kind: 'assistant_text',
      runId: brandId<ProviderRunId>({ value: 'run-found' }),
      delta: 'The rounding drift starts in postCredit.',
      at: AT,
    },
  });
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    sessions: [SESSION],
    sessionPhaseRuns: { [SESSION.id]: [AGENT] },
    transcripts: {},
  });
});

afterEach(cleanup);

describe('useArtifactContextPreview with a chat nobody opened', () => {
  it.each(['report', 'wireframe'] as const)(
    'reads it from the database and counts the sections of a %s',
    async (kind) => {
      const { result } = renderHook(() =>
        useArtifactContextPreview({
          sessionId: SESSION.id,
          kind,
          basedOn: { kind: 'session' },
          choice: kind === 'report' ? 'session-summary' : 'low',
          secondChoice: 'both',
          attachments: [],
          mountIds: [],
        }),
      );

      await waitFor(() => expect(result.current.status).toBe('ready'));

      expect(result.current.inventory).toHaveLength(10);
      expect(result.current.inventory.find((row) => row.id === 'agents')?.summary).toContain(
        '1 of 1 agents',
      );
    },
  );
});
