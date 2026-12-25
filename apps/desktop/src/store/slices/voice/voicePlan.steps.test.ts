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
import { commandFromStoreWrite } from '../../../features/commands/wrap/commandFromStoreWrite';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

const A = aSession({ goal: 'Refund the duplicate payout' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

type SessionArgs = {
  readonly sessionId: SessionId;
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let headOf: Readonly<Record<string, string>> = {};

const merge = commandFromStoreWrite<SessionArgs>({
  command: {
    id: 'test.merge',
    phrases: { it: ['prova'], en: ['test'] },
    area: 'test',
    page: 'anywhere',
    args: { sessionId: { kind: 'session' } },
    effect: 'host',
    risk: 'confirm',
    undo: 'none',
    verb: 'Merge',
    pre: () => null,
    seen: ({ args }) => ({ head: headOf[args.sessionId] ?? 'first' }),
    describe: ({ args }) => `Merge ${args.sessionId === A.id ? '#318' : '#57'}`,
    run: async ({ args, seen }) => {
      kit.log.push(`merge:${args.sessionId === A.id ? '#318' : '#57'}:${seen?.['head']}`);
      return { isOk: true, touched: [] };
    },
  },
});

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  headOf = {};
  store.setState({ sessions: [A, B], currentSessionId: A.id });
  kit = voiceTestKit({ store, extra: [merge] });
});

const planOf = () => store.getState().voicePlan;

const mergeBoth = () =>
  store.getState().startPlan({
    utterance: 'merge 318 and 57',
    ports: kit.ports,
    steps: [
      { commandId: 'test.merge', args: { sessionId: A.id } },
      { commandId: 'test.merge', args: { sessionId: B.id } },
    ],
  });

describe('the steps of a phrase are named before they run', () => {
  it('gives a waiting step its words while an earlier one asks', async () => {
    await store.getState().startPlan({
      utterance: 'send then mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.send', args: { sessionId: A.id } },
        { commandId: 'test.mark', args: { sessionId: B.id } },
      ],
    });

    expect(planOf()?.steps[1]).toMatchObject({ status: 'waiting', describe: `Mark ${B.id}` });
    expect(planOf()?.steps[1]?.resolved).toBeNull();
    expect(kit.log).toEqual([]);
  });

  it('leaves a step that points to an earlier one without words, never with the wrong ones', async () => {
    await store.getState().startPlan({
      utterance: 'send, then mark it',
      ports: kit.ports,
      steps: [
        { commandId: 'test.send', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: { from: 'step1' } } },
        { commandId: 'test.mark', args: { sessionId: { spoken: 'it' } } },
      ],
    });

    expect(
      planOf()
        ?.steps.slice(1)
        .map((step) => step.describe),
    ).toEqual([null, null]);
  });
});

describe('one question for steps of the same kind', () => {
  it('names each of them, and one yes runs them all', async () => {
    const planId = await mergeBoth();

    expect(planOf()?.steps[0]?.pending).toMatchObject({
      text: 'Merge #318',
      covers: [{ index: 1, text: 'Merge #57' }],
    });
    expect(kit.log).toEqual([]);

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(kit.log).toEqual(['merge:#318:first', 'merge:#57:first']);
    expect(planOf()?.status).toBe('done');
  });

  it('asks again for a step that changed after the yes', async () => {
    const planId = await mergeBoth();
    headOf = { [B.id]: 'second' };

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(kit.log).toEqual(['merge:#318:first']);
    expect(planOf()?.steps[1]).toMatchObject({
      status: 'needs',
      isConfirmed: false,
      pending: { text: 'Merge #57' },
    });

    await store.getState().confirmStep({ planId, stepIndex: 1 });

    expect(kit.log).toEqual(['merge:#318:first', 'merge:#57:second']);
  });

  it('never covers a step of another kind, nor one that runs only after a failure', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'merge 318, send, and merge 57 if it fails',
      ports: kit.ports,
      steps: [
        { commandId: 'test.merge', args: { sessionId: A.id } },
        { commandId: 'test.send', args: { sessionId: B.id } },
        {
          commandId: 'test.merge',
          args: { sessionId: B.id },
          onlyIf: { index: 0, outcome: 'failed' },
        },
      ],
    });

    const pending = planOf()?.steps[0]?.pending;
    expect(pending?.kind === 'confirm' ? pending.covers : 'none').toBeUndefined();

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(kit.log).toEqual(['merge:#318:first']);
    expect(planOf()?.steps[1]?.status).toBe('needs');
  });

  it('runs nothing after a no', async () => {
    const planId = await mergeBoth();

    await store.getState().cancelPlan({ planId });
    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(kit.log).toEqual([]);
    expect(planOf()?.steps.map((step) => step.status)).toEqual(['skipped', 'skipped']);
  });

  it('forgets the yes for the rest when an earlier step fails, and a retry asks for both', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'send to both',
      ports: kit.ports,
      steps: [
        { commandId: 'test.send', args: { sessionId: A.id } },
        { commandId: 'test.send', args: { sessionId: B.id } },
      ],
    });
    kit.failNext({ times: 1 });
    await store.getState().confirmStep({ planId, stepIndex: 0 });
    expect(planOf()?.steps.map((step) => step.status)).toEqual(['failed', 'skipped']);

    await store.getState().retryStep({ planId, stepIndex: 0 });

    expect(planOf()?.steps.map((step) => step.status)).toEqual(['needs', 'waiting']);
    expect(planOf()?.steps[1]?.grant ?? null).toBeNull();
    expect(kit.log).toEqual([`send:${A.id}`]);

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(kit.log).toEqual([`send:${A.id}`, `send:${A.id}`, `send:${B.id}`]);
  });
});
