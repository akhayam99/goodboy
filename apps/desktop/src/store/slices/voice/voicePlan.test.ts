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
import { aSession } from '@goodboy/types/testing';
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

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ sessions: [A, B], currentSessionId: A.id });
  kit = voiceTestKit({ store, names: { 'the webhook one': B.id, 'the payout one': A.id } });
});

const planOf = () => store.getState().voicePlan;

const statusesOf = () => planOf()?.steps.map((step) => step.status);

describe('target identity', () => {
  it('writes to the session that was named, not the one on screen', async () => {
    await store.getState().startPlan({
      utterance: 'mark the webhook one',
      ports: kit.ports,
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'the webhook one' } } }],
    });

    expect(kit.log).toEqual([`mark:${B.id}`]);
  });

  it('keeps "this" on the session read at the start after the page changes between steps', async () => {
    await store.getState().startPlan({
      utterance: 'go to the webhook one then mark this',
      ports: kit.ports,
      steps: [
        { commandId: 'test.navigate', args: { sessionId: { spoken: 'the webhook one' } } },
        { commandId: 'test.mark', args: { sessionId: { spoken: 'this' } } },
      ],
    });

    expect(store.getState().currentSessionId).toBe(B.id);
    expect(kit.log).toEqual([`navigate:${B.id}`, `mark:${A.id}`]);
  });

  it('hands a later step the id an earlier step touched', async () => {
    await store.getState().startPlan({
      utterance: 'mark the webhook one then mark it again',
      ports: kit.ports,
      steps: [
        { commandId: 'test.mark', args: { sessionId: { spoken: 'the webhook one' } } },
        { commandId: 'test.mark', args: { sessionId: { from: 'step1' } } },
      ],
    });

    expect(kit.log).toEqual([`mark:${B.id}`, `mark:${B.id}`]);
  });
});

describe('first failure stops the plan', () => {
  it('fails the step with its reason, skips the tail and records both in the history', async () => {
    kit.failNext({ times: 1 });

    await store.getState().startPlan({
      utterance: 'mark, flake, mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.mark', args: { sessionId: B.id } },
        { commandId: 'test.flaky', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: A.id } },
      ],
    });

    expect(statusesOf()).toEqual(['done', 'failed', 'skipped']);
    expect(planOf()?.steps[1]?.reason).toBe('The host said no.');
    expect(planOf()?.status).toBe('failed');
    expect(kit.log).toEqual([`mark:${B.id}`, `flaky:${B.id}`]);
    const [entry] = voiceTurnListOf({ state: store.getState() });
    expect(voiceTurnListOf({ state: store.getState() })).toHaveLength(1);
    expect(entry?.status).toBe('failed');
    expect(entry?.steps.map((step) => step.status)).toEqual(['done', 'failed', 'skipped']);
    expect(entry?.outcome).toBe('Stopped at step 2: the host said no');
  });

  it('shows a command that throws as failed in plain words and leaves nothing done', async () => {
    await store.getState().startPlan({
      utterance: 'explode',
      ports: kit.ports,
      steps: [{ commandId: 'test.explode', args: { sessionId: B.id } }],
    });

    expect(planOf()?.steps[0]?.status).toBe('failed');
    expect(planOf()?.steps[0]?.reason).toBe(`Couldn't explode ${B.id}.`);
    expect(planOf()?.steps[0]?.outcome).toBeNull();
  });

  it('fails a step that names no command and one whose arguments the resolver cannot find', async () => {
    await store.getState().startPlan({
      utterance: 'nonsense',
      ports: kit.ports,
      steps: [
        { commandId: 'test.mark', args: { sessionId: { spoken: 'nobody' } } },
        { commandId: 'test.mark', args: { sessionId: A.id } },
      ],
    });

    expect(statusesOf()).toEqual(['failed', 'skipped']);
    expect(planOf()?.steps[0]?.reason).toBe("I can't find nobody.");
  });
});

