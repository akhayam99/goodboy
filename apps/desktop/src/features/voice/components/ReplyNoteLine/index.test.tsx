// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { aSession } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SETTING_VOICE_REPLY, SETTING_VOICE_REPLY_IN_CALLS } from '../../../settings/settings';
import { hearReplyState } from '../../reply/hearReplyState';
import { parsedReplySpeechOf } from '../../reply/parsedReplySpeechOf';
import { aReplyVoice } from '../../testing/aReplyVoice';
import { turnEntryOf } from '../../turnEntryOf';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';
import { ReplyNoteLine } from '.';

const A = aSession({ goal: 'Refund the duplicate payout' });
const READ = { name: 'Read aloud in calls' };
const SILENT = 'Silent, you were in a call on Acme Meet.';

let store: StoryStore;

type HearParams = {
  readonly id: string;
  readonly markdown: string;
};

const hear = ({ id, markdown }: HearParams): void => {
  const said = 'Harborline Northwind Acme Cascadia ledger-core';
  const turn = turnEntryOf({
    id,
    said,
    source: 'voice',
    languages: ['en'],
    outcome: 'Answered',
    status: 'done',
    steps: [],
    items: [{ kind: 'answer', markdown, refs: [], asOf: null }],
    workspaceId: voiceWorkspaceOf({ state: store.getState() }),
    createdAt: '2026-12-27T10:00:00.000Z',
  });
  act(() =>
    store.setState((state) => ({
      voiceTurns: { ...state.voiceTurns, [id]: turn },
      voiceTurnIds: [id, ...state.voiceTurnIds],
      voiceHeard: {
        id,
        captureId: null,
        said,
        pendingWords: '',
        source: 'voice',
        language: 'en',
        verdict: 'planned',
        error: null,
      },
    })),
  );
};

type TellParams = {
  readonly key?: string;
  readonly state?: string;
  readonly note: Readonly<Record<string, unknown>>;
};

const tell = ({ key = 'answer:one', state = 'stopped', note }: TellParams): void => {
  const speech = parsedReplySpeechOf({ value: { replyId: 'reply-one', state, note } });
  if (speech === null) {
    throw new Error('the event was not read');
  }
  act(() => {
    store.getState().voiceReplyBegin({ replyId: 'reply-one', key });
    hearReplyState({ speech, getState: store.getState });
  });
};

const CALL = {
  kind: 'silent',
  isRecording: false,
  isQuestion: false,
  app: 'Acme Meet',
  isOnSpeakers: false,
};

const spoken = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'voice_reply_speak')
    .map((call) => call[1]);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({
    voice_reply_speak: () => null,
    voice_reply_status: () => ({ support: 'supported', voices: [] }),
  });
  store.setState({
    sessions: [A],
    currentSessionId: A.id,
    currentWorkspaceId: A.workspaceId,
    settings: { [SETTING_VOICE_REPLY]: 'true' },
    voiceReplyVoices: {
      isSupported: true,
      voices: [aReplyVoice({ language: 'en', state: 'ready' })],
    },
  });
  hear({ id: 'one', markdown: 'Two sessions need you.' });
});

afterEach(cleanup);

describe('the note about a call', () => {
  it('says why the answer stayed silent, turns the switch on and reads that answer', async () => {
    render(<ReplyNoteLine />);
    expect(screen.queryByRole('status')).toBeNull();
    tell({ note: CALL });
    screen.getByText(SILENT);

    await userEvent.setup().click(screen.getByRole('button', READ));

    await waitFor(() => expect(spoken()).toHaveLength(1));
    expect(spoken()[0]).toMatchObject({ text: 'Two sessions need you.', language: 'en' });
    expect(store.getState().settings[SETTING_VOICE_REPLY_IN_CALLS]).toBe('true');
    expect(screen.queryByText(SILENT)).toBeNull();
  });

  it('reads nothing and keeps the line when the switch does not save, and works again', async () => {
    injectDbFault({ match: /INSERT INTO settings/ });
    render(<ReplyNoteLine />);
    tell({ note: CALL });

    await userEvent.setup().click(screen.getByRole('button', READ));

    await waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe("Couldn't save the reply voice"),
    );
    expect(spoken()).toEqual([]);
    expect(store.getState().settings[SETTING_VOICE_REPLY_IN_CALLS]).toBeUndefined();
    screen.getByText(SILENT);

    await userEvent.setup().click(screen.getByRole('button', READ));
    await waitFor(() => expect(spoken()).toHaveLength(1));
  });

  it('never reads an older answer when a new phrase came while the switch was saved', async () => {
    render(<ReplyNoteLine />);
    tell({ note: CALL });
    const save = store.getState().saveSetting;
    store.setState({
      saveSetting: async (key, value) => {
        await save(key, value);
        hear({ id: 'two', markdown: 'Nothing is waiting.' });
      },
    });

    await userEvent.setup().click(screen.getByRole('button', READ));

    await waitFor(() =>
      expect(store.getState().settings[SETTING_VOICE_REPLY_IN_CALLS]).toBe('true'),
    );
    expect(spoken()).toEqual([]);
    store.setState({ saveSetting: save });
  });

  it('offers no switch while a meeting is recorded, because it changes nothing there', () => {
    render(<ReplyNoteLine />);
    tell({ note: { ...CALL, isRecording: true, app: null } });

    screen.getByText('Silent, a meeting was being recorded.');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('offers no switch for a question that others could answer, because it stays silent', () => {
    render(<ReplyNoteLine />);
    tell({ note: { ...CALL, isQuestion: true } });

    screen.getByText('Silent, someone in your call on Acme Meet could have answered.');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says who could hear it in the past once the voice ends', () => {
    render(<ReplyNoteLine />);
    tell({ state: 'speaking', note: { ...CALL, kind: 'heard' } });
    act(() =>
      hearReplyState({
        speech: { replyId: 'reply-one', state: 'finished' },
        getState: store.getState,
      }),
    );

    screen.getByText(
      'You were in a call on Acme Meet. They could hear this if you shared audio or used speakers.',
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps speaking and says who can hear it', () => {
    render(<ReplyNoteLine />);
    tell({ state: 'speaking', note: { ...CALL, kind: 'heard' } });

    screen.getByText(
      "You're in a call on Acme Meet. They can hear this if you share audio or use speakers.",
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(store.getState().voiceReplySpeaking?.replyId).toBe('reply-one');
  });

  it('goes with the next phrase and when answers are no longer read aloud', () => {
    render(<ReplyNoteLine />);
    tell({ note: CALL });
    act(() => store.setState({ settings: { [SETTING_VOICE_REPLY]: 'false' } }));
    expect(screen.queryByText(SILENT)).toBeNull();
    act(() => store.setState({ settings: { [SETTING_VOICE_REPLY]: 'true' } }));
    screen.getByText(SILENT);

    hear({ id: 'two', markdown: 'Nothing is waiting.' });

    expect(screen.queryByText(SILENT)).toBeNull();
  });

  it('drops the note of a reply that is no longer the current one', () => {
    render(<ReplyNoteLine />);
    act(() => {
      store.getState().voiceReplyBegin({ replyId: 'reply-two', key: 'answer:one' });
      hearReplyState({
        speech: {
          replyId: 'reply-one',
          state: 'stopped',
          note: {
            kind: 'silent',
            isRecording: false,
            isQuestion: false,
            app: null,
            isOnSpeakers: false,
          },
        },
        getState: store.getState,
      });
    });

    expect(store.getState().voiceReplyNote).toBeNull();
  });
});
