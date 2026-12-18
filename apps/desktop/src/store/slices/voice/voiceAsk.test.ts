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
  type CalendarSource,
  type CalendarSourceId,
  type IsoDateTime,
  type PrCheckConclusion,
  type ProviderRunId,
  type PullRequestChecks,
  type SessionId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { Answer } from '../../../features/commands/answer';
import type { PlanInputStep } from '../../../features/commands/plan';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { asOfTextOf } from '../../../features/voice/asOfTextOf';
import { focusRefsOfPlan } from '../../../features/voice/thread/focusRefsOfPlan';
import { historyActionOf } from '../../../features/voice/historyActionOf';
import { githubOf } from '../../../test/storyHarness/northwindFixture';
import { voiceTurnListOf } from '../../../features/voice/voiceTurnListOf';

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

type ChecksParams = {
  readonly conclusions: ReadonlyArray<PrCheckConclusion>;
  readonly fetchedAt?: number;
};

const NAMES = ['build', 'lint', 'unit'];

const seedChecks = ({ conclusions, fetchedAt = Date.now() }: ChecksParams): void => {
  const at = brandId<IsoDateTime>({ value: new Date(fetchedAt).toISOString() });
  const github = githubOf({
    title: 'Retry webhooks without double credit',
    headBranch: 'nw/webhook-retry',
  });
  store.setState({
    sessionGithub: {
      [fx.s2.id]: {
        ...github,
        fetchedAt: at,
        detailFetchedAt: at,
        detail: {
          prNumber: 318,
          comments: [],
          reviews: [],
          reviewRequests: [],
          checks: conclusions.map((conclusion, index) => ({
            name: NAMES[index] ?? `check-${index}`,
            conclusion,
            detailsUrl: null,
            durationMs: null,
          })),
        },
      },
    },
  });
};

type FactParams = {
  readonly answer: Answer | null;
  readonly label: string;
};

const factOf = ({ answer, label }: FactParams) =>
  answer?.facts.find((fact) => fact.label === label)?.value ?? null;

describe('questions about pull requests', () => {
  it('answers how many checks passed on the PR of the session on screen', async () => {
    seedChecks({ conclusions: ['success', 'success', 'pending'] });
    store.setState({ currentSessionId: fx.s2.id });

    await say({ text: 'is the PR green' });

    const answer = answerNow();
    expect(answer?.headline).toBe(
      'Not yet: 2 of 3 checks passed on Retry webhooks without double credit, 1 still running',
    );
    expect(factOf({ answer, label: 'Review' })).toBe('No review yet');
    expect(answer?.target).toEqual({ kind: 'pullRequest', sessionId: fx.s2.id });
  });

  it('finds the only open PR when no session is on screen', async () => {
    seedChecks({ conclusions: ['success', 'success', 'success'] });

    await say({ text: 'la PR aperta è verde?' });

    expect(answerNow()?.headline).toBe(
      'Yes: all 3 checks passed on Retry webhooks without double credit',
    );
  });

  it('names the failing checks', async () => {
    seedChecks({ conclusions: ['success', 'failure', 'success'] });

    await say({ text: 'is the open PR green' });

    const answer = answerNow();
    expect(answer?.headline).toBe(
      'No: 1 of 3 checks failing on Retry webhooks without double credit',
    );
    expect(factOf({ answer, label: 'Failing' })).toBe('lint');
  });

  it('runs at once with no confirm and leaves nothing to undo', async () => {
    seedChecks({ conclusions: ['success'] });

    await say({ text: 'is the open PR green' });

    const step = store.getState().voicePlan?.steps[0];
    expect(step?.status).toBe('done');
    expect(step?.pending).toBeNull();
    expect(step?.undoId).toBeNull();
    const entry = voiceTurnListOf({ state: store.getState() })[0];
    expect(entry?.outcome).toBe(
      'Yes: the one check passed on Retry webhooks without double credit',
    );
    expect(entry === undefined ? null : historyActionOf({ entry })).not.toBe('undo');
  });
});

