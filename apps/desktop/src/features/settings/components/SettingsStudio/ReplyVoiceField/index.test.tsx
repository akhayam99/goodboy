// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ModelStatus } from '../../../../../shared/speechModel/transcribeTypes';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { NAMES } from '../../../../../shared/utils/names';
import type { ReplyVoice } from '../../../../voice/reply/replyTypes';
import { aReplyVoice } from '../../../../voice/testing/aReplyVoice';
import { SETTING_VOICE_REPLY } from '../../../settings';
import { ReplyVoiceField } from '.';

let store: StoryStore;
let voices: ReadonlyArray<ReplyVoice> = [];
let revision = 1;

type MoveParams = {
  readonly language: string;
  readonly patch: Partial<ModelStatus>;
};

const move = ({ language, patch }: MoveParams): ReplyVoice | undefined => {
  revision += 1;
  voices = voices.map((voice) =>
    voice.language === language
      ? { ...voice, model: { ...voice.model, ...patch, revision } }
      : voice,
  );
  return voices.find((voice) => voice.language === language);
};

const languageIn = (args: unknown): string =>
  String(typeof args === 'object' && args !== null ? Reflect.get(args, 'language') : '');

const languagesIn = (args: unknown): ReadonlyArray<string> => {
  const languages: unknown =
    typeof args === 'object' && args !== null ? Reflect.get(args, 'languages') : null;
  return Array.isArray(languages) ? languages.map(String) : [];
};

const startInTurn = (args: unknown): ReadonlyArray<ReplyVoice> => {
  languagesIn(args).forEach((language, index) =>
    move({ language, patch: { state: index === 0 ? 'downloading' : 'queued', doneBytes: 0 } }),
  );
  return voices;
};

const cancelAll = (): ReadonlyArray<ReplyVoice> => {
  for (const { language, model } of voices) {
    if (model.state === 'downloading' || model.state === 'queued') {
      move({ language, patch: { state: 'idle' } });
    }
  }
  return voices;
};

type StatusParams = {
  readonly support?: 'supported' | 'unsupported';
};

const engine = ({ support = 'supported' }: StatusParams): void =>
  stubStoryInvoke({
    voice_reply_status: () => ({ support, voices }),
    voice_reply_model_download: startInTurn,
    voice_reply_model_cancel: cancelAll,
    voice_reply_model_remove: (args: unknown) =>
      move({ language: languageIn(args), patch: { state: 'idle' } }),
  });

const downloadsAsked = (): ReadonlyArray<ReadonlyArray<string>> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'voice_reply_model_download')
    .map((call) => languagesIn(call[1]));

const cancelsAsked = (): number =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === 'voice_reply_model_cancel').length;

const languagesSentTo = (command: string): ReadonlyArray<string> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === command)
    .map((call) => languageIn(call[1]));

const toggle = () => screen.getByRole('switch', { name: NAMES.replyVoice });

const press = async (name: string): Promise<void> => {
  await userEvent.setup().click(screen.getByRole('button', { name }));
};

const show = async (): Promise<void> => {
  await act(async () => store.getState().loadReplyVoices());
  render(<ReplyVoiceField />);
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  revision = 1;
  voices = [aReplyVoice({ language: 'it' }), aReplyVoice({ language: 'en' })];
  store.setState({
    settings: {},
    voiceReplyVoices: null,
    voiceLanguage: { choice: 'auto', detected: null, settled: null, spoken: [] },
  });
  engine({});
});

afterEach(cleanup);

