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

import { beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import * as goodboyDb from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type ArtifactId,
  type AutoTreeId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type ProviderRunId,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import {
  aPlanRow,
  aTree,
  aView,
  FIXTURE_ROOT,
  FIXTURE_SESSION,
} from '../../auto/testing/autoViewFixtures';
import { registerTreeStopPort } from '../../auto/treeStopPort';
import { bumpSendSequence } from '../../companion/actions/sendSequence';
import type { PlanInputStep } from '../plan';
import { modelEntries } from '../resolve/entries/modelEntries';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { SEEN_CHANGED } from './seenChanged';
import { turnsStateOf } from '../../voice/turnsStateOf';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const AT = brandId<IsoDateTime>({ value: '2026-12-15T10:00:00.000Z' });
const RUN = brandId<ProviderRunId>({ value: 'run-1' });
const AGENT = brandId<AgentId>({ value: 'agent-reviewer' });
const LIVE_ROOT = brandId<AgentId>({ value: 'agent-auto-live' });
const QUESTION = brandId<OpenQuestionId>({ value: 'question-1' });
const session = aSession({ id: FIXTURE_SESSION, goal: 'Retry webhooks without double credit' });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    sessions: [session],
    currentSessionId: session.id,
    autoTreeViews: { [session.id]: [aView()] },
    sessionPhaseRuns: { [session.id]: [anAgent({ id: AGENT, sessionId: session.id })] },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const livePlanId = (): string => store.getState().voicePlan?.id ?? '';

const confirm = async (): Promise<void> => {
  await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });
};

const cancel = async (): Promise<void> => {
  await store.getState().cancelPlan({ planId: livePlanId() });
};

const byId = ({ id }: { readonly id: string }): AnyVoiceCommand => {
  const found = commandMap.find((command) => command.id === id);
  if (found === undefined) {
    throw new Error(`missing ${id}`);
  }
  return found;
};

const okTurn = () =>
  vi.fn(async (params: { readonly onStarted?: () => void }) => {
    params.onStarted?.();
    return { blockedOverBudget: false };
  });

const twoTrees = () => {
  const finished = aView({ phase: 'finished' });
  const live = aView();
  return [
    finished,
    {
      ...live,
      tree: {
        ...aTree(),
        id: brandId<AutoTreeId>({ value: 'tree-live' }),
        rootAgentId: LIVE_ROOT,
        updatedAt: finished.tree.updatedAt + 1,
      },
    },
  ];
};

describe('every confirm command of the Lead and its agents is confirm', () => {
  it.each([
    'lead.send',
    'lead.answer',
    'lead.allow',
    'lead.raiseBudget',
    'plan.approve',
    'plan.requestChanges',
    'agent.message',
    'agent.delete',
  ])('%s', (id) => {
    expect(riskOf({ command: byId({ id }) })).toBe('confirm');
  });
});

