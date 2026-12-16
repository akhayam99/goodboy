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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import type { ResolveArgs } from '../../../features/commands/resolveArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { commandFromStoreWrite } from '../../../features/commands/wrap/commandFromStoreWrite';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  resolveArgsDouble,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

const A = aSession({ goal: 'Refund the duplicate payout' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

type SessionArgs = {
  readonly sessionId: SessionId;
};

type KitParams = {
  readonly extra?: ReadonlyArray<AnyVoiceCommand>;
};

type LogParams = {
  readonly log: string[];
};

type Gate = {
  readonly resolver: ResolveArgs;
  readonly release: () => void;
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const planOf = () => store.getState().voicePlan;

const statusesOf = () => planOf()?.steps.map((step) => step.status);

const kitWith = ({ extra = [] }: KitParams): ReturnType<typeof voiceTestKit> =>
  voiceTestKit({ store, extra, names: { 'the webhook one': B.id, 'the payout one': A.id } });

const writesThenThrows = ({ log }: LogParams): AnyVoiceCommand => {
  const state = { isLanded: false };
  return commandFromStoreWrite<SessionArgs>({
    command: {
      id: 'test.writeThenThrow',
      phrases: { it: [], en: [] },
      area: 'test',
      page: 'anywhere',
      args: { sessionId: { kind: 'session' } },
      effect: 'write',
      risk: 'act',
      undo: 'none',
      pre: () => (state.isLanded ? { reason: 'That already landed.' } : null),
      describe: ({ args }) => `Write to ${args.sessionId}`,
      run: async ({ args }) => {
        state.isLanded = true;
        log.push(`write:${args.sessionId}`);
        throw new Error('connection lost after the write');
      },
    },
  });
};

const liveOnly = ({ log }: LogParams): AnyVoiceCommand =>
  commandFromStoreWrite<SessionArgs>({
    command: {
      id: 'test.markLive',
      phrases: { it: [], en: [] },
      area: 'test',
      page: 'anywhere',
      args: { sessionId: { kind: 'session' } },
      effect: 'write',
      risk: 'act',
      undo: 'none',
      pre: ({ args, state }) =>
        state.sessions.some((session) => session.id === args.sessionId)
          ? null
          : { reason: 'That session is gone.' },
      describe: ({ args }) => `Mark ${args.sessionId}`,
      run: async ({ args }) => {
        log.push(`markLive:${args.sessionId}`);
        return { isOk: true, touched: [{ kind: 'session', id: args.sessionId }] };
      },
    },
  });

const gated = (): Gate => {
  const inner = resolveArgsDouble({ names: { 'the webhook one': B.id } });
  let release: () => void = () => undefined;
  const open = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    resolver: async (request) => {
      await open;
      return inner(request);
    },
    release,
  };
};

const webhookChoice = resolveArgsDouble({
  names: {},
  ambiguous: {
    webhook: {
      question: 'Which session?',
      candidates: [
        { label: A.goal, detail: null, value: A.id },
        { label: B.goal, detail: null, value: B.id },
      ],
    },
  },
});

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ sessions: [A, B], currentSessionId: A.id });
  kit = kitWith({});
});

describe('retry with a tail', () => {
  it('stops again on a confirm step in the tail and runs nothing after it', async () => {
    kit.failNext({ times: 1 });
    const planId = await store.getState().startPlan({
      utterance: 'flake, send, mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.flaky', args: { sessionId: B.id } },
        { commandId: 'test.send', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: A.id } },
      ],
    });

    await store.getState().retryStep({ planId, stepIndex: 0 });

    expect(statusesOf()).toEqual(['done', 'needs', 'waiting']);
    expect(planOf()?.status).toBe('needs');
    expect(planOf()?.steps[1]?.pending?.kind).toBe('confirm');
    expect(kit.log).toEqual([`flaky:${B.id}`, `flaky:${B.id}`]);

    await store.getState().confirmStep({ planId, stepIndex: 1 });

    expect(statusesOf()).toEqual(['done', 'done', 'done']);
    expect(kit.log.slice(2)).toEqual([`send:${B.id}`, `mark:${A.id}`]);
  });

  it('fails the tail again when the retried step fails again', async () => {
    kit.failNext({ times: 2 });
    const planId = await store.getState().startPlan({
      utterance: 'flake, mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.flaky', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: A.id } },
      ],
    });

    await store.getState().retryStep({ planId, stepIndex: 0 });

    expect(statusesOf()).toEqual(['failed', 'skipped']);
    expect(planOf()?.status).toBe('failed');
    expect(kit.log).toEqual([`flaky:${B.id}`, `flaky:${B.id}`]);
  });

  it('keeps a cancelled plan cancelled: the failed step and its tail stay as they were', async () => {
    kit.failNext({ times: 1 });
    const planId = await store.getState().startPlan({
      utterance: 'mark, flake, mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.mark', args: { sessionId: B.id } },
        { commandId: 'test.flaky', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: A.id } },
      ],
    });

    await store.getState().cancelPlan({ planId });
    await store.getState().retryStep({ planId, stepIndex: 1 });

    expect(statusesOf()).toEqual(['done', 'failed', 'skipped']);
    expect(planOf()?.status).toBe('cancelled');
    expect(kit.log).toEqual([`mark:${B.id}`, `flaky:${B.id}`]);
  });

  it('never brings back a step that Cancelled skipped', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'send, mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.send', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: A.id } },
      ],
    });

    await store.getState().cancelPlan({ planId });
    await store.getState().retryStep({ planId, stepIndex: 0 });

    expect(planOf()?.steps.map((step) => step.reason)).toEqual(['Cancelled.', 'Cancelled.']);
    expect(kit.log).toEqual([]);
  });
});

