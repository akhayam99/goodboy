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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { Answer } from '../../../features/commands/answer';
import type { PlanInputStep } from '../../../features/commands/plan';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import {
  brandId,
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type IsoDateTime,
} from '@goodboy/types';
import type { InboxProvider, InboxRecord } from '../../../features/inbox/types';
import { githubPrRecordOf } from '../../../test/storyHarness/githubPrRecordOf';
import { linearTaskOf } from '../../../test/storyHarness/linearTaskOf';
import { TRACKER_REFRESH_TIMEOUT_MS } from '../taskArrivals/refreshTrackerItems';

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let fx: ReturnType<typeof northwindFixture>;

const MINUTE = 60_000;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState({ ...fx.state, currentSessionId: null });
});

afterEach(() => {
  vi.useRealTimers();
});

type PortsParams = {
  readonly understand?: VoicePorts['understand'];
};

const portsOf = ({ understand = async () => null }: PortsParams = {}): VoicePorts => ({
  ...voiceTestKit({ store, extra: commandMap }).ports,
  resolveArgs: resolveSpokenArgs,
  understand,
});

type SayParams = {
  readonly text: string;
  readonly ports?: VoicePorts;
};

const say = async ({ text, ports = portsOf() }: SayParams) =>
  store.getState().submitUtterance({ text, language: null, source: 'typed', ports });

const answerNow = (): Answer | null => {
  const outcome = store.getState().voicePlan?.steps[0]?.outcome ?? null;
  return outcome !== null && outcome.isOk ? (outcome.answer ?? null) : null;
};

type FactParams = {
  readonly answer: Answer | null;
  readonly label: string;
};

const factOf = ({ answer, label }: FactParams) =>
  answer?.facts.find((fact) => fact.label === label)?.value ?? null;

type SeedParams = {
  readonly provider: InboxProvider;
  readonly records: ReadonlyArray<InboxRecord>;
  readonly fetchedAt?: number;
};

const seed = ({ provider, records, fetchedAt = Date.now() }: SeedParams): void =>
  store.getState().noteTrackerFetch({ workspaceId: fx.workspace.id, provider, records, fetchedAt });

const planIdNow = (): string => store.getState().voicePlan?.id ?? '';

const appointmentsTask = linearTaskOf({
  id: 'lin-42',
  identifier: 'NW-42',
  title: 'New appointments card',
  updatedAt: '2026-12-15T12:00:00.000Z',
});

const appointmentsPr = githubPrRecordOf({
  number: 57,
  title: 'Show the new appointments card',
  headBranch: 'nw/NW-42-appointments-card',
  updatedAt: '2026-12-15T12:30:00.000Z',
  checks: 'failure',
});

const OPEN_TASKS = [
  appointmentsTask,
  linearTaskOf({
    id: 'lin-43',
    identifier: 'NW-43',
    title: 'Export payouts to Cascadia',
    updatedAt: '2026-12-15T08:00:00.000Z',
    stateType: 'unstarted',
    stateName: 'Todo',
  }),
  linearTaskOf({
    id: 'lin-44',
    identifier: 'NW-44',
    title: 'Archive old Acme invoices',
    updatedAt: '2026-12-15T12:10:00.000Z',
    stateType: 'completed',
    stateName: 'Done',
  }),
  linearTaskOf({
    id: 'lin-45',
    identifier: 'NW-45',
    title: 'Someone else owns this',
    updatedAt: '2026-12-15T12:20:00.000Z',
    isAssigned: false,
  }),
];