describe('lead.send', () => {
  it('shows the text, sends nothing before the yes, then sends to the Lead of that session only', async () => {
    const sendTurn = okTurn();
    store.setState({ sendTurn });

    await runStep({
      step: {
        commandId: 'lead.send',
        args: { session: session.id, text: ' update the changelog ' },
      },
    });

    expect(sendTurn).not.toHaveBeenCalled();
    const pending = store.getState().voicePlan?.steps[0]?.pending;
    expect(pending?.kind === 'confirm' ? pending.text : '').toBe(
      'Send to the Lead of Retry webhooks without double credit: update the changelog',
    );

    await confirm();

    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: session.id,
        agentId: FIXTURE_ROOT,
        content: 'update the changelog',
      }),
    );
  });

  it('a cancel sends nothing', async () => {
    const sendTurn = okTurn();
    store.setState({ sendTurn });
    await runStep({ step: { commandId: 'lead.send', args: { session: session.id, text: 'go' } } });

    await cancel();

    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('refuses the yes when another surface sent to the Lead after the card', async () => {
    const sendTurn = okTurn();
    store.setState({ sendTurn });
    await runStep({ step: { commandId: 'lead.send', args: { session: session.id, text: 'go' } } });

    bumpSendSequence({ agentId: FIXTURE_ROOT });
    await confirm();

    expect(sendTurn).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });

  it('lead-13 asks which Lead when two are live, and never picks the first tree', async () => {
    const sendTurn = okTurn();
    const live = twoTrees()[1];
    store.setState({
      sendTurn,
      autoTreeViews: { [session.id]: live === undefined ? [] : [aView(), live] },
    });

    const step = await runStep({
      step: { commandId: 'lead.send', args: { session: session.id, text: 'wait for CI' } },
    });

    expect(step?.pending?.kind).toBe('clarify');
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('names each live Lead by its own ask and its state in the question', async () => {
    const live = twoTrees()[1];
    const backfill =
      live === undefined ? [] : [aView({ rootAsk: 'Drop the old webhook table' }), live];
    const withAsk = backfill.map((view, index) =>
      index === 1 ? { ...view, rootAsk: 'Add the retry guard\nthen run the suite' } : view,
    );
    store.setState({ autoTreeViews: { [session.id]: withAsk } });

    const asked = await runStep({
      step: { commandId: 'lead.stop', args: { session: session.id } },
    });

    expect(
      asked?.pending?.kind === 'clarify' ? asked.pending.candidates.map((c) => c.label) : [],
    ).toEqual(expect.arrayContaining(['Drop the old webhook table', 'Add the retry guard']));
    expect(asked?.pending?.kind === 'clarify' ? asked.pending.candidates[0]?.detail : null).toMatch(
      /^working/,
    );
  });

  it('sends to the live Lead when the other one is finished, whatever the order', async () => {
    const sendTurn = okTurn();
    store.setState({ sendTurn, autoTreeViews: { [session.id]: twoTrees() } });

    await runStep({ step: { commandId: 'lead.send', args: { session: session.id, text: 'go' } } });
    await confirm();

    expect(sendTurn).toHaveBeenCalledWith(expect.objectContaining({ agentId: LIVE_ROOT }));
  });

  it('refuses a session with no Lead and an empty message', async () => {
    store.setState({ autoTreeViews: {} });
    const noLead = await runStep({
      step: { commandId: 'lead.send', args: { session: session.id, text: 'go on' } },
    });
    store.setState({ autoTreeViews: { [session.id]: [aView()] } });
    const empty = await runStep({
      step: { commandId: 'lead.send', args: { session: session.id, text: '  ' } },
    });

    expect(noLead?.reason).toBe('There is no Lead here.');
    expect(empty?.reason).toBe('The message is empty.');
  });
});

describe('lead.stop', () => {
  it('lead-10 resolves the live Lead of that session and stays act', async () => {
    store.setState({ autoTreeViews: { [session.id]: twoTrees() } });
    const step = await runStep({ step: { commandId: 'lead.stop', args: { session: session.id } } });

    expect(step?.resolved).toEqual({
      session: session.id,
      lead: LIVE_ROOT,
    });
    expect(riskOf({ command: byId({ id: 'lead.stop' }) })).toBe('act');
  });

  it('lead.stop then undo continues the live Lead of that session only', async () => {
    const continueStoppedAgent = vi.fn(async () => undefined);
    const stopTree = vi.fn(async () => {
      store.setState({
        agentTurnState: {},
        sessionPhaseRuns: {
          [session.id]: [
            anAgent({ id: AGENT, sessionId: session.id }),
            anAgent({ id: LIVE_ROOT, sessionId: session.id, status: 'stopped' }),
          ],
        },
      });
      return 'stopped' as const;
    });
    registerTreeStopPort({ port: stopTree });
    onTestFinished(() => registerTreeStopPort({ port: null }));
    store.setState({
      autoTreeViews: { [session.id]: twoTrees() },
      continueStoppedAgent,
      agentTurnState: { [LIVE_ROOT]: { kind: 'running', runId: RUN, startedAt: AT } },
    });
    const kit = voiceTestKit({ store, extra: commandMap });
    await store.getState().startPlan({
      utterance: 'ferma il Lead',
      ports: kit.ports,
      steps: [{ commandId: 'lead.stop', args: { session: session.id } }],
    });
    expect(stopTree).toHaveBeenCalledWith({
      treeId: twoTrees().find((view) => view.tree.rootAgentId === LIVE_ROOT)?.tree.id,
    });
    const entryId = voiceTurnListOf({ state: store.getState() })[0]?.id ?? '';

    const isUndone = await store.getState().undoHistoryEntry({ entryId, ports: kit.ports });

    expect(isUndone).toBe(true);
    expect(continueStoppedAgent).toHaveBeenCalledTimes(1);
    expect(continueStoppedAgent).toHaveBeenCalledWith({
      sessionId: session.id,
      agentId: LIVE_ROOT,
    });
  });
});

describe('lead.deny', () => {
  const seedAsk = (): void => {
    store.setState({
      transcripts: {
        [AGENT]: [
          {
            kind: 'permission_request',
            runId: RUN,
            toolUseId: 'tu-1',
            toolName: 'Bash',
            input: { command: 'pnpm test' },
            at: AT,
          },
        ],
      },
      agentTurnState: { [AGENT]: { kind: 'blocked', runId: RUN, blockedAt: AT } },
    });
  };

  it('lead-02 runs at once with no reason and needs no request id', async () => {
    const denyWithReason = vi.fn(async () => undefined);
    seedAsk();
    store.setState({ denyWithReason });

    const plain = await runStep({
      step: { commandId: 'lead.deny', args: { session: session.id } },
    });

    expect(plain?.status).toBe('done');
    expect(denyWithReason).toHaveBeenCalledWith(
      expect.objectContaining({ agentId: AGENT, toolUseId: 'tu-1', reason: 'Denied by voice.' }),
    );
  });

  it('lead-11 asks first when a reason is dictated, and the card shows the reason', async () => {
    const denyWithReason = vi.fn(async () => undefined);
    seedAsk();
    store.setState({ denyWithReason });

    const step = await runStep({
      step: {
        commandId: 'lead.deny',
        args: { session: session.id, reason: 'use pnpm test:unit instead' },
      },
    });

    expect(step?.pending).toEqual({
      kind: 'confirm',
      text: 'Deny Bash `pnpm test` and tell the agent: use pnpm test:unit instead',
      verb: 'Deny',
    });
    expect(denyWithReason).not.toHaveBeenCalled();

    await confirm();

    expect(denyWithReason).toHaveBeenCalledWith(
      expect.objectContaining({ toolUseId: 'tu-1', reason: 'use pnpm test:unit instead' }),
    );
  });

  it('says there is no request when none is open', async () => {
    const denyWithReason = vi.fn(async () => undefined);
    store.setState({ denyWithReason });

    const step = await runStep({ step: { commandId: 'lead.deny', args: { session: session.id } } });

    expect(step?.reason).toBe('There is no request here.');
    expect(denyWithReason).not.toHaveBeenCalled();
  });
});

describe('lead.answer', () => {
  const question = {
    id: QUESTION,
    sessionId: session.id,
    text: 'Keep the old webhook table or drop it?',
    suggestedAnswers: [],
    isBlocking: true,
    userAnswer: null,
    status: 'open',
    createdAt: AT,
  } satisfies OpenQuestion;

  it('lead-12 asks first, then answers exactly the question the card showed', async () => {
    const answerOpenQuestions = vi.fn(async () => undefined);
    store.setState({ answerOpenQuestions, sessionOpenQuestions: { [session.id]: [question] } });

    const step = await runStep({
      step: { commandId: 'lead.answer', args: { session: session.id, text: 'keep it a week' } },
    });

    expect(step?.pending).toMatchObject({
      text: 'Answer "Keep the old webhook table or drop it?" with: keep it a week',
    });
    expect(answerOpenQuestions).not.toHaveBeenCalled();

    await confirm();

    expect(answerOpenQuestions).toHaveBeenCalledWith(
      session.id,
      [{ id: QUESTION, text: question.text, answer: 'keep it a week' }],
      null,
    );
  });

  it('answers nothing when the question was replaced between the card and the yes', async () => {
    const answerOpenQuestions = vi.fn(async () => undefined);
    store.setState({ answerOpenQuestions, sessionOpenQuestions: { [session.id]: [question] } });
    await runStep({
      step: { commandId: 'lead.answer', args: { session: session.id, text: 'keep it' } },
    });

    store.setState({
      sessionOpenQuestions: {
        [session.id]: [
          {
            ...question,
            id: brandId<OpenQuestionId>({ value: 'question-2' }),
            text: 'Drop the table today?',
            createdAt: brandId<IsoDateTime>({ value: '2026-12-15T10:05:00.000Z' }),
          },
        ],
      },
    });
    await confirm();

    expect(answerOpenQuestions).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });

  it('asks which question when two are open, and says so when none is', async () => {
    store.setState({
      sessionOpenQuestions: {
        [session.id]: [question, { ...question, id: brandId<OpenQuestionId>({ value: 'q-2' }) }],
      },
    });
    const many = await runStep({
      step: { commandId: 'lead.answer', args: { session: session.id, text: 'yes' } },
    });
    store.setState({ sessionOpenQuestions: {} });
    const none = await runStep({
      step: { commandId: 'lead.answer', args: { session: session.id, text: 'yes' } },
    });

    expect(many?.pending?.kind).toBe('clarify');
    expect(none?.reason).toBe('There is no question here.');
  });
});

describe('plan.approve and plan.requestChanges', () => {
  beforeEach(() => {
    store.setState({ autoTreeViews: { [session.id]: [aView({ artifacts: [aPlanRow()] })] } });
  });

  it('lead-15 shows a card that names the plan and its session and keeps the version it showed', async () => {
    const step = await runStep({
      step: { commandId: 'plan.approve', args: { session: session.id } },
    });

    expect(step?.pending).toEqual({
      kind: 'confirm',
      text: 'Approve "Retry-safe credit retries" for the Lead of Retry webhooks without double credit',
      verb: 'Approve',
    });
    expect(step?.seen).toEqual({ planId: 'artifact-plan', revision: 1 });
  });

  it('the yes approves exactly the plan version the card showed', async () => {
    const approve = vi
      .mocked(goodboyDb.approveAutoArtifact)
      .mockResolvedValueOnce({ kind: 'approved', revision: 1, stoppedRevise: null });
    store.setState({ sendTurn: okTurn() });
    await runStep({ step: { commandId: 'plan.approve', args: { session: session.id } } });

    await confirm();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(approve).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ artifactId: 'artifact-plan', expectedRevision: 1 }),
    );
  });

  it('approves nothing when the plan was revised between the card and the yes', async () => {
    await runStep({ step: { commandId: 'plan.approve', args: { session: session.id } } });

    store.setState({
      autoTreeViews: { [session.id]: [aView({ artifacts: [aPlanRow({ revision: 2 })] })] },
    });
    await confirm();

    const step = store.getState().voicePlan?.steps[0];
    expect(step?.status).toBe('failed');
    expect(step?.reason).not.toBeNull();
  });

  it('approves nothing while the Lead still reads a message about the plan', async () => {
    const approve = vi.mocked(goodboyDb.approveAutoArtifact);
    approve.mockClear();
    store.setState({
      autoTreeViews: {
        [session.id]: [
          {
            ...aView({ artifacts: [aPlanRow()] }),
            sentChange: { artifactId: 'artifact-plan', revision: 1, isChange: false },
          },
        ],
      },
    });

    const step = await runStep({
      step: { commandId: 'plan.approve', args: { session: session.id } },
    });

    expect(step?.pending).toBeNull();
    expect(step?.reason).toBe(
      'The Lead is reading your message about the plan. Wait for its answer.',
    );
    expect(approve).not.toHaveBeenCalled();
  });

  it('a cancel writes nothing for a change request', async () => {
    const sendTurn = okTurn();
    store.setState({ sendTurn });
    await runStep({
      step: { commandId: 'plan.requestChanges', args: { session: session.id, text: 'add tests' } },
    });

    await cancel();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('skipped');
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('a cancel approves nothing', async () => {
    const approve = vi.mocked(goodboyDb.approveAutoArtifact);
    approve.mockClear();
    await runStep({ step: { commandId: 'plan.approve', args: { session: session.id } } });

    await cancel();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('skipped');
    expect(approve).not.toHaveBeenCalled();
  });

  it('lead-17 asks which Lead when two live Leads each wait on a plan, then approves only that one', async () => {
    const approve = vi
      .mocked(goodboyDb.approveAutoArtifact)
      .mockResolvedValueOnce({ kind: 'approved', revision: 3, stoppedRevise: null });
    store.setState({ sendTurn: okTurn() });
    const first = aView({
      rootAsk: 'Drop the old webhook table',
      artifacts: [aPlanRow({ title: 'Drop the table in two steps' })],
    });
    const otherRow = aPlanRow({ title: 'Round half to even, then backfill', revision: 3 });
    const second = aView({
      rootAsk: 'Backfill the ledger',
      artifacts: [
        {
          ...otherRow,
          artifact: {
            ...otherRow.artifact,
            artifactId: brandId<ArtifactId>({ value: 'artifact-backfill' }),
          },
        },
      ],
    });
    store.setState({
      autoTreeViews: {
        [session.id]: [
          first,
          {
            ...second,
            tree: {
              ...second.tree,
              id: brandId<AutoTreeId>({ value: 'tree-live' }),
              rootAgentId: LIVE_ROOT,
            },
          },
        ],
      },
    });

    const asked = await runStep({
      step: { commandId: 'plan.approve', args: { session: session.id } },
    });

    expect(asked?.pending?.kind).toBe('clarify');
    expect(approve).not.toHaveBeenCalled();

    const card = await runStep({
      step: { commandId: 'plan.approve', args: { session: session.id, lead: LIVE_ROOT } },
    });

    expect(card?.pending).toEqual({
      kind: 'confirm',
      text: 'Approve "Round half to even, then backfill" for the Lead of Retry webhooks without double credit',
      verb: 'Approve',
    });

    await confirm();

    expect(approve).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ artifactId: 'artifact-backfill', expectedRevision: 3 }),
    );
  });

  it('a run with no seen version refuses instead of reading the store again', async () => {
    const kit = voiceTestKit({ store, extra: commandMap });

    const outcome = await byId({ id: 'plan.approve' }).run({
      args: { session: session.id, lead: FIXTURE_ROOT },
      env: kit.ports.env,
    });

    expect(outcome).toEqual({ isOk: false, reason: SEEN_CHANGED });
  });
});

