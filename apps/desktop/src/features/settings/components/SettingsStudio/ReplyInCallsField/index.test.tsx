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

import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { aReplyVoice } from '../../../../voice/testing/aReplyVoice';
import { SETTING_VOICE_REPLY, SETTING_VOICE_REPLY_IN_CALLS } from '../../../settings';
import { ReplyInCallsField } from '.';

const SWITCH = { name: 'Read aloud in calls' };

let store: StoryStore;

const toggle = () => screen.getByRole('switch', SWITCH);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  const voices = [aReplyVoice({ language: 'en', state: 'ready' })];
  stubStoryInvoke({ voice_reply_status: () => ({ support: 'supported', voices }) });
  store.setState({
    settings: { [SETTING_VOICE_REPLY]: 'true' },
    voiceReplyVoices: { isSupported: true, voices },
  });
});

afterEach(cleanup);

describe('the switch for calls', () => {
  it('shows only while answers are read aloud', () => {
    store.setState({ settings: {} });
    render(<ReplyInCallsField />);
    expect(screen.queryByRole('switch')).toBeNull();

    act(() => store.setState({ settings: { [SETTING_VOICE_REPLY]: 'true' } }));

    expect(toggle().getAttribute('aria-checked')).toBe('false');
  });

  it('is off until it is turned on, and stays on after a restart', async () => {
    render(<ReplyInCallsField />);

    await userEvent.setup().click(toggle());
    await waitFor(() => expect(toggle().getAttribute('aria-checked')).toBe('true'));

    act(() => store.setState({ settings: { [SETTING_VOICE_REPLY]: 'true' } }));
    expect(toggle().getAttribute('aria-checked')).toBe('false');
    await act(async () => store.getState().loadReplyVoices());
    expect(toggle().getAttribute('aria-checked')).toBe('true');
  });

  it('stays off when the save fails', async () => {
    injectDbFault({ match: /INSERT INTO settings/ });
    render(<ReplyInCallsField />);

    await userEvent.setup().click(toggle());

    await waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe("Couldn't save the reply voice"),
    );
    expect(store.getState().settings[SETTING_VOICE_REPLY_IN_CALLS]).toBeUndefined();
    expect(toggle().getAttribute('aria-checked')).toBe('false');
  });

  it('follows a change made in another window', async () => {
    render(<ReplyInCallsField />);
    await act(async () => store.getState().setReplyInCalls({ isOn: true }));
    act(() => store.setState({ settings: { [SETTING_VOICE_REPLY]: 'true' } }));

    await act(async () => {
      await store.getState().loadSetting(SETTING_VOICE_REPLY_IN_CALLS);
    });

    expect(toggle().getAttribute('aria-checked')).toBe('true');
  });
});