describe('retry', () => {
  it('reruns the failed step on its stored target while the screen shows another session', async () => {
    kit.failNext({ times: 1 });
    const planP7 = await store.getState().startPlan({
      utterance: 'flake the webhook one',
      ports: kit.ports,
      steps: [{ commandId: 'test.flaky', args: { sessionId: { spoken: 'the webhook one' } } }],
    });
    store.setState({ currentSessionId: A.id });

    await store.getState().retryStep({ planId: planP7, stepIndex: 0 });

    expect(kit.log).toEqual([`flaky:${B.id}`, `flaky:${B.id}`]);
    expect(planOf()?.steps[0]?.status).toBe('done');
    expect(planOf()?.status).toBe('done');
  });

  it('keeps the old target when the spoken name now means something else', async () => {
    kit.failNext({ times: 1 });
    const planP8 = await store.getState().startPlan({
      utterance: 'flake the webhook one',
      ports: kit.ports,
      steps: [{ commandId: 'test.flaky', args: { sessionId: { spoken: 'the webhook one' } } }],
    });
    store.setState({ sessions: [A, { ...B, goal: 'Renamed' }] });

    await store.getState().retryStep({ planId: planP8, stepIndex: 0 });

    expect(kit.log.at(-1)).toBe(`flaky:${B.id}`);
  });

  it('continues with the tail the failure skipped and runs it in order', async () => {
    kit.failNext({ times: 1 });
    const planP9 = await store.getState().startPlan({
      utterance: 'mark, flake, mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.mark', args: { sessionId: B.id } },
        { commandId: 'test.flaky', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: A.id } },
      ],
    });

    await store.getState().retryStep({ planId: planP9, stepIndex: 1 });

    expect(kit.log).toEqual([`mark:${B.id}`, `flaky:${B.id}`, `flaky:${B.id}`, `mark:${A.id}`]);
    expect(statusesOf()).toEqual(['done', 'done', 'done']);
    expect(planOf()?.status).toBe('done');
  });

  it('shows the failure again when the retry fails too, and a thrown retry is not marked done', async () => {
    const planP10 = await store.getState().startPlan({
      utterance: 'explode',
      ports: kit.ports,
      steps: [{ commandId: 'test.explode', args: { sessionId: B.id } }],
    });

    await store.getState().retryStep({ planId: planP10, stepIndex: 0 });

    expect(kit.log).toEqual([`explode:${B.id}`, `explode:${B.id}`]);
    expect(planOf()?.steps[0]?.status).toBe('failed');
  });

  it('ignores a retry of a step that did not fail and a retry for an old plan', async () => {
    const planP11 = await store.getState().startPlan({
      utterance: 'mark',
      ports: kit.ports,
      steps: [{ commandId: 'test.mark', args: { sessionId: B.id } }],
    });

    await store.getState().retryStep({ planId: planP11, stepIndex: 0 });
    await store.getState().retryStep({ planId: 'old', stepIndex: 0 });

    expect(kit.log).toEqual([`mark:${B.id}`]);
  });
});

describe('an ambiguous name', () => {
  it('asks with at most three candidates and continues with the one picked', async () => {
    const candidates = [A.id, B.id, 'session-c', 'session-d'].map((id) => ({
      label: id,
      detail: null,
      value: id,
    }));
    kit = voiceTestKit({ store });
    const ports = {
      ...kit.ports,
      resolveArgs: (await import('../../storyHarness')).resolveArgsDouble({
        names: {},
        ambiguous: { webhook: { question: 'Which session?', candidates } },
      }),
    };

    const planP12 = await store.getState().startPlan({
      utterance: 'mark the webhook',
      ports,
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'webhook' } } }],
    });

    const pending = planOf()?.steps[0]?.pending;
    expect(planOf()?.status).toBe('needs');
    expect(pending?.kind === 'clarify' ? pending.candidates : []).toHaveLength(3);
    expect(kit.log).toEqual([]);

    await store.getState().pickCandidate({ planId: planP12, stepIndex: 0, candidateIndex: 1 });

    expect(kit.log).toEqual([`mark:${B.id}`]);
    expect(planOf()?.status).toBe('done');
  });

  it('ignores a pick that is not one of the candidates', async () => {
    kit = voiceTestKit({ store });
    const ports = {
      ...kit.ports,
      resolveArgs: (await import('../../storyHarness')).resolveArgsDouble({
        names: {},
        ambiguous: {
          webhook: {
            question: 'Which session?',
            candidates: [{ label: 'a', detail: null, value: A.id }],
          },
        },
      }),
    };
    const planP13 = await store.getState().startPlan({
      utterance: 'mark the webhook',
      ports,
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'webhook' } } }],
    });

    await store.getState().pickCandidate({ planId: planP13, stepIndex: 0, candidateIndex: 5 });

    expect(planOf()?.status).toBe('needs');
  });

  it('a number said in a hold begun before the question picks nothing, the next hold does', async () => {
    kit = voiceTestKit({ store });
    const ports = {
      ...kit.ports,
      resolveArgs: (await import('../../storyHarness')).resolveArgsDouble({
        names: {},
        ambiguous: {
          webhook: {
            question: 'Which session?',
            candidates: [A.id, B.id].map((id) => ({ label: id, detail: null, value: id })),
          },
        },
      }),
    };
    await store.getState().startPlan({
      utterance: 'mark the webhook',
      ports,
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'webhook' } } }],
    });
    const second = { control: { kind: 'pick', index: 2 } as const, said: 'two', ports };

    expect(await store.getState().runControl({ ...second, isLate: true })).toBe('loose');
    expect(kit.log).toEqual([]);
    expect(planOf()?.status).toBe('needs');

    expect(await store.getState().runControl(second)).toBe('ran');
    expect(kit.log).toEqual([`mark:${B.id}`]);
  });
});