describe('lead.raiseBudget', () => {
  it('asks before raising and refuses an amount under the current limit', async () => {
    const step = await runStep({
      step: { commandId: 'lead.raiseBudget', args: { session: session.id, amount: 25 } },
    });

    expect(step?.pending).toEqual({
      kind: 'confirm',
      text: 'Raise the Lead limit of Retry webhooks without double credit to $25.00',
      verb: 'Raise',
    });
    expect(step?.resolved).toEqual({ session: session.id, lead: FIXTURE_ROOT, amount: 25 });
    expect(step?.seen).toEqual({ limit: 10 });

    const below = await runStep({
      step: { commandId: 'lead.raiseBudget', args: { session: session.id, amount: 1 } },
    });

    expect(below?.status).toBe('failed');
    expect(below?.reason).toBe('The new limit must be more than $10.00.');
  });

  it('the yes writes that amount on the tree of that Lead only', async () => {
    const setCap = vi
      .mocked(goodboyDb.setAutoTreeCapIfUnchanged)
      .mockResolvedValueOnce({ kind: 'applied' });
    await runStep({
      step: { commandId: 'lead.raiseBudget', args: { session: session.id, amount: 25 } },
    });

    await confirm();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(setCap).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ treeId: 'tree-harborline', expectedCapUsd: 10, capUsd: 25 }),
    );
  });

  it('refuses the yes when the limit changed after the card', async () => {
    await runStep({
      step: { commandId: 'lead.raiseBudget', args: { session: session.id, amount: 25 } },
    });

    store.setState({ autoTreeViews: { [session.id]: [aView({ capUsd: 20 })] } });
    await confirm();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });
});

