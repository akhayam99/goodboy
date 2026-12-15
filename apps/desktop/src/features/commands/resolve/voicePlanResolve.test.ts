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
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { ResolveArgs } from '../resolveArgs';
import { resolveSpokenArgs } from './resolveSpokenArgs';

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;
let kit: ReturnType<typeof voiceTestKit>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState({ ...fx.state, currentSessionId: fx.s2.id });
  kit = voiceTestKit({ store });
});

const portsWith = (resolveArgs: ResolveArgs) => ({ ...kit.ports, resolveArgs });

describe('names resolved by the app inside a plan', () => {
  it('keeps "this" on the session read at the start after the page changes', async () => {
    await store.getState().startPlan({
      planId: 'r1',
      utterance: 'open the rounding drift session then mark this one',
      ports: portsWith(resolveSpokenArgs),
      steps: [
        { commandId: 'test.navigate', args: { sessionId: { spoken: 'rounding drift' } } },
        { commandId: 'test.mark', args: { sessionId: { spoken: 'this' } } },
      ],
    });

    expect(store.getState().currentSessionId).toBe(fx.s1.id);
    expect(kit.log).toEqual([`navigate:${fx.s1.id}`, `mark:${fx.s2.id}`]);
  });

  it('hands "that" the session the step before touched', async () => {
    await store.getState().startPlan({
      planId: 'r2',
      utterance: 'mark the signatures session and mark that too',
      ports: portsWith(resolveSpokenArgs),
      steps: [
        { commandId: 'test.mark', args: { sessionId: { spoken: 'webhook signatures' } } },
        { commandId: 'test.mark', args: { sessionId: { spoken: 'that' } } },
      ],
    });

    expect(kit.log).toEqual([`mark:${fx.s3.id}`, `mark:${fx.s3.id}`]);
  });

  it('stops on two close names, then continues on the candidate that was picked', async () => {
    await store.getState().startPlan({
      planId: 'r3',
      utterance: 'mark the webhooks session',
      ports: portsWith(resolveSpokenArgs),
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'webhooks' } } }],
    });

    const pending = store.getState().voicePlan?.steps[0]?.pending;
    expect(pending?.kind === 'clarify' ? pending.candidates.map((c) => c.value) : []).toEqual([
      fx.s2.id,
      fx.s3.id,
    ]);
    expect(kit.log).toEqual([]);

    await store.getState().pickCandidate({ planId: 'r3', stepIndex: 0, candidateIndex: 1 });

    expect(kit.log).toEqual([`mark:${fx.s3.id}`]);
    expect(store.getState().voicePlan?.status).toBe('done');
  });

  it('fails the step in plain words when no session matches', async () => {
    await store.getState().startPlan({
      planId: 'r4',
      utterance: 'mark the kubernetes session',
      ports: portsWith(resolveSpokenArgs),
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'kubernetes' } } }],
    });

    const step = store.getState().voicePlan?.steps[0];
    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('No session matches "kubernetes".');
    expect(kit.log).toEqual([]);
  });

  it('drops the answer of an older plan when a newer one has started', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const slow: ResolveArgs = async (request) => {
      await gate;
      return resolveSpokenArgs(request);
    };

    const older = store.getState().startPlan({
      planId: 'old',
      utterance: 'mark the rounding drift session',
      ports: portsWith(slow),
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'rounding drift' } } }],
    });
    await store.getState().startPlan({
      planId: 'new',
      utterance: 'mark the signatures session',
      ports: portsWith(resolveSpokenArgs),
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'webhook signatures' } } }],
    });
    release();
    await older;

    expect(kit.log).toEqual([`mark:${fx.s3.id}`]);
    expect(store.getState().voicePlan?.id).toBe('new');
  });

  it('answers from the state it was given even when the store changes meanwhile', async () => {
    const state = store.getState();
    store.setState({ sessions: [] });

    const result = await resolveSpokenArgs({
      schema: { target: { kind: 'session' } },
      raw: { target: { spoken: 'rounding drift' } },
      picked: {},
      outcomes: [],
      screen: { sessionId: null },
      risk: 'read',
      state,
    });

    expect(result).toEqual({ kind: 'resolved', args: { target: fx.s1.id } });
  });
});
