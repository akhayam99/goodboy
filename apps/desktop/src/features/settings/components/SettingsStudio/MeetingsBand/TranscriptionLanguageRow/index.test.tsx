// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () => ({
  ...(await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
  emit: vi.fn(async () => undefined),
}));
vi.mock('../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { getSetting, setSetting } from '@goodboy/db';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStorySpies,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { useApplyTranscribeLanguage } from '../../../../../transcribe/hooks/useApplyTranscribeLanguage';
import { SETTING_TRANSCRIBE_LANGUAGE } from '../../../../../../shared/lib/transcribeLanguageSetting';
import { TranscriptionLanguageRow } from '.';

let useAppStore: StoryStore;

type ArgsParams = {
  readonly args: unknown;
};

const languageOf = ({ args }: ArgsParams): unknown =>
  typeof args === 'object' && args !== null && 'language' in args ? args.language : null;

const languagesSent = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'transcribe_set_language')
    .map((call) => languageOf({ args: call[1] }));

const picker = () => screen.getByRole('combobox', { name: 'Transcription language' });

const pick = async ({ name }: { readonly name: string }): Promise<void> => {
  fireEvent.click(picker());
  fireEvent.click(await screen.findByRole('option', { name }));
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  resetStorySpies();
  await resetStoryStore();
  await openStorySqlite();
  Object.defineProperty(window, '__TAURI_INTERNALS__', { configurable: true, value: {} });
  stubStoryInvoke({ transcribe_set_language: () => 'ok' });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('the Transcription language row', () => {
  it('starts on Auto when nothing was saved', async () => {
    render(<TranscriptionLanguageRow />);

    await waitFor(() => expect(picker().textContent).toContain('Auto'));
  });

  it('tells the engine and saves the language it was flipped to', async () => {
    render(<TranscriptionLanguageRow />);

    await pick({ name: 'Italian' });

    await waitFor(async () =>
      expect(await getSetting(storySqlite(), SETTING_TRANSCRIBE_LANGUAGE)).toBe('it'),
    );
    expect(languagesSent()).toEqual(['it']);
    expect(picker().textContent).toContain('Italian');
  });

  it('keeps the old choice and saves nothing when the engine refuses', async () => {
    stubStoryInvoke({
      transcribe_set_language: () => {
        throw new Error('no engine');
      },
    });
    useAppStore.setState({ reportError: vi.fn(async () => undefined) });
    render(<TranscriptionLanguageRow />);

    await pick({ name: 'English' });

    await waitFor(() => expect(picker().textContent).toContain('Auto'));
    expect(await getSetting(storySqlite(), SETTING_TRANSCRIBE_LANGUAGE)).toBeNull();
  });

  it('hides outside the desktop app', async () => {
    Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
    render(<TranscriptionLanguageRow />);

    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByRole('combobox')).toBeNull();
  });
});

describe('the transcription language at boot', () => {
  it('hands the stored language to the engine', async () => {
    await setSetting(storySqlite(), SETTING_TRANSCRIBE_LANGUAGE, 'it');

    renderHook(() => useApplyTranscribeLanguage());

    await waitFor(() => expect(languagesSent()).toContain('it'));
  });

  it('ignores a stored value it does not know', async () => {
    await setSetting(storySqlite(), SETTING_TRANSCRIBE_LANGUAGE, 'klingon');

    renderHook(() => useApplyTranscribeLanguage());

    await waitFor(() => expect(languagesSent()).toEqual(['auto']));
  });
});