describe('a cancel on a confirm card writes nothing', () => {
  it('lead.raiseBudget', async () => {
    const setCap = vi.mocked(goodboyDb.setAutoTreeCapIfUnchanged);
    setCap.mockClear();
    await runStep({
      step: { commandId: 'lead.raiseBudget', args: { session: session.id, amount: 25 } },
    });

    await cancel();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('skipped');
    expect(setCap).not.toHaveBeenCalled();
  });

  it('lead.answer', async () => {
    const answerOpenQuestions = vi.fn(async () => undefined);
    store.setState({
      answerOpenQuestions,
      sessionOpenQuestions: {
        [session.id]: [
          {
            id: QUESTION,
            sessionId: session.id,
            text: 'Keep the old webhook table or drop it?',
            suggestedAnswers: [],
            isBlocking: true,
            userAnswer: null,
            status: 'open',
            createdAt: AT,
          } satisfies OpenQuestion,
        ],
      },
    });
    await runStep({
      step: { commandId: 'lead.answer', args: { session: session.id, text: 'keep it' } },
    });

    await cancel();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('skipped');
    expect(answerOpenQuestions).not.toHaveBeenCalled();
  });

  it('agent.message', async () => {
    const sendTurn = okTurn();
    store.setState({ sendTurn });
    await runStep({
      step: { commandId: 'agent.message', args: { agent: AGENT, text: 'check the guard' } },
    });

    await cancel();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('skipped');
    expect(sendTurn).not.toHaveBeenCalled();
  });
});

