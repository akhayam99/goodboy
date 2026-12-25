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
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { SETTING_VOICE_REPLY } from '../../../../settings/settings';
import type { ReplyVoice } from '../../../reply/replyTypes';
import { aReplyVoice } from '../../../testing/aReplyVoice';
import { ReplyVoiceButton } from '.';

const NAME = 'Read answers aloud';
const READY = [
  aReplyVoice({ language: 'it', state: 'ready' }),
  aReplyVoice({ language: 'en', state: 'ready' }),
];

let store: StoryStore;

type ShowParams = {
  readonly voices: ReadonlyArray<ReplyVoice>;
  readonly isSupported?: boolean;
  readonly isOn?: boolean;
};

const show = ({ voices, isSupported = true, isOn = false }: ShowParams): void => {
  store.setState({
    settings: isOn ? { [SETTING_VOICE_REPLY]: 'true' } : {},
    voiceReplyVoices: { isSupported, voices },
  });
  render(<ReplyVoiceButton />);
};

const press = async (): Promise<void> => {
  await userEvent.setup().click(screen.getByRole('button', { name: NAME }));
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  store.setState({
    voiceLanguage: { choice: 'auto', detected: null, settled: null, spoken: [] },
  });
});

afterEach(cleanup);

describe('the speaker button in the chat head', () => {
  it('is not drawn before the status is read, nor on a Mac that cannot do it', () => {
    store.setState({ voiceReplyVoices: null });
    render(<ReplyVoiceButton />);
    expect(screen.queryByRole('button')).toBeNull();
    cleanup();

    show({ voices: READY, isSupported: false });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('writes the setting the Settings row reads, on and off', async () => {
    show({ voices: READY });

    await press();
    await waitFor(() => expect(store.getState().settings[SETTING_VOICE_REPLY]).toBe('true'));
    expect(screen.getByRole('button', { name: NAME }).getAttribute('aria-pressed')).toBe('true');

    await press();
    await waitFor(() => expect(store.getState().settings[SETTING_VOICE_REPLY]).toBe('false'));
    expect(screen.getByRole('button', { name: NAME }).getAttribute('aria-pressed')).toBe('false');
  });

  it('opens Settings at the row when no voice is there yet, and downloads nothing', async () => {
    show({ voices: [aReplyVoice({ language: 'it' }), aReplyVoice({ language: 'en' })] });

    await press();

    expect(store.getState().appStudio).toEqual({
      kind: 'settings',
      focus: { scope: 'app', section: 'voice', row: 'voice-reply' },
    });
    expect(store.getState().settings[SETTING_VOICE_REPLY]).toBeUndefined();
    expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith(
      'voice_reply_model_download',
      expect.anything(),
    );
  });

  it('reads off while the first voice still downloads', () => {
    show({ voices: [aReplyVoice({ language: 'it', state: 'downloading' })], isOn: true });

    expect(screen.getByRole('button', { name: NAME }).getAttribute('aria-pressed')).toBe('false');
  });
});
