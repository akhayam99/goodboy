// @vitest-environment node

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { leadEvalStatusOf } from '@goodboy/core/auto/lead-eval';
import { insertAgent } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { askBatchOf } from '../../../features/permissions/askBatchOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../storyHarness';
import { createRealAutoPorts } from './createRealAutoPorts';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const SCOUT = brandId<AgentId>({ value: 'agent-scout-web-app' });
const RUN = brandId<ProviderRunId>({ value: 'run-scout-1' });
const AT = brandId<IsoDateTime>({ value: '2026-12-18T10:00:00.000Z' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  const now = Date.now();
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    ['workspace-harborline', 'Harborline', 'harborline', now, now],
  );
  await db.execute(
    'INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [SESSION, 'workspace-harborline', 'Fix the refund total', 'idle', now, now],
  );
  await insertAgent(db, {
    id: SCOUT,
    sessionId: SESSION,
    ordinal: 0,
    name: 'Scout',
    status: 'running',
    kind: 'auto',
  });
});

describe('a read outside the mounts, asked by a scout that then settles', () => {
  it('is granted or answered by one card, never denied with nobody asked', async () => {
    const ports = createRealAutoPorts({
      db: storySqlite(),
      getState: () => useAppStore.getState(),
      sendTurn: vi.fn(),
      cancelTurnConfirmed: vi.fn(),
      loadSessionMounts: vi.fn(),
      refreshAgents: vi.fn(),
      refreshSessionArtifacts: vi.fn(),
      lookupDeliveryRun: vi.fn(),
      worktreeSnapshot: vi.fn(),
      worktreeDiffRange: vi.fn(),
      worktreeDiffFromMergeBase: vi.fn(),
      worktreeCommitRange: vi.fn(),
      repoDefaultBaseBranch: vi.fn(),
      worktreeStatus: vi.fn(),
      worktreeRemoteHead: vi.fn(),
      listLiveRunIds: vi.fn(),
      isPlanApprovalRequired: () => true,
      sleep: vi.fn(),
      nowMs: () => 0,
      newId: () => 'id-1',
    });
    useAppStore.getState().appendTurnEvent(SCOUT, SESSION, {
      kind: 'permission_request',
      runId: RUN,
      toolUseId: 'toolu-outside-read',
      toolName: 'Read',
      input: { file_path: '/work/payments-api/src/refunds/total.ts' },
      at: AT,
    });
    expect(
      askBatchOf({ events: useAppStore.getState().transcripts[SCOUT] ?? [] }).open,
    ).toHaveLength(1);

    ports.retireAsks({ sessionId: SESSION, agentId: SCOUT });

    const events = useAppStore.getState().transcripts[SCOUT] ?? [];
    const decision = events
      .filter(
        (event) => event.kind === 'permission_decision' && event.toolUseId === 'toolu-outside-read',
      )
      .at(-1);
    const failures: string[] = [];
    if (
      decision === undefined ||
      (decision.kind === 'permission_decision' &&
        decision.decision === 'deny' &&
        decision.decidedBy === 'engine')
    ) {
      failures.push('the read outside the mounts is denied at settle with no grant and no card');
    }
    const status = leadEvalStatusOf({ tag: 'v4-n1', failures });

    expect(status === 'expected-fail', 'outside-read passes now: remove its v4-n1 tag').toBe(true);
  });
});