describe('my open tasks with the tracker loaded', () => {
  it('counts board sessions and my tracker tasks by source, newest first', async () => {
    seed({ provider: 'linear', records: OPEN_TASKS });

    await say({ text: 'quali sono i miei task aperti' });

    const answer = answerNow();
    expect(answer?.headline).toBe('5 open tasks');
    expect(factOf({ answer, label: 'Board' })).toBe('3');
    expect(factOf({ answer, label: 'Linear' })).toBe('2');
    expect(answer?.items.map((item) => item.label)).toEqual([
      'New appointments card',
      fx.s2.goal,
      fx.s1.goal,
      fx.s3.goal,
      'Export payouts to Cascadia',
    ]);
    expect(answer?.items[0]?.target).toEqual({ kind: 'place', place: 'inbox' });
    expect(answer?.refresh).toEqual({ workspaceId: fx.workspace.id, sessionIds: [] });
  });

  it('says how old a source is only when the sources were read at different times', async () => {
    seed({ provider: 'linear', records: OPEN_TASKS, fetchedAt: Date.now() - 10 * MINUTE });

    await say({ text: 'what are my open tasks' });
    expect(factOf({ answer: answerNow(), label: 'Linear' })).toBe('2');

    const gitlabTask = linearTaskOf({
      id: 'gitlab-7',
      identifier: 'ACME-7',
      title: 'Rotate the Acme keys',
      updatedAt: '2026-12-15T09:00:00.000Z',
    });
    seed({
      provider: 'gitlab',
      records: [{ ...gitlabTask, provider: 'gitlab', key: 'gitlab:ACME-7' }],
    });
    await say({ text: 'what are my open tasks' });
    expect(factOf({ answer: answerNow(), label: 'Linear' })).toMatch(/^2, as of /);
  });

  it('counts a task once when its session is already on the board', async () => {
    const linked = linearTaskOf({
      id: 'lin-46',
      identifier: 'NW-46',
      title: 'Retry webhooks',
      updatedAt: '2026-12-15T12:00:00.000Z',
      sessionId: fx.s2.id,
    });
    seed({ provider: 'linear', records: [linked] });

    await say({ text: 'what are my open tasks' });

    expect(answerNow()?.headline).toBe('3 open tasks');
  });
});

describe('what needs me with pull requests to review', () => {
  it('adds the pull requests waiting on my review, and not my own or merged ones', async () => {
    seed({
      provider: 'github',
      records: [
        githubPrRecordOf({
          number: 61,
          title: 'Batch notify-relay retries',
          headBranch: 'nw/batch-retries',
          updatedAt: '2026-12-15T12:00:00.000Z',
          role: 'review-requested',
        }),
        githubPrRecordOf({
          number: 62,
          title: 'Old ledger-core cleanup',
          headBranch: 'nw/cleanup',
          updatedAt: '2026-12-15T11:00:00.000Z',
          role: 'review-requested',
          state: 'merged',
        }),
        appointmentsPr,
      ],
    });

    await say({ text: 'what needs me now' });

    const answer = answerNow();
    expect(factOf({ answer, label: 'Reviews for you' })).toBe('1');
    const review = answer?.items.find((item) => item.key === 'github:pr:61');
    expect(review?.label).toBe('Review Batch notify-relay retries');
    expect(answer?.items.some((item) => item.key === 'github:pr:62')).toBe(false);
    expect(answer?.items.some((item) => item.key === 'github:pr:57')).toBe(false);
    expect(answer?.refresh?.workspaceId).toBe(fx.workspace.id);
  });
});