describe('the reply voice in Settings', () => {
  it('draws no row while the app has not read the status', () => {
    const { container } = render(<ReplyVoiceField />);

    expect(container.textContent).toBe('');
  });

  it('draws no row on a Mac that cannot do it', async () => {
    engine({ support: 'unsupported' });
    await show();

    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('draws no row while no voice is published', async () => {
    voices = [aReplyVoice({ language: 'it', state: 'unpublished' })];
    await show();

    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('starts off, and the first turn on downloads each language speech listens for', async () => {
    voices = [...voices, aReplyVoice({ language: 'de' })];
    await show();
    expect(toggle().getAttribute('aria-checked')).toBe('false');
    expect(downloadsAsked()).toEqual([]);

    await userEvent.setup().click(toggle());

    await waitFor(() => expect(downloadsAsked()).toEqual([['it', 'en']]));
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    await screen.findByText('Downloading the Italian voice, 0% of 657 MB. Next: English.');
  });

  it.each([
    ['spoken', { choice: 'auto', spoken: ['fr'] }],
    ['picked', { choice: 'fr', spoken: [] }],
  ] as const)(
    'says that French stays written when it is %s, and downloads no voice for it',
    async (_, language) => {
      voices = [...voices, aReplyVoice({ language: 'fr', state: 'unpublished' })];
      store.setState({ voiceLanguage: { detected: null, settled: null, ...language } });
      await show();
      screen.getByText('Replies in French stay written.');

      await userEvent.setup().click(toggle());

      await waitFor(() => expect(downloadsAsked()).toEqual([['it', 'en']]));
    },
  );

  it('says nothing about French to a person who does not use it', async () => {
    voices = [...voices, aReplyVoice({ language: 'fr', state: 'unpublished' })];
    await show();

    expect(screen.queryByText(/stay written/)).toBeNull();
  });

  it('follows the percent and drops an older report', async () => {
    await show();
    await userEvent.setup().click(toggle());
    await screen.findByText('Downloading the Italian voice, 0% of 657 MB. Next: English.');
    const newer = move({ language: 'it', patch: { doneBytes: 460_000_000 } });
    const older = aReplyVoice({ language: 'it', state: 'downloading', revision: 1 });
    act(() => {
      if (newer !== undefined) {
        store.getState().noteReplyVoice({ voice: newer });
      }
      store.getState().noteReplyVoice({ voice: older });
    });

    await screen.findByText('Downloading the Italian voice, 66% of 657 MB. Next: English.');
  });

  it('goes back to off when the first download is cancelled', async () => {
    await show();
    await userEvent.setup().click(toggle());
    await screen.findByRole('button', { name: 'Cancel download' });

    await press('Cancel download');

    await waitFor(() => expect(cancelsAsked()).toBe(1));
    await waitFor(() => expect(screen.queryByRole('button')).toBeNull());
    expect(toggle().getAttribute('aria-checked')).toBe('false');
  });

  it('keeps reading with the voice it has when a second download is cancelled', async () => {
    voices = [
      aReplyVoice({ language: 'it', state: 'ready' }),
      aReplyVoice({ language: 'en', state: 'downloading' }),
    ];
    store.setState({ settings: { [SETTING_VOICE_REPLY]: 'true' } });
    await show();

    await press('Cancel download');

    await waitFor(() => expect(cancelsAsked()).toBe(1));
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    await screen.findByRole('button', { name: 'Download voice' });
  });

  it('retries only the voice that failed', async () => {
    voices = [
      aReplyVoice({ language: 'it', state: 'ready' }),
      aReplyVoice({ language: 'en', state: 'failed', failure: 'network' }),
    ];
    store.setState({ settings: { [SETTING_VOICE_REPLY]: 'true' } });
    await show();
    screen.getByText("Couldn't download the voice. Check your connection, then retry.");

    await press('Retry download');

    await waitFor(() => expect(downloadsAsked()).toEqual([['en']]));
  });

  it('removes the voice and turns off', async () => {
    voices = [
      aReplyVoice({ language: 'it', state: 'ready' }),
      aReplyVoice({ language: 'en', state: 'ready' }),
    ];
    store.setState({ settings: { [SETTING_VOICE_REPLY]: 'true' } });
    await show();

    await press('Remove voice');

    await waitFor(() => expect(languagesSentTo('voice_reply_model_remove')).toEqual(['it', 'en']));
    expect(toggle().getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Remove voice' })).toBeNull();
  });

  it('stays off and downloads nothing when the switch does not save, and a second try works', async () => {
    injectDbFault({ match: /INSERT INTO settings/ });
    await show();

    await userEvent.setup().click(toggle());

    await waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe("Couldn't save the reply voice"),
    );
    expect(toggle().getAttribute('aria-checked')).toBe('false');
    expect(downloadsAsked()).toEqual([]);

    await userEvent.setup().click(toggle());
    await waitFor(() => expect(toggle().getAttribute('aria-checked')).toBe('true'));
  });

  it('says it when the app cannot start the download, and offers it again', async () => {
    stubStoryInvoke({
      voice_reply_status: () => ({ support: 'supported', voices }),
      voice_reply_model_download: () => {
        throw { kind: 'refused', message: 'no voice speaks this language' };
      },
    });
    await show();

    await userEvent.setup().click(toggle());

    await waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe("Couldn't download the voice"),
    );
    screen.getByRole('button', { name: 'Download voice' });
  });

  it.each([
    [
      { app: 'Acme Meet' },
      'The last answer stayed silent because you were in a call on Acme Meet.',
    ],
    [{ app: null }, 'The last answer stayed silent because you were in a call.'],
    [
      { app: null, isRecording: true },
      'The last answer stayed silent because a meeting was being recorded.',
    ],
  ])('says why the last answer stayed silent, until one plays', async (silence, line) => {
    let status: Readonly<Record<string, unknown>> = { support: 'supported', voices, silence };
    stubStoryInvoke({ voice_reply_status: () => status });
    store.setState({ settings: { [SETTING_VOICE_REPLY]: 'true' } });
    await show();
    await screen.findByText(line);

    status = { support: 'supported', voices };
    act(() => store.getState().voiceReplyBegin({ replyId: 'reply-one', key: 'answer:one' }));
    act(() => store.getState().voiceReplyEnd());

    await waitFor(() => expect(screen.queryByText(line)).toBeNull());
  });

  it('says nothing about a silent answer while the voice is off', async () => {
    stubStoryInvoke({
      voice_reply_status: () => ({ support: 'supported', voices, silence: { app: null } }),
    });
    await show();
    await act(async () => undefined);

    expect(screen.queryByText(/stayed silent/)).toBeNull();
  });

  it('keeps the choice after a restart', async () => {
    await show();
    await userEvent.setup().click(toggle());
    await waitFor(() => expect(toggle().getAttribute('aria-checked')).toBe('true'));

    act(() => store.setState({ settings: {}, voiceReplyVoices: null }));
    await act(async () => store.getState().loadReplyVoices());

    expect(toggle().getAttribute('aria-checked')).toBe('true');
  });
});
