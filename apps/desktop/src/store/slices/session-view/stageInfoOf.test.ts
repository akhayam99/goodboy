// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { aWorkflowRun, anAgent } from '@goodboy/types/testing';
import {
  brandId,
  type AgentId,
  type ProviderRunId,
  type TurnState,
  type IntegrationDraft,
  type IntegrationDraftId,
  type Session,
  type SessionId,
  type WorkflowRun,
  type WorkflowRunId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import {
  at,
  mergedGithub,
  openQuestionFor,
  runningState,
  harborline,
  seedColumn,
  sessionOf,
} from '../../../features/workspace/testing/sessionColumn';
import { aView, FIXTURE_ROOT } from '../../../features/auto/testing/autoViewFixtures';
import { aPlan, aStoredPlan } from '../../../test/planFixtures';
import { stageInfoOf } from './stageInfoOf';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const held = (id: string): WorkflowRun =>
  aWorkflowRun({
    id: id as WorkflowRunId,
    orchestrationStop: { kind: 'plan-approval', message: 'The plan is ready.' },
  });

const seeded = ({ session }: { readonly session: Session }): Session => {
  seedColumn({
    store: useAppStore,
    sessions: [session],
    currentSessionId: session.id as SessionId,
  });
  return session;
};

const infoOf = (session: Session) => stageInfoOf(useAppStore.getState(), session);

describe('stageInfoOf and a plan that waits for approval', () => {
  it('does not count a run that was archived or one stopped for another reason', () => {
    const archived = aWorkflowRun({
      id: 'run-archived' as WorkflowRunId,
      orchestrationStop: { kind: 'plan-approval', message: 'The plan is ready.' },
      discardedAt: at('2026-10-06T08:00:00.000Z'),
    });
    const paused = aWorkflowRun({
      id: 'run-paused' as WorkflowRunId,
      orchestrationStop: { kind: 'paused', message: 'Paused.' },
    });
    const session = seeded({
      session: { ...sessionOf({ goal: 'Retry webhooks' }), workflowRuns: [archived, paused] },
    });

    expect(infoOf(session).attention).toBeNull();
  });
});
describe('stageInfoOf and the waits the registry lifts', () => {
  it('lifts a Slack reply that waits under Ask first, and drops it once sent', () => {
    const session = seeded({ session: sessionOf({ goal: 'Answer the Acme thread' }) });
    const draft = (status: IntegrationDraft['status']): IntegrationDraft => ({
      id: brandId<IntegrationDraftId>({ value: 'draft-1' }),
      workspaceId: harborline.id,
      sessionId: session.id,
      provider: 'slack',
      verb: 'reply',
      target: {},
      body: 'On it.',
      status,
      createdAt: at('2026-10-06T09:00:00.000Z'),
      updatedAt: at('2026-10-06T09:00:00.000Z'),
      decidedAt: null,
    });

    useAppStore.setState({ sessionSlackDrafts: { [session.id]: [draft('pending')] } });
    expect(infoOf(session)).toMatchObject({
      stage: 'attention',
      attention: 'slack-reply-waiting',
      attentionSince: Date.parse('2026-10-06T09:00:00.000Z'),
    });

    useAppStore.setState({ sessionSlackDrafts: { [session.id]: [draft('sent')] } });
    expect(infoOf(session).attention).toBeNull();
  });

  it('puts the question that waited longest first, with the time it was asked', () => {
    const session = seeded({ session: sessionOf({ goal: 'Retry webhooks' }) });
    useAppStore.setState({
      sessionOpenQuestions: {
        [session.id]: [openQuestionFor({ sessionId: session.id })],
      },
    });

    expect(infoOf(session)).toMatchObject({
      attention: 'open-question',
      attentionSince: Date.parse('2026-10-05T09:00:00.000Z'),
    });
  });
});

describe('stageInfoOf and a suggestion put away with Not now', () => {
  const failingChecks = (session: Session) => {
    const github = mergedGithub();
    useAppStore.setState({
      sessionGithub: {
        [session.id]: {
          ...github,
          pr:
            github.pr === null
              ? null
              : { ...github.pr, number: 318, state: 'open', checks: 'failure' },
        },
      },
    });
  };

  it('keeps failing checks in needs you until Fix failing checks is put away', () => {
    const session = seeded({ session: sessionOf({ goal: 'Retry webhooks' }) });
    failingChecks(session);

    expect(infoOf(session)).toMatchObject({ stage: 'attention', attention: 'ci-failed' });
  });

  it('moves the session to in review while the deferral holds, and back when it ends', () => {
    const session = seeded({ session: sessionOf({ goal: 'Retry webhooks' }) });
    failingChecks(session);
    const id = session.id;

    useAppStore.getState().setSessionDismissedNextSteps({
      sessionId: id,
      fingerprints: new Set(['fix-checks:mount-1:318']),
    });
    expect(infoOf(session)).toMatchObject({ stage: 'review', attention: null });

    useAppStore.getState().setSessionDismissedNextSteps({ sessionId: id, fingerprints: new Set() });
    expect(infoOf(session)).toMatchObject({ stage: 'attention', attention: 'ci-failed' });
  });

  it('does not defer a question, whatever was put away', () => {
    const session = seeded({ session: sessionOf({ goal: 'Retry webhooks' }) });
    failingChecks(session);
    const id = session.id;
    useAppStore.setState({
      sessionOpenQuestions: { [session.id]: [openQuestionFor({ sessionId: id })] },
    });
    useAppStore.getState().setSessionDismissedNextSteps({
      sessionId: id,
      fingerprints: new Set(['fix-checks:mount-1:318', `answer-questions:${id}:1`]),
    });

    expect(infoOf(session)).toMatchObject({ stage: 'attention', attention: 'open-question' });
  });
});

describe('stageInfoOf and work that never opens a pull request', () => {
  const FINISHED_AT = '2026-10-07T09:00:00.000Z';

  type SettledParams = {
    readonly kind: string;
    readonly isViewed?: boolean;
  };

  const settled = ({ kind, isViewed = true }: SettledParams): Session => {
    const session = seeded({ session: sessionOf({ goal: 'Where do retries live' }) });
    useAppStore.setState({
      sessionBranches: { [session.id]: '' },
      sessionPhaseRuns: {
        [session.id]: [
          anAgent({
            sessionId: brandId<SessionId>({ value: session.id }),
            kind,
            status: 'completed',
            lastFinishedAt: at(FINISHED_AT),
            ...(isViewed && { lastViewedAt: at('2026-10-07T09:05:00.000Z') }),
          }),
        ],
      },
    });
    return session;
  };

  it('reads a Scout answer with no mount as done, answered', () => {
    expect(infoOf(settled({ kind: 'scout' }))).toMatchObject({
      stage: 'done',
      reason: 'answered',
      attention: null,
    });
  });

  it('keeps the answer in needs you until it is read, then done', () => {
    const session = settled({ kind: 'scout', isViewed: false });

    expect(infoOf(session)).toMatchObject({ stage: 'attention', attention: 'unread-reply' });

    useAppStore.setState({
      sessionPhaseRuns: {
        [session.id]: (useAppStore.getState().sessionPhaseRuns[session.id] ?? []).map((agent) => ({
          ...agent,
          lastViewedAt: at('2026-10-07T09:05:00.000Z'),
        })),
      },
    });

    expect(infoOf(session)).toMatchObject({ stage: 'done', reason: 'answered' });
  });

  it('reads the plan or the report the agent left in the reason', () => {
    const session = settled({ kind: 'planner' });
    useAppStore.setState({
      sessionArtifacts: {
        [session.id]: [
          JSON.parse(JSON.stringify({ kind: 'plan', status: 'active', metadata: {} })),
        ],
      },
    });

    expect(infoOf(session)).toMatchObject({ stage: 'done', reason: 'plan ready' });

    useAppStore.setState({
      sessionArtifacts: {
        [session.id]: [
          JSON.parse(JSON.stringify({ kind: 'report', status: 'active', metadata: {} })),
        ],
      },
    });

    expect(infoOf(session)).toMatchObject({ stage: 'done', reason: 'report ready' });
  });

  it('reopens to running when the person writes again and an agent works', () => {
    const session = settled({ kind: 'scout' });
    useAppStore.setState({
      agentTurnState: {
        [useAppStore.getState().sessionPhaseRuns[session.id]?.[0]?.id ?? '']: runningState(),
      },
    });

    expect(infoOf(session)).toMatchObject({ stage: 'running', runningCount: 1 });
  });

  it('leaves a writer on a mounted project to its pull request', () => {
    const session = settled({ kind: 'implementer' });
    useAppStore.setState({ sessionBranches: { [session.id]: 'hl/retry-limits' } });

    expect(infoOf(session)).toMatchObject({ stage: 'building' });
  });
});

describe('stageInfoOf and a plan the planner is revising', () => {
  const PLANNER = brandId<AgentId>({ value: 'agent-planner-revising' });
  const REVISING_RUN = brandId<ProviderRunId>({ value: 'run-revision-2' });

  type SeedParams = {
    readonly session: Session;
    readonly turn: TurnState | undefined;
  };

  const seedPlanner = ({ session, turn }: SeedParams): void => {
    const sessionId = brandId<SessionId>({ value: session.id });
    const plan = aPlan({ sessionId, agentId: PLANNER });
    useAppStore.setState({
      sessionPhaseRuns: {
        [session.id]: [
          anAgent({
            id: PLANNER,
            sessionId,
            kind: 'planner',
            status: turn === undefined ? 'completed' : 'running',
            workflowRunId: brandId<WorkflowRunId>({ value: 'run-held' }),
          }),
        ],
      },
      sessionPlans: { [session.id]: [plan] },
      sessionArtifacts: {
        [session.id]: [aStoredPlan({ sessionId, agentId: PLANNER, revision: 1 }, plan)],
      },
      agentTurnState: turn === undefined ? {} : { [PLANNER]: turn },
    });
  };

  it('does not ask for a review while the planner is working again', () => {
    const session = seeded({
      session: { ...sessionOf({ goal: 'Retry webhooks' }), workflowRuns: [held('run-held')] },
    });
    seedPlanner({
      session,
      turn: { kind: 'running', runId: REVISING_RUN, startedAt: at('2026-10-06T09:00:00.000Z') },
    });

    expect(infoOf(session).attention).not.toBe('plan-approval');
  });
});

describe('stageInfoOf and a Lead that waits for its agents', () => {
  const leadSeeded = ({ phase }: { readonly phase: 'waiting' | 'done' }): Session => {
    const session = seeded({ session: sessionOf({ goal: 'Retry webhooks' }) });
    const root = anAgent({
      id: FIXTURE_ROOT,
      sessionId: brandId<SessionId>({ value: session.id }),
      kind: 'auto',
      status: 'completed',
    });
    useAppStore.setState({
      sessionBranches: { [session.id]: 'hl/retry-limits' },
      sessionPhaseRuns: { [session.id]: [root] },
      agentTurnState: {},
      autoTreeViews: { [session.id]: [aView({ phase })] },
    });
    return session;
  };

  it('reads running while the tree waits and no turn is live', () => {
    const session = leadSeeded({ phase: 'waiting' });

    expect(infoOf(session)).toMatchObject({ stage: 'running', isRunning: true });
  });

  it('does not read running once the tree is done', () => {
    const session = leadSeeded({ phase: 'done' });

    expect(infoOf(session).stage).not.toBe('running');
  });
});
