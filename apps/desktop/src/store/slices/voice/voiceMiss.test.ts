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

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let ports: VoicePorts;

const MISS = 'are any agents running right now';

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ ...northwindFixture().state });
  ports = {
    ...voiceTestKit({ store, extra: commandMap }).ports,
    resolveArgs: resolveSpokenArgs,
    understand: async () => null,
  };
});

type SayParams = {
  readonly text: string;
};

const say = async ({ text }: SayParams) =>
  store.getState().submitUtterance({ text, language: null, source: 'typed', ports });

describe('a miss offers the two nearest commands', () => {
  it('keeps two commands near the words, each with a phrase that works', async () => {
    expect(await say({ text: MISS })).toBe('notUnderstood');

    const nearest = store.getState().voiceHeard?.nearest ?? [];
    expect(nearest).toHaveLength(2);
    expect(nearest.map((near) => near.commandId)).toContain('ask.running');
    expect(nearest.every((near) => near.phrase !== '' && near.label !== '')).toBe(true);
  });

  it('runs the picked command for the phrase it missed', async () => {
    await say({ text: MISS });
    const heardId = store.getState().voiceHeard?.id ?? '';

    const planId = await store.getState().runNearest({ heardId, commandId: 'ask.running', ports });

    const plan = store.getState().voicePlan;
    expect(plan?.id).toBe(planId);
    expect(plan?.steps[0]?.commandId).toBe('ask.running');
    expect(plan?.utterance).toBe(MISS);
    expect(store.getState().voiceHeard?.verdict).toBe('planned');
  });

  it('ignores a pick for an older phrase or a command it did not offer', async () => {
    await say({ text: MISS });
    const oldId = store.getState().voiceHeard?.id ?? '';
    await say({ text: 'zzz qqq' });

    expect(
      await store.getState().runNearest({ heardId: oldId, commandId: 'ask.running', ports }),
    ).toBeNull();
    const heardId = store.getState().voiceHeard?.id ?? '';
    expect(
      await store.getState().runNearest({ heardId, commandId: 'theme.set', ports }),
    ).toBeNull();
    expect(store.getState().voicePlan).toBeNull();
  });

  it('offers nothing when no word is near any phrase, and Ask in chat stays', async () => {
    await say({ text: 'zzz qqq' });

    expect(store.getState().voiceHeard?.nearest).toEqual([]);
  });
});
