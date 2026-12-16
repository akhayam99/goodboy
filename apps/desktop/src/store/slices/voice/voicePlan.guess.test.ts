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
import { understandUtterance } from './understandUtterance';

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
  kit = voiceTestKit({ store });
});

const planOf = () => store.getState().voicePlan;

describe('a plan the model guessed', () => {
  it('waits for a yes before a change and runs it only after confirmStep', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'segna quella dei webhook',
      ports: kit.ports,
      isGuessed: true,
      steps: [{ commandId: 'test.mark', args: { sessionId: B.id } }],
    });

    expect(kit.log).toEqual([]);
    expect(planOf()?.steps[0]?.pending).toEqual({
      kind: 'confirm',
      text: 'Run this?',
      verb: 'Mark',
      isGuess: true,
    });

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(kit.log).toEqual([`mark:${B.id}`]);
    expect(planOf()?.status).toBe('done');
  });

  it('leaves everything as it was when the developer cancels', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'segna quella dei webhook',
      ports: kit.ports,
      isGuessed: true,
      steps: [{ commandId: 'test.mark', args: { sessionId: B.id } }],
    });

    await store.getState().cancelPlan({ planId });

    expect(kit.log).toEqual([]);
    expect(planOf()?.status).toBe('cancelled');
  });

  it('moves around at once, since going somewhere changes nothing', async () => {
    await store.getState().startPlan({
      utterance: 'portami su quella dei webhook',
      ports: kit.ports,
      isGuessed: true,
      steps: [{ commandId: 'test.navigate', args: { sessionId: B.id } }],
    });

    expect(kit.log).toEqual([`navigate:${B.id}`]);
    expect(planOf()?.status).toBe('done');
  });

  it('asks again on a retry after the confirmed change failed', async () => {
    kit.failNext({ times: 1 });
    const planId = await store.getState().startPlan({
      utterance: 'segna quella dei webhook',
      ports: kit.ports,
      isGuessed: true,
      steps: [{ commandId: 'test.flaky', args: { sessionId: B.id } }],
    });
    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(planOf()?.steps[0]?.status).toBe('failed');

    await store.getState().retryStep({ planId, stepIndex: 0 });

    expect(planOf()?.steps[0]?.pending?.kind).toBe('confirm');
  });

  it('runs a change at once when the words matched a phrase without the model', async () => {
    await store.getState().startPlan({
      utterance: 'segna quella dei webhook',
      ports: kit.ports,
      steps: [{ commandId: 'test.mark', args: { sessionId: B.id } }],
    });

    expect(kit.log).toEqual([`mark:${B.id}`]);
  });

  it('marks only the plans that came from the model as guessed', async () => {
    const steps = [{ commandId: 'test.mark' as const, args: { sessionId: B.id } }];
    const route = await understandUtterance({
      text: 'qualcosa che nessuna frase conosce',
      language: 'it',
      ports: { ...kit.ports, understand: async () => null },
      coordinate: async () => ({ kind: 'steps', steps }),
    });

    expect(route).toEqual({ kind: 'steps', steps, isGuessed: true });
  });

  it('drops a guessed plan that answers a send with a command that asks nothing', async () => {
    const route = await understandUtterance({
      text: 'manda il riepilogo a Robin Hale',
      language: 'it',
      ports: { ...kit.ports, understand: async () => null },
      coordinate: async () => ({
        kind: 'steps',
        steps: [{ commandId: 'test.mark', args: { sessionId: B.id } }],
      }),
    });

    expect(route).toEqual({ kind: 'notUnderstood' });
    expect(kit.log).toEqual([]);
  });

  it('keeps a guessed send when its command asks before it runs', async () => {
    const steps = [{ commandId: 'test.send', args: { sessionId: B.id } }];
    const route = await understandUtterance({
      text: 'manda il riepilogo a Robin Hale',
      language: 'it',
      ports: { ...kit.ports, understand: async () => null },
      coordinate: async () => ({ kind: 'steps', steps }),
    });

    expect(route).toEqual({ kind: 'steps', steps, isGuessed: true });
  });

  it('keeps one step when the model repeats the same step for one thing said', async () => {
    const step = { commandId: 'test.navigate', args: { sessionId: B.id } };
    const route = await understandUtterance({
      text: 'vai indietro di una settimana',
      language: 'it',
      ports: { ...kit.ports, understand: async () => null },
      coordinate: async () => ({ kind: 'steps', steps: [step, step, step] }),
    });

    expect(route).toEqual({ kind: 'steps', steps: [step], isGuessed: true });
  });
});