describe('the status of a named thing', () => {
  it('answers the stage of a session named in the fast lane in one sentence that names it', async () => {
    await say({ text: 'a che punto è la sessione del rounding drift' });

    const answer = answerNow();
    expect(answer?.headline.startsWith(`${fx.s1.goal} is `)).toBe(true);
    expect(factOf({ answer, label: 'Session' })).toBeNull();
    expect(factOf({ answer, label: 'Last activity' })).not.toBeNull();
    expect(answer?.target).toEqual({ kind: 'session', sessionId: fx.s1.id });
  });

  it('puts the session it answered about on the conversation focus', async () => {
    await say({ text: 'a che punto è la sessione del rounding drift' });

    const plan = store.getState().voicePlan;
    const refs =
      plan === null
        ? []
        : focusRefsOfPlan({ plan, commands: commandMap, state: store.getState(), now: Date.now() });
    expect(refs[0]).toEqual({ kind: 'session', id: fx.s1.id, label: fx.s1.goal });
  });

  it('matches Italian words through the English gloss from the coordinator', async () => {
    const card = aSession({ workspaceId: fx.workspace.id, goal: 'New appointments card' });
    store.setState({ sessions: [...(store.getState().sessions ?? []), card] });
    const steps: ReadonlyArray<PlanInputStep> = [
      {
        commandId: 'ask.status',
        args: {
          thing: { spoken: 'la card nuova degli appuntamenti' },
          gloss: 'the new appointments card',
        },
      },
    ];

    await say({
      text: 'ma la card nuova degli appuntamenti a che stato è?',
      ports: portsOf({ understand: async () => steps }),
    });

    expect(answerNow()?.target).toEqual({ kind: 'session', sessionId: card.id });
  });

  it('says nothing matches a thing that is not there', async () => {
    const steps: ReadonlyArray<PlanInputStep> = [
      { commandId: 'ask.status', args: { thing: { spoken: 'la torta di mele' } } },
    ];

    await say({
      text: 'a che punto è la torta di mele per domani',
      ports: portsOf({ understand: async () => steps }),
    });

    const step = store.getState().voicePlan?.steps[0];
    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('Nothing matches "la torta di mele".');
  });
});

describe('list answers', () => {
  it('lists the open sessions newest first, each opening its own session', async () => {
    await say({ text: 'quali sono i miei task aperti' });

    const answer = answerNow();
    expect(answer?.headline).toBe('3 open sessions on the board');
    expect(answer?.items.map((item) => item.target)).toEqual([
      { kind: 'session', sessionId: fx.s2.id },
      { kind: 'session', sessionId: fx.s1.id },
      { kind: 'session', sessionId: fx.s3.id },
    ]);
  });

  it('counts the agents running now', async () => {
    store.setState({
      agentTurnState: {
        [fx.a1.id]: {
          kind: 'running',
          runId: brandId<ProviderRunId>({ value: 'run-1' }),
          startedAt: brandId<IsoDateTime>({ value: new Date().toISOString() }),
        },
      },
    });

    await say({ text: 'which agents are running' });

    const answer = answerNow();
    expect(answer?.headline).toBe('1 agent running in 1 session');
    expect(answer?.items[0]?.target).toEqual({ kind: 'session', sessionId: fx.s1.id });
  });
});

