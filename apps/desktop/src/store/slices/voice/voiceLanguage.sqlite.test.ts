vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { offeredLanguagesOf } from '../../../features/voice/offeredLanguagesOf';
import { hearTranscript } from '../../../features/voice/hearTranscript';
import type { VoiceTranscript } from '../../../features/voice/voiceTypes';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

let store: StoryStore;

const FINAL: VoiceTranscript = {
  captureId: 'cap-1',
  committed: 'apri il calendario',
  pendingWords: '',
  language: 'it',
  settled: 'it',
  isFinal: true,
};

type HearParams = {
  readonly transcript: VoiceTranscript;
};

const hear = ({ transcript }: HearParams): Promise<void> => {
  const { ports } = voiceTestKit({ store });
  return hearTranscript({
    transcript,
    getState: store.getState,
    loadPorts: () => Promise.resolve(ports),
  });
};

const restart = async (): Promise<void> => {
  await resetStoryStore();
  expect(store.getState().voiceLanguage.settled).toBeNull();
  await store.getState().loadVoiceLanguage();
};

const offered = () => offeredLanguagesOf({ spoken: store.getState().voiceLanguage.spoken });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
});

describe('the language Goodboy settled on', () => {
  it('survives a restart and is named in Settings', async () => {
    await hear({ transcript: FINAL });
    await vi.waitFor(() => expect(store.getState().voiceLanguage.spoken).toEqual(['it']));

    await restart();

    expect(store.getState().voiceLanguage).toEqual({
      choice: 'auto',
      detected: 'it',
      settled: 'it',
      spoken: ['it'],
    });
  });

  it('offers Italian and English first, and a third language once it was spoken', async () => {
    expect(offered()).toEqual(['it', 'en']);

    await hear({ transcript: { ...FINAL, language: 'de', settled: 'it' } });
    await vi.waitFor(() => expect(offered()).toEqual(['it', 'en', 'de']));
    await restart();

    expect(offered()).toEqual(['it', 'en', 'de']);
    expect(store.getState().voiceLanguage.settled).toBe('it');
  });

  it('learns nothing from an empty, failed or unfinished transcript, or from auto', async () => {
    await hear({ transcript: { ...FINAL, committed: ' ' } });
    await hear({ transcript: { ...FINAL, error: 'the microphone was unplugged' } });
    await hear({ transcript: { ...FINAL, isFinal: false } });
    await store.getState().noteVoiceLanguage({ language: 'auto', settled: null });

    expect(store.getState().voiceLanguage).toMatchObject({ settled: null, spoken: [] });
  });

  it('keeps what another window already saved', async () => {
    await store.getState().saveSetting('voice.spokenLanguages', 'fr');
    await store.getState().noteVoiceLanguage({ language: 'es', settled: null });

    expect(offered()).toEqual(['it', 'en', 'fr', 'es']);
  });

  it('keeps the old value when the save fails and saves on the next phrase', async () => {
    injectDbFault({ match: /INSERT INTO settings/ });
    await store.getState().noteVoiceLanguage({ language: 'it', settled: 'it' });
    expect(store.getState().voiceLanguage).toMatchObject({ settled: null, spoken: [] });
    await vi.waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe(
        "Couldn't save the language you spoke",
      ),
    );

    await store.getState().noteVoiceLanguage({ language: 'it', settled: 'it' });
    expect(store.getState().voiceLanguage).toMatchObject({ settled: 'it', spoken: ['it'] });
  });
});
