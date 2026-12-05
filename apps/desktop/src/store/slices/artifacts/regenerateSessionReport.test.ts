import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type ReportArtifact,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import {
  assistantTurnStream,
  buildStoryAgent,
  buildStoryReportArtifact,
  buildStorySession,
  buildStoryWorkspace,
  connectedAnthropicState,
  resetStorySpies,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  type StoryStore,
} from '../../storyHarness';

type ArtifactStore = {
  rows: Array<ReportArtifact>;
};

const artifactStore: ArtifactStore = vi.hoisted(() => ({ rows: [] }));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../features/budget/budget', async () =>
  (await import('../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../features/workflows/workflows', async () =>
  (await import('../../storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../storyHarness')).repoModuleMock(),
);
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../storyHarness')).plansModuleMock(),
);
vi.mock('../../../features/artifacts/artifacts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../features/artifacts/artifacts')>();
  return {
    ...actual,
    listArtifactsForSession: vi.fn(async () => artifactStore.rows),
  };
});

const NOW = brandId<IsoDateTime>({ value: '2026-09-27T00:00:00.000Z' });
const SESSION_ID = brandId<SessionId>({ value: 'session-report' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-report' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-report' });

const REPORT = buildStoryReportArtifact({ sessionId: SESSION_ID, agentId: AGENT_ID });

const REWRITTEN = 'The shorter report is in the new version.';

let useAppStore: StoryStore;
let row: Agent;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type ReplyParams = {
  readonly isLanding: boolean;
};

const replyWith = ({ isLanding }: ReplyParams): void => {
  storySpies.runTurn.mockImplementation(() => {
    if (isLanding) {
      artifactStore.rows = [{ ...REPORT, revision: 2, sourceText: 'Settle ran clean.' }];
    }
    return assistantTurnStream(REWRITTEN)();
  });
};

const sentText = (): string => JSON.stringify(storySpies.runTurn.mock.calls[0] ?? []);

describe('regenerate a session report in place', () => {
  beforeEach(() => {
    resetStorySpies();
    artifactStore.rows = [REPORT];
    row = buildStoryAgent({ id: AGENT_ID, sessionId: SESSION_ID, name: 'weekly', kind: 'report' });
    storySpies.invokeAgentList.mockImplementation(async () => [row]);
    useAppStore.setState({
      sessions: [
        buildStorySession({
          id: SESSION_ID,
          workspaceId: WORKSPACE_ID,
          goal: 'weekly report',
          state: { kind: 'idle', lastActivityAt: NOW },
        }),
      ],
      projects: [],
      sessionPhaseRuns: { [SESSION_ID]: [row] },
      sessionArtifacts: { [SESSION_ID]: [] },
      transcripts: {},
      selectedAgentId: { [SESSION_ID]: AGENT_ID },
      agentKindOverride: { [AGENT_ID]: 'report' },
      notifications: [],
      notificationCounts: [],
      workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID, name: 'ws', slug: 'ws' })],
      ...connectedAnthropicState(),
    });
  });

  it('asks the same agent for a new version with the hint and the stored report, no kickoff needed', async () => {
    replyWith({ isLanding: true });

    const outcome = await useAppStore
      .getState()
      .regenerateSessionReport({ sessionId: SESSION_ID, artifact: REPORT, hint: 'Shorter' });

    expect(outcome).toEqual({ kind: 'done', fromRevision: 1, toRevision: 2 });
    expect(sentText()).toContain('Shorter');
    expect(sentText()).toContain('The settle job ran clean in payments-api.');
    expect(useAppStore.getState().sessionArtifacts[SESSION_ID]?.[0]?.revision).toBe(2);
  });

  it('leaves the report alone and says so when the agent sends no new version', async () => {
    replyWith({ isLanding: false });

    const outcome = await useAppStore
      .getState()
      .regenerateSessionReport({ sessionId: SESSION_ID, artifact: REPORT, hint: '' });

    expect(outcome).toEqual({ kind: 'failed', message: 'The agent did not send a new report.' });
    expect(useAppStore.getState().sessionArtifacts[SESSION_ID]?.[0]?.revision).toBe(1);
  });

  it('drops a second regenerate that started from a version someone else already replaced', async () => {
    artifactStore.rows = [{ ...REPORT, revision: 2 }];
    replyWith({ isLanding: true });

    const outcome = await useAppStore
      .getState()
      .regenerateSessionReport({ sessionId: SESSION_ID, artifact: REPORT, hint: 'Shorter' });

    expect(outcome).toEqual({ kind: 'dropped' });
    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });
});