describe('a stale answer', () => {
  type RefreshParams = {
    readonly conclusions: ReadonlyArray<PrCheckConclusion>;
    readonly error?: string;
  };

  const refreshTo =
    ({ conclusions, error }: RefreshParams) =>
    async () => {
      seedChecks({ conclusions });
      if (error !== undefined) {
        const sessionId: SessionId = fx.s2.id;
        const held = store.getState().sessionGithub[sessionId];
        if (held !== undefined) {
          store.setState({ sessionGithub: { [sessionId]: { ...held, error } } });
        }
      }
    };

  const askStale = async () => {
    seedChecks({ conclusions: ['success', 'pending'], fetchedAt: Date.now() - 10 * MINUTE });
    store.setState({ currentSessionId: fx.s2.id });
    const ports = portsOf();
    await say({ text: 'is the PR green', ports });
    return ports;
  };

  it('says how old it is and offers a refresh of the PR it read', async () => {
    await askStale();

    const answer = answerNow();
    expect(answer === null ? null : asOfTextOf({ answer, now: Date.now() })).toMatch(/^As of /);
    expect(answer?.refresh).toEqual({ workspaceId: null, sessionIds: [fx.s2.id] });
  });

  it('replaces the answer after a refresh that succeeded', async () => {
    const ports = await askStale();
    store.setState({
      refreshSessionPr: vi.fn(refreshTo({ conclusions: ['success', 'success'] })),
      refreshSessionPrDetail: vi.fn(async () => undefined),
    });

    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(store.getState().refreshSessionPr).toHaveBeenCalledWith(fx.s2.id);
    expect(answerNow()?.headline).toBe(
      'Yes: all 2 checks passed on Retry webhooks without double credit',
    );
    expect(store.getState().voiceAnswerRefresh).toBeNull();
  });

  it('keeps the old answer and shows the error when the refresh failed, then a retry works', async () => {
    const ports = await askStale();
    const before = answerNow();
    store.setState({
      refreshSessionPr: vi.fn(refreshTo({ conclusions: ['failure'], error: 'offline' })),
      refreshSessionPrDetail: vi.fn(async () => undefined),
    });

    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(answerNow()).toBe(before);
    expect(store.getState().voiceAnswerRefresh?.error).toBe("Couldn't refresh: offline");

    store.setState({ refreshSessionPr: vi.fn(refreshTo({ conclusions: ['success'] })) });
    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(answerNow()?.headline).toBe(
      'Yes: the one check passed on Retry webhooks without double credit',
    );
    expect(store.getState().voiceAnswerRefresh).toBeNull();
  });

  it('drops a late refresh that a newer one already replaced', async () => {
    const ports = await askStale();
    let releaseFirst: () => void = () => undefined;
    const first = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let calls = 0;
    store.setState({
      refreshSessionPr: vi.fn(async () => {
        calls += 1;
        if (calls === 1) {
          await first;
          seedChecks({ conclusions: ['failure'] });
          return;
        }
        seedChecks({ conclusions: ['success', 'success', 'success'] });
      }),
      refreshSessionPrDetail: vi.fn(async () => undefined),
    });
    const planId = planIdNow();

    const late = store.getState().refreshAnswer({ planId, stepIndex: 0, ports });
    await store.getState().refreshAnswer({ planId, stepIndex: 0, ports });
    const newest = answerNow();
    releaseFirst();
    await late;

    expect(newest?.headline).toBe(
      'Yes: all 3 checks passed on Retry webhooks without double credit',
    );
    expect(answerNow()).toBe(newest);
  });
});

const planIdNow = (): string => store.getState().voicePlan?.id ?? '';

type TwoPrsParams = {
  readonly s1Checks: PullRequestChecks;
  readonly s2Checks: PullRequestChecks;
  readonly fetchedAt: number;
};

const seedTwoPrs = ({ s1Checks, s2Checks, fetchedAt }: TwoPrsParams): void => {
  const at = brandId<IsoDateTime>({ value: new Date(fetchedAt).toISOString() });
  const one = githubOf({ title: 'Fix the settlement rounding', headBranch: 'nw/rounding' });
  const two = githubOf({
    title: 'Retry webhooks without double credit',
    headBranch: 'nw/webhook-retry',
  });
  store.setState({
    sessionGithub: {
      [fx.s1.id]: {
        ...one,
        pr: one.pr === null ? null : { ...one.pr, number: 317, checks: s1Checks },
        fetchedAt: at,
        detailFetchedAt: at,
        detail: { prNumber: 317, comments: [], reviews: [], reviewRequests: [], checks: [] },
      },
      [fx.s2.id]: {
        ...two,
        pr: two.pr === null ? null : { ...two.pr, checks: s2Checks },
        fetchedAt: at,
        detailFetchedAt: at,
        detail: { prNumber: 318, comments: [], reviews: [], reviewRequests: [], checks: [] },
      },
    },
  });
};

