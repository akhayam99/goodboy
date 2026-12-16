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

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ ...northwindFixture().state });
});

type SayParams = {
  readonly text: string;
};

const say = async ({ text }: SayParams) => {
  const understand = vi.fn(async () => null);
  const ports: VoicePorts = {
    ...voiceTestKit({ store, extra: commandMap }).ports,
    resolveArgs: resolveSpokenArgs,
    understand,
  };
  await store.getState().submitUtterance({ text, language: null, source: 'typed', ports });
  return { understand, commandId: store.getState().voicePlan?.steps[0]?.commandId ?? null };
};

describe('what needs me is a question, the next one is a jump', () => {
  it.each([
    'cosa mi aspetta',
    'cosa mi aspetta adesso',
    'cosa ha bisogno di me',
    'what needs me next',
  ])('"%s" answers without leaving the page', async (text) => {
    const before = store.getState().currentSessionId;

    const { understand, commandId } = await say({ text });

    expect(understand).not.toHaveBeenCalled();
    expect(commandId).toBe('ask.needsMe');
    expect(store.getState().currentSessionId).toBe(before);
  });

  it.each(['portami alla prossima', 'take me to the next one'])(
    '"%s" goes to the next session that needs you',
    async (text) => {
      const { understand, commandId } = await say({ text });

      expect(understand).not.toHaveBeenCalled();
      expect(commandId).toBe('session.nextNeedsYou');
    },
  );
});