describe('agent commands', () => {
  it('agent.message asks first, then sends to that agent of that session', async () => {
    const sendTurn = okTurn();
    store.setState({ sendTurn });

    await runStep({
      step: { commandId: 'agent.message', args: { agent: AGENT, text: 'check the retry guard' } },
    });

    expect(sendTurn).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');

    await confirm();

    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: session.id,
        agentId: AGENT,
        content: 'check the retry guard',
      }),
    );
  });

  it('agent.stop cancels the turn of that agent only and offers the continue as undo', async () => {
    const cancelCurrentTurn = vi.fn(async () => undefined);
    store.setState({
      cancelCurrentTurn,
      agentTurnState: { [AGENT]: { kind: 'running', runId: RUN, startedAt: AT } },
    });

    const stopped = await runStep({ step: { commandId: 'agent.stop', args: { agent: AGENT } } });

    expect(cancelCurrentTurn).toHaveBeenCalledWith(session.id, AGENT, 'user');
    expect(stopped?.status).toBe('done');
    expect(stopped?.outcome).toEqual({
      isOk: true,
      touched: [{ kind: 'agent', id: AGENT }],
      inverse: { args: { agent: AGENT } },
    });
  });

  it('agent.model then undo puts back the model that agent had before', async () => {
    const setAgentConfig = vi.fn(async () => undefined);
    const [first, second] = modelEntries({ state: store.getState(), agentId: AGENT });
    const before = first?.value;
    const target = second?.value;
    store.setState({ agentModelOverride: { [AGENT]: String(before) } });
    store.setState({ setAgentConfig });
    const kit = voiceTestKit({ store, extra: commandMap });
    await store.getState().startPlan({
      utterance: 'cambia il modello del reviewer',
      ports: kit.ports,
      steps: [{ commandId: 'agent.model', args: { agent: AGENT, model: String(target) } }],
    });
    store.setState({ agentModelOverride: { [AGENT]: String(target) } });

    const isUndone = await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports: kit.ports,
    });

    expect(before).toBeDefined();
    expect(isUndone).toBe(true);
    expect(setAgentConfig).toHaveBeenNthCalledWith(1, session.id, AGENT, {
      modelOverride: target,
    });
    expect(setAgentConfig).toHaveBeenNthCalledWith(2, session.id, AGENT, {
      modelOverride: before,
    });
  });

  it('agent.stop then undo from the history continues that agent only', async () => {
    const continueStoppedAgent = vi.fn(async () => undefined);
    const cancelCurrentTurn = vi.fn(async () => {
      store.setState({
        agentTurnState: {},
        sessionPhaseRuns: {
          [session.id]: [anAgent({ id: AGENT, sessionId: session.id, status: 'stopped' })],
        },
      });
    });
    store.setState({
      cancelCurrentTurn,
      continueStoppedAgent,
      agentTurnState: { [AGENT]: { kind: 'running', runId: RUN, startedAt: AT } },
    });
    const kit = voiceTestKit({ store, extra: commandMap });
    await store.getState().startPlan({
      utterance: 'ferma il reviewer',
      ports: kit.ports,
      steps: [{ commandId: 'agent.stop', args: { agent: AGENT } }],
    });
    const entryId = voiceTurnListOf({ state: store.getState() })[0]?.id ?? '';

    const isUndone = await store.getState().undoHistoryEntry({ entryId, ports: kit.ports });

    expect(isUndone).toBe(true);
    expect(continueStoppedAgent).toHaveBeenCalledTimes(1);
    expect(continueStoppedAgent).toHaveBeenCalledWith({ sessionId: session.id, agentId: AGENT });
    expect(voiceTurnListOf({ state: store.getState() })[0]?.status).toBe('undone');
  });

  it('agent.stop then the shortcut undo continues that agent', async () => {
    const continueStoppedAgent = vi.fn(async () => undefined);
    store.setState({
      continueStoppedAgent,
      cancelCurrentTurn: vi.fn(async () => {
        store.setState({
          agentTurnState: {},
          sessionPhaseRuns: {
            [session.id]: [anAgent({ id: AGENT, sessionId: session.id, status: 'stopped' })],
          },
        });
      }),
      agentTurnState: { [AGENT]: { kind: 'running', runId: RUN, startedAt: AT } },
    });
    await runStep({ step: { commandId: 'agent.stop', args: { agent: AGENT } } });

    const isUndone = await store.getState().undoLastOperation();

    expect(isUndone).not.toBe(false);
    expect(continueStoppedAgent).toHaveBeenCalledWith({ sessionId: session.id, agentId: AGENT });
  });

  it('agent.stop then undo after a reload runs the stored inverse on that agent', async () => {
    const continueStoppedAgent = vi.fn(async () => undefined);
    store.setState({
      continueStoppedAgent,
      cancelCurrentTurn: vi.fn(async () => {
        store.setState({
          agentTurnState: {},
          sessionPhaseRuns: {
            [session.id]: [anAgent({ id: AGENT, sessionId: session.id, status: 'stopped' })],
          },
        });
      }),
      agentTurnState: { [AGENT]: { kind: 'running', runId: RUN, startedAt: AT } },
    });
    const kit = voiceTestKit({ store, extra: commandMap });
    await store.getState().startPlan({
      utterance: 'ferma il reviewer',
      ports: kit.ports,
      steps: [{ commandId: 'agent.stop', args: { agent: AGENT } }],
    });
    const [entry] = voiceTurnListOf({ state: store.getState() });
    store.setState({
      undoStack: [],
      ...turnsStateOf({
        entries: voiceTurnListOf({ state: store.getState() }).map((row) => ({
          ...row,
          steps: row.steps.map((step) => ({ ...step, undoId: null })),
        })),
      }),
    });

    const isUndone = await store
      .getState()
      .undoHistoryEntry({ entryId: entry?.id ?? '', ports: kit.ports });

    expect(isUndone).toBe(true);
    expect(continueStoppedAgent).toHaveBeenCalledWith({ sessionId: session.id, agentId: AGENT });
  });

  it('agent.delete shows a card, deletes nothing before the yes and nothing on a cancel', async () => {
    const deleteAgent = vi.fn(async () => undefined);
    store.setState({ deleteAgent });

    const step = await runStep({ step: { commandId: 'agent.delete', args: { agent: AGENT } } });

    expect(step?.pending?.kind).toBe('confirm');
    expect(deleteAgent).not.toHaveBeenCalled();

    await cancel();

    expect(deleteAgent).not.toHaveBeenCalled();
  });

  it('agent.delete names the agent on the card and the yes deletes exactly that agent', async () => {
    const deleteAgent = vi.fn(async () => undefined);
    store.setState({ deleteAgent });

    const step = await runStep({ step: { commandId: 'agent.delete', args: { agent: AGENT } } });
    const card = step?.pending?.kind === 'confirm' ? step.pending.text : '';
    await confirm();

    expect(card).toContain(store.getState().sessionPhaseRuns[session.id]?.[0]?.name ?? '');
    expect(deleteAgent).toHaveBeenCalledExactlyOnceWith(session.id, AGENT);
  });

  it('agent.message names a gone agent in plain words', async () => {
    const step = await runStep({
      step: { commandId: 'agent.message', args: { agent: 'agent-nobody', text: 'hi' } },
    });

    expect(step?.reason).toBe("That agent isn't available.");
  });
});