describe('the status of a tracker task and its pull request', () => {
  const statusSteps: ReadonlyArray<PlanInputStep> = [
    {
      commandId: 'ask.status',
      args: {
        thing: { spoken: 'la card nuova degli appuntamenti' },
        gloss: 'the new appointments card',
      },
    },
  ];

  it('answers the owner phrase with the task, its PR, checks and next step in one card', async () => {
    seed({ provider: 'linear', records: OPEN_TASKS });
    seed({ provider: 'github', records: [appointmentsPr] });

    await say({
      text: 'ma la card nuova degli appuntamenti a che stato è?',
      ports: portsOf({ understand: async () => statusSteps }),
    });

    const answer = answerNow();
    expect(answer?.headline).toBe(
      'New appointments card is in progress; its pull request is failing checks',
    );
    expect(factOf({ answer, label: 'Linear' })).toBe('NW-42 · In Progress');
    expect(factOf({ answer, label: 'Pull request' })).toBe('#57 · Open, checks failing');
    expect(factOf({ answer, label: 'Next' })).toBe('Fix the failing checks');
    expect(factOf({ answer, label: 'Last activity' })).not.toBeNull();
    expect(answer?.refresh?.workspaceId).toBe(fx.workspace.id);
  });

  it('gives the same card for the typed owner phrase without the coordinator', async () => {
    seed({ provider: 'linear', records: OPEN_TASKS });
    seed({ provider: 'github', records: [appointmentsPr] });

    await say({ text: 'ma la card nuova degli appuntamenti a che stato è?' });

    expect(answerNow()?.headline).toBe(
      'New appointments card is in progress; its pull request is failing checks',
    );
  });

  it('finds the same card from the English phrase in the fast lane', async () => {
    seed({ provider: 'linear', records: OPEN_TASKS });
    seed({ provider: 'github', records: [appointmentsPr] });

    await say({ text: "what's the status of the new appointments card" });

    expect(factOf({ answer: answerNow(), label: 'Pull request' })).toBe(
      '#57 · Open, checks failing',
    );
  });

  it('finds the task by its identifier', async () => {
    seed({ provider: 'linear', records: OPEN_TASKS });

    await say({ text: 'where are we with NW-43' });

    const answer = answerNow();
    expect(factOf({ answer, label: 'Linear' })).toBe('NW-43 · Todo');
    expect(factOf({ answer, label: 'Next' })).toBe('Start a session on it');
  });

  it('merges a task linked to a session with the session stage and its PR checks', async () => {
    const linked = linearTaskOf({
      id: 'lin-47',
      identifier: 'NW-47',
      title: 'Stop double credit on webhook retry',
      updatedAt: '2026-12-15T12:00:00.000Z',
      sessionId: fx.s2.id,
    });
    seed({ provider: 'linear', records: [linked] });

    await say({ text: "what's the status of the double credit" });

    const answer = answerNow();
    expect(answer?.target).toEqual({ kind: 'session', sessionId: fx.s2.id });
    expect(factOf({ answer, label: 'Linear' })).toBe('NW-47 · In Progress');
    expect(factOf({ answer, label: 'Pull request' })).toMatch(/^#318 · Open, /);
    expect(answer?.headline.startsWith('Stop double credit on webhook retry is ')).toBe(true);
    expect(answer?.refresh).toEqual({ workspaceId: fx.workspace.id, sessionIds: [fx.s2.id] });
  });

  it('says to merge an approved green PR, and to close the task once merged', async () => {
    const approved = githubPrRecordOf({
      number: 57,
      title: 'Show the new appointments card',
      headBranch: 'nw/NW-42-appointments-card',
      updatedAt: '2026-12-15T12:30:00.000Z',
      reviewDecision: 'approved',
      state: 'approved',
    });
    seed({ provider: 'linear', records: OPEN_TASKS });
    seed({ provider: 'github', records: [approved] });

    await say({ text: "what's the status of NW-42" });
    expect(factOf({ answer: answerNow(), label: 'Next' })).toBe('Merge it');

    const merged = githubPrRecordOf({
      number: 57,
      title: 'Show the new appointments card',
      headBranch: 'nw/NW-42-appointments-card',
      updatedAt: '2026-12-15T13:00:00.000Z',
      state: 'merged',
    });
    seed({ provider: 'github', records: [merged] });

    await say({ text: "what's the status of NW-42" });
    expect(factOf({ answer: answerNow(), label: 'Next' })).toBe('Close the task');
  });
});

describe('is my open PR green', () => {
  it('answers from my own tracker pull request when no session has one open', async () => {
    store.setState({ sessionGithub: {} });
    seed({ provider: 'github', records: [appointmentsPr] });

    await say({ text: 'la PR aperta è verde?' });

    const answer = answerNow();
    expect(answer?.headline).toBe('No: checks failing on Show the new appointments card');
    expect(answer?.refresh?.workspaceId).toBe(fx.workspace.id);
  });
});

describe('refreshing an answer read from the tracker', () => {
  const askTasks = async () => {
    seed({ provider: 'linear', records: OPEN_TASKS, fetchedAt: Date.now() - 10 * MINUTE });
    const ports = portsOf();
    await say({ text: 'what are my open tasks', ports });
    return ports;
  };

  it('asks the tracker feed again and replaces the answer once it is back', async () => {
    const ports = await askTasks();
    const retryTaskFeed = vi.fn(() =>
      seed({ provider: 'linear', records: OPEN_TASKS.slice(1), fetchedAt: Date.now() + 1 }),
    );
    store.setState({ retryTaskFeed });

    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(retryTaskFeed).toHaveBeenCalledWith({ workspaceId: fx.workspace.id });
    expect(factOf({ answer: answerNow(), label: 'Linear' })).toBe('1');
    expect(store.getState().voiceAnswerRefresh).toBeNull();
  });

  it('keeps the old answer and shows the error when the feed never answers, then a retry works', async () => {
    const ports = await askTasks();
    const before = answerNow();
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
    store.setState({ retryTaskFeed: vi.fn() });

    const pending = store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });
    await vi.advanceTimersByTimeAsync(TRACKER_REFRESH_TIMEOUT_MS + 1_000);
    await pending;

    expect(answerNow()).toBe(before);
    expect(store.getState().voiceAnswerRefresh?.error).toBe(
      "Couldn't refresh: Tasks did not answer",
    );

    store.setState({
      retryTaskFeed: vi.fn(() =>
        seed({ provider: 'linear', records: OPEN_TASKS.slice(1), fetchedAt: Date.now() + 1 }),
      ),
    });
    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(factOf({ answer: answerNow(), label: 'Linear' })).toBe('1');
    expect(store.getState().voiceAnswerRefresh).toBeNull();
  });
});