describe('retry after an outcome the screen cannot know', () => {
  it('re-checks the step before it writes again and says it already landed', async () => {
    const log: string[] = [];
    kit = kitWith({ extra: [writesThenThrows({ log })] });
    const planId = await store.getState().startPlan({
      utterance: 'write',
      ports: kit.ports,
      steps: [{ commandId: 'test.writeThenThrow', args: { sessionId: B.id } }],
    });
    expect(planOf()?.steps[0]?.status).toBe('failed');

    await store.getState().retryStep({ planId, stepIndex: 0 });

    expect(log).toEqual([`write:${B.id}`]);
    expect(planOf()?.steps[0]?.status).toBe('failed');
    expect(planOf()?.steps[0]?.reason).toBe('That already landed.');
  });
});

describe('a state that moved before the answer', () => {
  it('fails a picked candidate that is gone and never runs the command', async () => {
    const log: string[] = [];
    kit = kitWith({ extra: [liveOnly({ log })] });
    const planId = await store.getState().startPlan({
      utterance: 'mark the webhook',
      ports: { ...kit.ports, resolveArgs: webhookChoice },
      steps: [{ commandId: 'test.markLive', args: { sessionId: { spoken: 'webhook' } } }],
    });
    store.setState({ sessions: [A] });

    await store.getState().pickCandidate({ planId, stepIndex: 0, candidateIndex: 1 });

    expect(planOf()?.steps[0]?.status).toBe('failed');
    expect(planOf()?.steps[0]?.reason).toBe('That session is gone.');
    expect(log).toEqual([]);
  });

  it('still stops a picked candidate of a send step on its confirm card', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'send to the webhook',
      ports: { ...kit.ports, resolveArgs: webhookChoice },
      steps: [{ commandId: 'test.send', args: { sessionId: { spoken: 'webhook' } } }],
    });

    await store.getState().pickCandidate({ planId, stepIndex: 0, candidateIndex: 1 });

    expect(planOf()?.steps[0]?.status).toBe('needs');
    expect(planOf()?.steps[0]?.pending?.kind).toBe('confirm');
    expect(kit.log).toEqual([]);
  });
});

describe('cancel or replace while a step resolves', () => {
  it('skips the step and runs nothing when the plan is cancelled mid-resolve', async () => {
    const gate = gated();
    const running = store.getState().startPlan({
      utterance: 'mark the webhook one',
      ports: { ...kit.ports, resolveArgs: gate.resolver },
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'the webhook one' } } }],
    });
    const planId = planOf()?.id ?? '';

    await store.getState().cancelPlan({ planId });
    gate.release();
    await running;

    expect(statusesOf()).toEqual(['skipped']);
    expect(planOf()?.status).toBe('cancelled');
    expect(kit.log).toEqual([]);
  });

  it('drops the resolve result of an old plan when a new plan started', async () => {
    const gate = gated();
    const first = store.getState().startPlan({
      utterance: 'mark the webhook one',
      ports: { ...kit.ports, resolveArgs: gate.resolver },
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'the webhook one' } } }],
    });

    const secondId = await store.getState().startPlan({
      utterance: 'mark the payout one',
      ports: kit.ports,
      steps: [{ commandId: 'test.mark', args: { sessionId: A.id } }],
    });
    gate.release();
    await first;

    expect(planOf()?.id).toBe(secondId);
    expect(statusesOf()).toEqual(['done']);
    expect(kit.log).toEqual([`mark:${A.id}`]);
  });
});
