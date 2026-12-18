vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  voiceTestKit,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import { hearTranscript } from './hearTranscript';
import type { VoiceTranscript } from './voiceTypes';
import { voiceTurnListOf } from './voiceTurnListOf';

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let heardTexts: string[];

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  heardTexts = [];
  const base = voiceTestKit({ store });
  kit = {
    ...base,
    ports: {
      ...base.ports,
      understand: async ({ text }) => {
        heardTexts.push(text);
        return null;
      },
    },
  };
});

type HearParams = {
  readonly transcript: VoiceTranscript;
};

const hear = ({ transcript }: HearParams) =>
  hearTranscript({
    transcript,
    getState: store.getState,
    loadPorts: () => Promise.resolve(kit.ports),
  });

const partial = { captureId: 'cap-1', language: 'it', isFinal: false } as const;

describe('a transcript from the mic', () => {
  it('shows a partial with its last two words apart and binds the capture', async () => {
    store.getState().voiceListen({ captureId: null });
    await hear({ transcript: { ...partial, text: 'apri la sessione del rounding' } });

    expect(store.getState().voiceHeard).toMatchObject({
      captureId: 'cap-1',
      said: 'apri la sessione ',
      partial: 'del rounding',
      language: 'it',
    });
    expect(store.getState().voiceLanguage.detected).toBe('it');
  });

  it('drops a transcript from another capture', async () => {
    store.getState().voiceListen({ captureId: 'cap-1' });
    await hear({ transcript: { ...partial, captureId: 'cap-0', text: 'old words' } });
    await hear({
      transcript: { ...partial, captureId: 'cap-0', isFinal: true, text: 'old words' },
    });

    expect(store.getState().voiceHeard?.said).toBe('');
    expect(heardTexts).toEqual([]);
  });

  it('sends the final words as a voice phrase in the heard language', async () => {
    store.getState().voiceListen({ captureId: 'cap-1' });
    await hear({ transcript: { ...partial, isFinal: true, text: 'archivia la sessione' } });

    expect(heardTexts).toEqual(['archivia la sessione']);
    expect(voiceTurnListOf({ state: store.getState() })[0]).toMatchObject({
      said: 'archivia la sessione',
      source: 'voice',
      languages: ['it'],
      status: 'failed',
    });
  });

  it('says it did not catch an empty final, and shows a final error in words', async () => {
    store.getState().voiceListen({ captureId: 'cap-1' });
    await hear({ transcript: { ...partial, isFinal: true, text: '  ' } });
    expect(store.getState().voiceHeard?.verdict).toBe('unheard');

    store.getState().voiceListen({ captureId: 'cap-2' });
    await hear({
      transcript: {
        ...partial,
        captureId: 'cap-2',
        isFinal: true,
        text: '',
        error: 'speech to text is not ready yet',
      },
    });
    expect(store.getState().voiceHeard).toMatchObject({
      verdict: 'failed',
      error: 'speech to text is not ready yet',
    });
  });
});
