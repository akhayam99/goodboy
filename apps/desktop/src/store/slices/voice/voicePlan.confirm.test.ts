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
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const A = aSession({ goal: 'Refund the duplicate payout' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

type SessionArgs = {
  readonly sessionId: SessionId;
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let isBusyNow = false;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const askFirst = commandFromStoreWrite<SessionArgs>({
  command: {
    id: 'test.askFirst',
    phrases: { it: ['prova'], en: ['test'] },
    area: 'test',
    page: 'anywhere',
    args: { sessionId: { kind: 'session' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    pre: () => null,
    confirmNow: () =>
      isBusyNow ? { text: 'Agents are running. Stop them first?', verb: 'Stop and run' } : null,
    describe: ({ args }) => `Run ${args.sessionId}`,
    run: async ({ args }) => {
      kit.log.push(`askFirst:${args.sessionId}`);
      return { isOk: true, touched: [] };
    },
  },
});

let namedTarget = 'ledger-core';

const askNamed = commandFromStoreWrite<SessionArgs>({
  command: {
    id: 'test.askNamed',
    phrases: { it: ['prova'], en: ['test'] },
    area: 'test',
    page: 'anywhere',
    args: { sessionId: { kind: 'session' } },
    effect: 'delete',
    risk: 'confirm',
    undo: 'none',
    pre: () => null,
    describe: () => `Clean up ${namedTarget}`,
    run: async () => {
      kit.log.push(`askNamed:${namedTarget}`);
      return { isOk: true, touched: [] };
    },
  },
});

let askCalls = 0;

const askLate = commandFromStoreWrite<SessionArgs>({
  command: {
    id: 'test.askLate',
    phrases: { it: ['prova'], en: ['test'] },
    area: 'test',
    page: 'anywhere',
    args: { sessionId: { kind: 'session' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    pre: () => null,
    confirmNow: () => {
      askCalls += 1;
      return askCalls > 1 ? { text: 'Now it asks', verb: 'Run' } : null;
    },
    describe: ({ args }) => `Run late ${args.sessionId}`,
    run: async ({ args }) => {
      kit.log.push(`askLate:${args.sessionId}`);
      return { isOk: true, touched: [] };
    },
  },
});

beforeEach(async () => {
  await resetStoryStore();
  isBusyNow = false;
  askCalls = 0;
  namedTarget = 'ledger-core';
  store.setState({ sessions: [A, B], currentSessionId: A.id });
  kit = voiceTestKit({ store, extra: [askFirst, askLate, askNamed] });
});

const planOf = () => store.getState().voicePlan;

describe('a yes covers only what the card said', () => {
  it('refuses when the words of the card changed, then asks with the new words', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'clean up',
      ports: kit.ports,
      steps: [{ commandId: 'test.askNamed', args: { sessionId: A.id } }],
    });
    namedTarget = 'payments-api';

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(kit.log).toEqual([]);
    expect(planOf()?.steps[0]?.reason).toBe('That changed since you saw it. Say it again.');

    await store.getState().retryStep({ planId, stepIndex: 0 });

    expect(planOf()?.steps[0]?.pending).toMatchObject({ text: 'Clean up payments-api' });
    expect(kit.log).toEqual([]);

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(kit.log).toEqual(['askNamed:payments-api']);
  });
});

describe('a confirm command never runs without an explicit confirm', () => {
  it('stops on the card with the text and verb and runs only after confirmStep', async () => {
    const planC1 = await store.getState().startPlan({
      utterance: 'mark then send',
      ports: kit.ports,
      steps: [
        { commandId: 'test.mark', args: { sessionId: B.id } },
        { commandId: 'test.send', args: { sessionId: B.id } },
      ],
    });

    expect(planOf()?.status).toBe('needs');
    expect(planOf()?.steps[1]?.pending).toEqual({
      kind: 'confirm',
      text: `Send to ${B.id}`,
      verb: 'Send',
    });
    expect(kit.log).toEqual([`mark:${B.id}`]);

    await store.getState().confirmStep({ planId: planC1, stepIndex: 1 });

    expect(kit.log).toEqual([`mark:${B.id}`, `send:${B.id}`]);
    expect(planOf()?.status).toBe('done');
  });

  it('treats the class of the effect as the floor even when the command says read', async () => {
    await store.getState().startPlan({
      utterance: 'send',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });

    expect(kit.log).toEqual([]);
    expect(planOf()?.steps[0]?.status).toBe('needs');
  });

  it('ignores a confirm for another plan, another step, or a step that asks nothing', async () => {
    const planC3 = await store.getState().startPlan({
      utterance: 'mark then send',
      ports: kit.ports,
      steps: [
        { commandId: 'test.mark', args: { sessionId: B.id } },
        { commandId: 'test.send', args: { sessionId: B.id } },
      ],
    });

    await store.getState().confirmStep({ planId: 'other', stepIndex: 1 });
    await store.getState().confirmStep({ planId: planC3, stepIndex: 0 });
    await store.getState().confirmStep({ planId: planC3, stepIndex: 7 });

    expect(kit.log).toEqual([`mark:${B.id}`]);
    expect(planOf()?.steps[1]?.status).toBe('needs');
  });

  it('asks again on a retry, so a failed send never repeats without a new confirm', async () => {
    kit.failNext({ times: 1 });
    const planC4 = await store.getState().startPlan({
      utterance: 'send',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    await store.getState().confirmStep({ planId: planC4, stepIndex: 0 });
    expect(planOf()?.steps[0]?.status).toBe('failed');

    await store.getState().retryStep({ planId: planC4, stepIndex: 0 });

    expect(planOf()?.steps[0]?.status).toBe('needs');
    expect(kit.log).toEqual([`send:${B.id}`]);

    await store.getState().confirmStep({ planId: planC4, stepIndex: 0 });

    expect(kit.log).toEqual([`send:${B.id}`, `send:${B.id}`]);
    expect(planOf()?.status).toBe('done');
  });

  it('asks when the command says so for the state it finds, and runs at once when it does not', async () => {
    isBusyNow = true;
    await store.getState().startPlan({
      utterance: 'run',
      ports: kit.ports,
      steps: [{ commandId: 'test.askFirst', args: { sessionId: B.id } }],
    });

    expect(planOf()?.steps[0]?.pending).toEqual({
      kind: 'confirm',
      text: 'Agents are running. Stop them first?',
      verb: 'Stop and run',
    });
    expect(kit.log).toEqual([]);

    isBusyNow = false;
    await store.getState().startPlan({
      utterance: 'run',
      ports: kit.ports,
      steps: [{ commandId: 'test.askFirst', args: { sessionId: B.id } }],
    });

    expect(kit.log).toEqual([`askFirst:${B.id}`]);
  });
});

describe('the executor asserts the confirm itself', () => {
  it('throws instead of running a command that asks for a confirm it never got', async () => {
    await expect(
      store.getState().startPlan({
        utterance: 'run late',
        ports: kit.ports,
        steps: [{ commandId: 'test.askLate', args: { sessionId: B.id } }],
      }),
    ).rejects.toThrow('explicit confirm');

    expect(kit.log).toEqual([]);
    expect(planOf()?.steps[0]?.status).toBe('failed');
    expect(planOf()?.steps[0]?.reason).toBe(
      'A confirm command can only run after an explicit confirm.',
    );
  });
});

describe('cancel keeps only the latest plan', () => {
  it('skips what has not started when the plan waits on a confirm, and a later confirm does nothing', async () => {
    const planL1 = await store.getState().startPlan({
      utterance: 'send then mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.send', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: B.id } },
      ],
    });

    await store.getState().cancelPlan({ planId: planL1 });
    await store.getState().confirmStep({ planId: planL1, stepIndex: 0 });

    expect(planOf()?.status).toBe('cancelled');
    expect(planOf()?.steps.map((step) => step.status)).toEqual(['skipped', 'skipped']);
    expect(kit.log).toEqual([]);
  });

  it('lets the running step finish and report, and starts none after it', async () => {
    const running = store.getState().startPlan({
      utterance: 'hold then mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.hold', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: B.id } },
      ],
    });
    await vi.waitFor(() => expect(kit.log).toEqual([`hold:start:${B.id}`]));

    await store.getState().cancelPlan({ planId: planOf()?.id ?? '' });
    kit.release();
    await running;

    expect(planOf()?.steps.map((step) => step.status)).toEqual(['done', 'skipped']);
    expect(kit.log).toEqual([`hold:start:${B.id}`, `hold:end:${B.id}`]);
    expect(voiceTurnListOf({ state: store.getState() })).toHaveLength(1);
  });

  it('drops the late answer of an old plan from the screen and keeps it in the history', async () => {
    const first = store.getState().startPlan({
      utterance: 'hold then mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.hold', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: B.id } },
      ],
    });
    await vi.waitFor(() => expect(kit.log).toEqual([`hold:start:${B.id}`]));
    const firstId = planOf()?.id ?? '';

    const secondId = await store.getState().startPlan({
      utterance: 'mark',
      ports: kit.ports,
      steps: [{ commandId: 'test.mark', args: { sessionId: A.id } }],
    });
    kit.release();
    await first;

    expect(planOf()?.id).toBe(secondId);
    expect(planOf()?.steps.map((step) => step.status)).toEqual(['done']);
    expect(kit.log).toEqual([`hold:start:${B.id}`, `mark:${A.id}`, `hold:end:${B.id}`]);
    expect(
      voiceTurnListOf({ state: store.getState() })
        .map((entry) => entry.id)
        .sort(),
    ).toEqual([firstId, secondId].sort());
  });

  it('ignores a cancel for a plan that is not the current one', async () => {
    await store.getState().startPlan({
      utterance: 'send',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });

    await store.getState().cancelPlan({ planId: 'old' });

    expect(planOf()?.status).toBe('needs');
  });
});