const githubBindingOf = (): IntegrationBinding => ({
  id: brandId<IntegrationBindingId>({ value: 'binding-github' }),
  workspaceId: fx.workspace.id,
  projectId: null,
  credentialId: brandId<IntegrationCredentialId>({ value: 'credential-github' }),
  createdAt: brandId<IsoDateTime>({ value: '2026-12-01T08:00:00Z' }),
  updatedAt: brandId<IsoDateTime>({ value: '2026-12-01T08:00:00Z' }),
  provider: 'github',
  config: {},
});

describe('a connected tracker that was not read yet', () => {
  it('says it was not read yet and its Refresh reads it, with Home never shown', async () => {
    store.setState({
      workspaceIntegrations: { [fx.workspace.id]: [githubBindingOf()] },
    });
    const ports = portsOf();

    await say({ text: 'what needs me now', ports });

    const before = answerNow();
    expect(factOf({ answer: before, label: 'GitHub' })).toBe('Not read yet');
    expect(before?.refresh).toEqual({ workspaceId: fx.workspace.id, sessionIds: [] });

    const review = githubPrRecordOf({
      number: 61,
      title: 'Batch notify-relay retries',
      headBranch: 'nw/batch-retries',
      updatedAt: '2026-12-15T12:00:00.000Z',
      role: 'review-requested',
    });
    const retryTaskFeed = vi.fn(() =>
      seed({ provider: 'github', records: [review], fetchedAt: Date.now() + 1 }),
    );
    store.setState({ retryTaskFeed });
    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(retryTaskFeed).toHaveBeenCalledWith({ workspaceId: fx.workspace.id });
    expect(factOf({ answer: answerNow(), label: 'Reviews for you' })).toBe('1');
    expect(factOf({ answer: answerNow(), label: 'GitHub' })).toBeNull();
    expect(store.getState().voiceAnswerRefresh).toBeNull();
  });

  it('names the tracker that failed instead of waiting for it', async () => {
    seed({ provider: 'linear', records: OPEN_TASKS, fetchedAt: Date.now() - 10 * MINUTE });
    seed({ provider: 'github', records: [appointmentsPr], fetchedAt: Date.now() - 10 * MINUTE });
    const ports = portsOf();
    await say({ text: 'what are my open tasks', ports });
    const before = answerNow();
    const retryTaskFeed = vi.fn(() => {
      store.setState({ taskFeedLoading: { [fx.workspace.id]: true } });
      setTimeout(() => {
        seed({ provider: 'linear', records: OPEN_TASKS, fetchedAt: Date.now() + 1 });
        store.setState({
          taskFeedLoading: { [fx.workspace.id]: false },
          taskFeedFailed: { [fx.workspace.id]: ['github'] },
        });
      }, 0);
    });
    store.setState({ retryTaskFeed });

    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(answerNow()).toBe(before);
    expect(store.getState().voiceAnswerRefresh?.error).toBe(
      "Couldn't refresh: GitHub did not answer",
    );
  });
});
