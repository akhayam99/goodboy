vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type Agent,
  type AgentId,
  type ArtifactComment,
  type ArtifactId,
  type IsoDateTime,
  type TurnEvent,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { aPlan, aStoredPlan, PLAN_FIXTURE_SESSION } from '../../../test/planFixtures';
import type { PlanInputStep } from '../plan';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';

const AT = brandId<IsoDateTime>({ value: '2026-12-16T09:00:00.000Z' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-reviewer' });
const session = aSession({ id: PLAN_FIXTURE_SESSION, goal: 'Retry webhooks' });
const plan = aPlan();

const REVIEWER: Agent = {
  id: AGENT_ID,
  sessionId: session.id,
  ordinal: 0,
  name: 'Reviewer',
  status: 'completed',
};

const REPLY: ReadonlyArray<TurnEvent> = [
  {
    kind: 'assistant_text',
    runId: brandId<TurnEvent['runId']>({ value: 'turn-1' }),
    at: AT,
    delta: 'The guard runs before the transaction opens.',
  },
];

type DraftParams = {
  readonly id: string;
};

const draftOf = ({ id }: DraftParams): ArtifactComment => ({
  id,
  sessionId: session.id,
  artifactId: brandId<ArtifactId>({ value: plan.id }),
  revision: 1,
  anchor: { kind: 'part', index: 0, title: 'Guard' },
  body: 'Check the retry window',
  status: 'draft',
  sentTurnId: null,
  createdAt: AT,
  updatedAt: AT,
});

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let removed: string[];

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  removed = [];
  store.setState({
    sessions: [session],
    currentSessionId: session.id,
    sessionPhaseRuns: { [session.id]: [REVIEWER] },
    transcripts: { [AGENT_ID]: REPLY },
    agentDraft: { [AGENT_ID]: '' },
    sessionPlans: { [session.id]: [plan] },
    sessionArtifacts: { [session.id]: [aStoredPlan({}, plan)] },
    artifactComments: { [session.id]: [draftOf({ id: 'c-1' }), draftOf({ id: 'c-2' })] },
    removeArtifactComment: async ({ commentId }) => {
      removed.push(commentId);
      return true;
    },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

describe('message.quote and message.openAgent', () => {
  it("quotes the named agent's last reply into its draft", async () => {
    const step = await runStep({ step: { commandId: 'message.quote', args: { agent: AGENT_ID } } });

    expect(step?.status).toBe('done');
    expect(store.getState().agentDraft[AGENT_ID]).toBe(
      '> The guard runs before the transaction opens.\n\n',
    );
  });

  it('opens the named agent', async () => {
    const navigate = vi.fn();
    store.setState({ navigate });

    await runStep({ step: { commandId: 'message.openAgent', args: { agent: AGENT_ID } } });

    expect(navigate).toHaveBeenCalledTimes(1);
  });
});

describe('newForm.report', () => {
  it('opens the report form for the named session', async () => {
    const opened = vi.fn();
    store.setState({ openArtifactCreation: opened });

    await runStep({ step: { commandId: 'newForm.report', args: { session: session.id } } });

    expect(opened).toHaveBeenCalledWith({
      sessionId: session.id,
      kind: 'report',
      workflowRunId: null,
    });
  });
});

describe('planComments.discard', () => {
  const discard: PlanInputStep = {
    commandId: 'planComments.discard',
    args: { artifact: plan.id },
  };

  it('is confirm', () => {
    const command = commandMap.find((candidate) => candidate.id === 'planComments.discard');

    expect(command === undefined ? null : riskOf({ command })).toBe('confirm');
  });

  it('asks first, removes nothing before yes, then removes the drafts of the named plan', async () => {
    const step = await runStep({ step: discard });

    expect(step?.pending?.kind).toBe('confirm');
    expect(removed).toEqual([]);

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(removed.sort()).toEqual(['c-1', 'c-2']);
  });

  it('removes nothing when cancelled', async () => {
    await runStep({ step: discard });

    await store.getState().cancelPlan({ planId: planId() });

    expect(removed).toEqual([]);
  });

  it('refuses when a draft was added after the card', async () => {
    await runStep({ step: discard });
    store.setState({
      artifactComments: {
        [session.id]: [draftOf({ id: 'c-1' }), draftOf({ id: 'c-2' }), draftOf({ id: 'c-3' })],
      },
    });

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(removed).toEqual([]);
  });
});
