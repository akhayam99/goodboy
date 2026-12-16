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
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { latestProjectNameOf } from '../../../features/voice/latestProjectNameOf';
import { latestSessionOf } from '../../../features/voice/latestSessionOf';
import { voiceExamplesOf } from '../../../features/voice/voiceExamplesOf';

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const fx = northwindFixture();
  store.setState({ ...fx.state, currentSessionId: fx.s1.id });
});

const examplesNow = () => {
  const state = store.getState();
  return voiceExamplesOf({
    goal: latestSessionOf({ state })?.goal ?? null,
    project: latestProjectNameOf({ state }),
  });
};

const phrasesNow = (): ReadonlyArray<string> =>
  examplesNow().flatMap((group) => group.examples.map((example) => example.phrase));

describe('the first examples on the empty Voice page', () => {
  it('starts with questions, names real work, and shows six at most', () => {
    const groups = examplesNow();
    const phrases = phrasesNow();
    const state = store.getState();

    expect(groups[0]?.area).toBe('questions');
    expect(phrases.length).toBeLessThanOrEqual(6);
    expect(phrases.some((phrase) => phrase.includes(latestSessionOf({ state })?.goal ?? '?'))).toBe(
      true,
    );
    expect(phrases.some((phrase) => phrase.includes(latestProjectNameOf({ state }) ?? '?'))).toBe(
      true,
    );
    expect(phrases.some((phrase) => /\ball\b|archive the finished/.test(phrase))).toBe(false);
  });

  it('keeps to the questions and the look when the workspace is empty', () => {
    store.setState({ sessions: [], projects: [] });

    expect(examplesNow().map((group) => group.area)).toEqual(['questions', 'look']);
  });

  it('runs every example on the fast lane, without the model', async () => {
    const misses: string[] = [];
    for (const phrase of phrasesNow()) {
      const understand = vi.fn(async () => null);
      const ports: VoicePorts = {
        ...voiceTestKit({ store, extra: commandMap }).ports,
        resolveArgs: resolveSpokenArgs,
        understand,
      };
      await store
        .getState()
        .submitUtterance({ text: phrase, language: null, source: 'typed', ports });
      const plan = store.getState().voicePlan;
      if (understand.mock.calls.length > 0 || plan === null || plan.utterance !== phrase) {
        misses.push(phrase);
      }
      if (plan !== null && (plan.status === 'needs' || plan.status === 'running')) {
        await store.getState().cancelPlan({ planId: plan.id });
      }
    }

    expect(misses).toEqual([]);
  });
});