describe('agent.rename', () => {
  it('renames exactly the named agent and the undo gives the old name back', async () => {
    const renameAgent = vi.fn(async () => undefined);
    store.setState({ renameAgent });
    const previous = store.getState().sessionPhaseRuns[session.id]?.[0]?.name ?? '';

    const step = await runStep({
      step: { commandId: 'agent.rename', args: { agent: AGENT, title: '  Export reviewer ' } },
    });

    expect(step?.status).toBe('done');
    expect(renameAgent).toHaveBeenCalledExactlyOnceWith(session.id, AGENT, 'Export reviewer');

    const entry = voiceTurnListOf({ state: store.getState() })[0];
    const isUndone = await store.getState().undoHistoryEntry({
      entryId: entry?.id ?? '',
      ports: voiceTestKit({ store, extra: commandMap }).ports,
    });

    expect(isUndone).toBe(true);
    expect(renameAgent).toHaveBeenLastCalledWith(session.id, AGENT, previous);
  });

  it('refuses an empty name and an agent that is gone', async () => {
    const renameAgent = vi.fn(async () => undefined);
    store.setState({ renameAgent });

    const empty = await runStep({
      step: { commandId: 'agent.rename', args: { agent: AGENT, title: ' ' } },
    });
    const gone = await runStep({
      step: { commandId: 'agent.rename', args: { agent: 'agent-missing', title: 'x' } },
    });

    expect(empty?.reason).toBe('Say the new name.');
    expect(gone?.reason).toBe("That agent isn't available.");
    expect(renameAgent).not.toHaveBeenCalled();
  });
});

