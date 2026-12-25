// @vitest-environment node

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aWorkflowRun, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryAgent,
  buildStorySession,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../storyHarness';

type State = ReturnType<StoryStore['getState']>;

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEAD = brandId<AgentId>({ value: 'agent-lead' });
const DELEGATE = brandId<AgentId>({ value: 'agent-delegate' });
const QUESTION = brandId<OpenQuestionId>({ value: 'oq-runner' });

let useAppStore: StoryStore;
let spawnAgent: ReturnType<typeof vi.fn<State['spawnAgent']>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const questionFrom = (askerId: AgentId): OpenQuestion => ({
  id: QUESTION,
  sessionId: SESSION_ID,
  text: 'Which test runner does ledger-core use?',
  suggestedAnswers: [],
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdByAgentId: askerId,
  createdAt: brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' }),
});

type SeedParams = {
  readonly level: number;
  readonly agents: ReadonlyArray<Agent>;
  readonly askerId?: AgentId;
};

const seed = ({ level, agents, askerId = LEAD }: SeedParams) => {
  const session = buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID });
  storySpies.getSessionById.mockResolvedValue(session);
  storySpies.getWorkspaceById.mockResolvedValue(aWorkspace({ id: session.workspaceId }));
  storySpies.getWorkspaceValue.mockResolvedValue(
    JSON.stringify({ defaultLevel: 3, sessions: { [SESSION_ID]: level } }),
  );
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: { [SESSION_ID]: agents },
    sessionOpenQuestions: { [SESSION_ID]: [questionFrom(askerId)] },
  });
};

const lead = (): Agent => buildStoryAgent({ id: LEAD, sessionId: SESSION_ID, name: 'Lead' });

const kickoffOf = (): string => String(spawnAgent.mock.calls[0]?.[1]?.initialPrompt ?? '');

beforeEach(async () => {
  await resetStoryStore();
  spawnAgent = vi.fn<State['spawnAgent']>(async () => DELEGATE);
  useAppStore.setState({ spawnAgent });
});

describe('a doubt goes first to an agent that knows the product', () => {
  it('stays with you at level 2', async () => {
    seed({ level: 2, agents: [lead()] });

    const outcomes = await useAppStore.getState().delegateDoubts({ sessionId: SESSION_ID });

    expect(outcomes).toEqual([]);
    expect(spawnAgent).not.toHaveBeenCalled();
  });

  it('goes to a reading agent at level 3, which may still ask you', async () => {
    seed({ level: 3, agents: [lead()] });

    const outcomes = await useAppStore.getState().delegateDoubts({ sessionId: SESSION_ID });

    expect(outcomes).toEqual([{ questionId: QUESTION, agentId: DELEGATE, kind: 'spawned' }]);
    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({
      kindOverride: 'scout',
      sourceKind: 'open_question',
      sourceThreadId: QUESTION,
      parentAgentId: LEAD,
    });
    expect(kickoffOf()).toContain('Know the product first');
    expect(kickoffOf()).toContain('<<ctx-question>>');
  });

  it('keeps the question open and says why when its level cannot be read', async () => {
    seed({ level: 3, agents: [lead()] });
    storySpies.getWorkspaceValue.mockRejectedValue(new Error('disk unavailable'));

    const outcomes = await useAppStore.getState().delegateDoubts({ sessionId: SESSION_ID });

    expect(outcomes).toEqual([]);
    expect(spawnAgent).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(useAppStore.getState().notifications.map((note) => note.title)).toContain(
        "Couldn't hand this question to an agent",
      ),
    );
  });

  it('never reaches you at level 5: the agent may not ask the user', async () => {
    seed({ level: 5, agents: [lead()] });

    await useAppStore.getState().delegateDoubts({ sessionId: SESSION_ID });

    expect(spawnAgent).toHaveBeenCalledTimes(1);
    expect(kickoffOf()).toContain('Never ask the user');
    expect(kickoffOf()).not.toContain('<<ctx-question>>');
  });

  it("reads a workflow step's level from its run, not from the session", async () => {
    const run = aWorkflowRun({ autoRun: false });
    const step = buildStoryAgent({
      id: brandId<AgentId>({ value: 'agent-step' }),
      sessionId: SESSION_ID,
      workflowRunId: run.id,
    });
    seed({ level: 5, agents: [step], askerId: step.id });
    useAppStore.setState({
      sessions: [
        buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID, workflowRuns: [run] }),
      ],
    });

    await useAppStore.getState().delegateDoubts({ sessionId: SESSION_ID });

    expect(spawnAgent).not.toHaveBeenCalled();
  });

  it('asks you once the agent could not answer, and never hands it over twice', async () => {
    const failed = buildStoryAgent({
      id: DELEGATE,
      sessionId: SESSION_ID,
      status: 'failed',
      sourceKind: 'open_question',
      sourceThreadId: QUESTION,
    });
    seed({ level: 4, agents: [lead(), failed] });

    await useAppStore.getState().delegateDoubts({ sessionId: SESSION_ID });

    expect(spawnAgent).not.toHaveBeenCalled();
  });

  it('never hands on a question the answering agent asked you', async () => {
    const delegate = buildStoryAgent({
      id: DELEGATE,
      sessionId: SESSION_ID,
      status: 'running',
      sourceKind: 'open_question',
      sourceThreadId: 'oq-earlier',
    });
    seed({ level: 3, agents: [lead(), delegate], askerId: DELEGATE });

    await useAppStore.getState().delegateDoubts({ sessionId: SESSION_ID });

    expect(spawnAgent).not.toHaveBeenCalled();
  });
});