describe('every open pull request at once', () => {
  it('never says all green over a PR whose rollup fails with no check runs listed', async () => {
    seedTwoPrs({ s1Checks: 'success', s2Checks: 'failure', fetchedAt: Date.now() });

    await say({ text: 'la PR aperta è verde?' });

    const answer = answerNow();
    expect(answer?.headline).toBe('2 open pull requests, 1 not green yet');
    expect(answer?.items.map((item) => item.detail)).toContain('Checks failing');
  });

  it('says no checks reported instead of green when a PR has no checks at all', async () => {
    seedTwoPrs({ s1Checks: 'success', s2Checks: null, fetchedAt: Date.now() });

    await say({ text: 'la PR aperta è verde?' });

    expect(answerNow()?.headline).toBe('2 open pull requests, 1 with no checks reported');
  });

  it('refreshes every session PR in the list and moves the as of time', async () => {
    seedTwoPrs({ s1Checks: 'pending', s2Checks: 'pending', fetchedAt: Date.now() - 10 * MINUTE });
    const ports = portsOf();
    await say({ text: 'la PR aperta è verde?', ports });
    const before = answerNow();
    expect(before?.refresh?.workspaceId).toBeNull();
    expect([...(before?.refresh?.sessionIds ?? [])].sort()).toEqual([fx.s1.id, fx.s2.id].sort());
    const refreshSessionPr = vi.fn(async () => {
      seedTwoPrs({ s1Checks: 'success', s2Checks: 'success', fetchedAt: Date.now() });
    });
    store.setState({ refreshSessionPr, refreshSessionPrDetail: vi.fn(async () => undefined) });

    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(refreshSessionPr).toHaveBeenCalledWith(fx.s1.id);
    expect(refreshSessionPr).toHaveBeenCalledWith(fx.s2.id);
    const after = answerNow();
    expect(after?.headline).toBe('2 open pull requests, all green');
    expect(after?.asOf ?? 0).toBeGreaterThan(before?.asOf ?? 0);
  });

  it('keeps the old list and shows the error when one PR refresh fails, then a retry works', async () => {
    seedTwoPrs({ s1Checks: 'pending', s2Checks: 'pending', fetchedAt: Date.now() - 10 * MINUTE });
    const ports = portsOf();
    await say({ text: 'la PR aperta è verde?', ports });
    const before = answerNow();
    store.setState({
      refreshSessionPr: vi.fn(async (sessionId: SessionId) => {
        if (sessionId === fx.s1.id) {
          throw new Error('offline');
        }
      }),
      refreshSessionPrDetail: vi.fn(async () => undefined),
    });

    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(answerNow()).toBe(before);
    expect(store.getState().voiceAnswerRefresh?.error).toBe("Couldn't refresh: offline");

    store.setState({
      refreshSessionPr: vi.fn(async () => {
        seedTwoPrs({ s1Checks: 'success', s2Checks: 'success', fetchedAt: Date.now() });
      }),
    });
    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(answerNow()?.headline).toBe('2 open pull requests, all green');
    expect(store.getState().voiceAnswerRefresh).toBeNull();
  });
});

const MAC: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: 'src-this-mac' }),
  kind: 'eventkit',
  label: 'This Mac',
  host: null,
  createdAt: 10,
};

describe('what is on today', () => {
  it('offers Refresh at once when today is not read yet, and the refresh reads the calendar', async () => {
    const listEvents = vi.fn(() => ({ items: [], failedSources: [] }));
    stubStoryInvoke({ calendar_list_events: listEvents });
    store.setState({ calendarSources: [MAC], calendarDay: null });
    const ports = portsOf();

    await say({ text: 'what do I have today', ports });

    expect(answerNow()?.headline).toBe("Today's events aren't loaded yet");
    expect(factOf({ answer: answerNow(), label: 'Calendar' })).toBe('Not read yet');
    expect(answerNow()?.refresh?.isOfferedNow).toBe(true);

    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(listEvents).toHaveBeenCalledTimes(1);
    expect(answerNow()?.headline).toBe('0 events today');
    expect(answerNow()?.refresh?.isOfferedNow).toBeUndefined();
  });

  it('keeps the old answer with the reason when the calendar does not answer, then a retry works', async () => {
    stubStoryInvoke({
      calendar_list_events: () => {
        throw new Error('calendar offline');
      },
    });
    store.setState({ calendarSources: [MAC], calendarDay: null });
    const ports = portsOf();
    await say({ text: 'what do I have today', ports });
    const before = answerNow();

    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(answerNow()).toBe(before);
    expect(store.getState().voiceAnswerRefresh?.error).toBe("Couldn't refresh: calendar offline");

    stubStoryInvoke({ calendar_list_events: () => ({ items: [], failedSources: [] }) });
    await store.getState().refreshAnswer({ planId: planIdNow(), stepIndex: 0, ports });

    expect(answerNow()?.headline).toBe('0 events today');
    expect(store.getState().voiceAnswerRefresh).toBeNull();
  });

  it('offers no Refresh without a calendar to read', async () => {
    store.setState({ calendarSources: [], calendarDay: null });

    await say({ text: 'what do I have today' });

    expect(answerNow()?.refresh).toBeNull();
  });
});