describe('question.open', () => {
  it('opens exactly the named question of the named session', async () => {
    const question = {
      id: QUESTION,
      sessionId: session.id,
      text: 'Keep the old webhook table or drop it?',
      suggestedAnswers: [],
      isBlocking: true,
      userAnswer: null,
      status: 'open',
      createdAt: AT,
    } satisfies OpenQuestion;
    const navigate = vi.fn();
    store.setState({ navigate, sessionOpenQuestions: { [session.id]: [question] } });

    const step = await runStep({
      step: { commandId: 'question.open', args: { session: session.id, question: QUESTION } },
    });
    const gone = await runStep({
      step: { commandId: 'question.open', args: { session: session.id, question: 'question-x' } },
    });

    expect(step?.status).toBe('done');
    expect(gone?.status).toBe('failed');
  });
});

describe('projectAsk.discard', () => {
  it('declines the project ask with a confirm, then tells the Lead of that session to start nothing', async () => {
    const sendTurn = okTurn();
    store.setState({ sendTurn });

    await runStep({ step: { commandId: 'projectAsk.discard', args: { session: session.id } } });

    expect(riskOf({ command: byId({ id: 'projectAsk.discard' }) })).toBe('confirm');
    expect(sendTurn).not.toHaveBeenCalled();
    const pending = store.getState().voicePlan?.steps[0]?.pending;
    expect(pending?.kind === 'confirm' ? pending.text : '').toBe(
      'Tell the Lead of Retry webhooks without double credit: Discard that request. Start nothing.',
    );

    await confirm();

    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: session.id,
        agentId: FIXTURE_ROOT,
        content: 'Discard that request. Start nothing.',
      }),
    );
  });

  it('a cancel sends nothing', async () => {
    const sendTurn = okTurn();
    store.setState({ sendTurn });
    await runStep({ step: { commandId: 'projectAsk.discard', args: { session: session.id } } });

    await cancel();

    expect(sendTurn).not.toHaveBeenCalled();
  });
});

describe('a commit asked by voice', () => {
  it('goes to the Lead of the session as a message behind a confirm, never as a git write', async () => {
    const sendTurn = okTurn();
    store.setState({ sendTurn });

    await runStep({
      step: {
        commandId: 'lead.send',
        args: { session: session.id, text: 'Commit the changes in this session' },
      },
    });

    expect(sendTurn).not.toHaveBeenCalled();
    await confirm();

    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({ content: 'Commit the changes in this session' }),
    );
    expect(byId({ id: 'lead.send' }).phrases.it).toContain('committa queste modifiche');
  });
});
