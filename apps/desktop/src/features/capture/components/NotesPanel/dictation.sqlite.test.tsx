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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertReminderEntry, insertWorkspace, listReminderEntries } from '@goodboy/db';
import { REMINDER_KINDS, type WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { PenButton } from '../../../../app/components/AppTopBar/PenButton';
import { noteEntryOf } from '../../testing/noteEntryOf';
import { beginDictation } from '../../../voice/beginDictation';
import { dictationTargetOf } from '../../../voice/dictationTargetOf';
import { LAST_WORDS_MS } from '../../../../shared/dictation/awaitLastWords';
import { cancelDictation } from '../../../../shared/dictation/cancelDictation';
import { hearDictation } from '../../../voice/hearDictation';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const BOX = 'Write a note, or find one';
const LONG = `Settlement rounding\n${'HB-1200, '.repeat(540)}\nlast line of the note`;

type KeyParams = {
  readonly key: string;
};

const rows = () =>
  listReminderEntries({
    db: storySqlite(),
    workspaceId,
    kinds: REMINDER_KINDS,
    doneSince: 0,
  });

const boxOf = (): Promise<HTMLTextAreaElement> => screen.findByRole('textbox', { name: BOX });

const open = async (): Promise<HTMLTextAreaElement> => {
  if (screen.queryByRole('button', { name: /^Notes/ }) === null) {
    render(<PenButton />);
  }
  fireEvent.click(screen.getByRole('button', { name: /^Notes/ }));
  return boxOf();
};

const press = ({ key }: KeyParams): void => {
  fireEvent.keyDown(document.activeElement ?? document.body, { key });
};

beforeAll(async () => {
  useAppStore = await importStore();
  await import('./index');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  localStorage.clear();
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  const workspace = buildStoryWorkspace({ id: workspaceId });
  await insertWorkspace({ db, workspace });
  useAppStore.setState({ workspaces: [workspace], currentWorkspaceId: workspaceId });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type HeardParams = {
  readonly committed: string;
  readonly isFinal: boolean;
};

const hear = ({ committed, isFinal }: HeardParams): void =>
  act(() =>
    hearDictation({
      getState: useAppStore.getState,
      transcript: {
        captureId: 'capture-1',
        committed,
        pendingWords: '',
        language: 'en',
        isFinal,
      },
    }),
  );

type EndParams = {
  readonly error: string;
};

const WAITING = 'Waiting for the last words';

const dictate = async (): Promise<HTMLTextAreaElement> => {
  const box = await open();
  const target = await waitFor(() => {
    const heard = dictationTargetOf({ element: document.activeElement });
    if (heard === null) {
      throw new Error('the box takes no dictation');
    }
    return heard;
  });
  expect(target.element).toBe(box);
  act(() => beginDictation({ target, getState: useAppStore.getState }));
  return box;
};

const fail = ({ error }: EndParams): void =>
  act(() =>
    hearDictation({
      getState: useAppStore.getState,
      transcript: {
        captureId: 'capture-1',
        committed: '',
        pendingWords: '',
        language: 'en',
        isFinal: true,
        error,
      },
    }),
  );

describe('a note dictated and saved at once', () => {
  it('waits for the last words, says so, and saves them once with the date they carry', async () => {
    const box = await dictate();
    hear({ committed: 'Call Robin', isFinal: false });
    press({ key: 'Enter' });
    press({ key: 'Enter' });

    expect(screen.getByText(WAITING).getAttribute('role')).toBe('status');
    expect(await rows()).toHaveLength(0);
    hear({ committed: 'Call Robin tomorrow at nine', isFinal: true });
    await waitFor(() => expect(box.isConnected).toBe(false));

    const saved = await rows();
    expect(saved).toHaveLength(1);
    expect(saved[0]?.text).toBe('Call Robin');
    expect(saved[0]?.dueAt).not.toBeNull();
    expect(useAppStore.getState().noteDrafts[workspaceId]).toBeUndefined();
  });

  it('waits also when no word has arrived yet', async () => {
    await dictate();
    press({ key: 'Enter' });
    screen.getByText(WAITING);
    hear({ committed: 'Call Robin', isFinal: true });

    await waitFor(async () => expect(await rows()).toMatchObject([{ text: 'Call Robin' }]));
  });

  it('saves what is there when the last words never come, says it, and drops a late answer', async () => {
    const undoable = vi.spyOn(useAppStore.getState(), 'undoable');
    await dictate();
    hear({ committed: 'Call Robin', isFinal: false });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    press({ key: 'Enter' });
    act(() => void vi.advanceTimersByTime(LAST_WORDS_MS - 1));
    hear({ committed: 'Call Robin about', isFinal: false });
    act(() => void vi.advanceTimersByTime(LAST_WORDS_MS - 1));
    expect(useAppStore.getState().voiceDictation).not.toBeNull();
    act(() => void vi.advanceTimersByTime(1));
    vi.useRealTimers();

    await waitFor(async () => expect(await rows()).toMatchObject([{ text: 'Call Robin about' }]));
    await waitFor(() =>
      expect(undoable).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Saved without the last words' }),
      ),
    );
    const reportError = vi.spyOn(useAppStore.getState(), 'reportError');
    hear({ committed: 'Call Robin about the export', isFinal: true });
    expect(reportError).not.toHaveBeenCalled();
    expect(await rows()).toHaveLength(1);
  });

  it('saves what is there when the dictation fails or the box closes, and never says nothing was written', async () => {
    const reportError = vi.spyOn(useAppStore.getState(), 'reportError');
    await dictate();
    hear({ committed: 'Call Robin', isFinal: false });
    press({ key: 'Enter' });
    fail({ error: 'The mic stopped' });
    await waitFor(async () => expect(await rows()).toHaveLength(1));
    await waitFor(() => expect(useAppStore.getState().notesPanel.isOpen).toBe(false));

    await dictate();
    hear({ committed: 'Call Mara', isFinal: false });
    press({ key: 'Enter' });
    act(() => useAppStore.getState().closeNotes());
    await waitFor(async () => expect(await rows()).toHaveLength(2));
    expect(reportError).not.toHaveBeenCalled();
  });

  it('stops waiting on Esc, saves nothing and keeps the box open with the words', async () => {
    const box = await dictate();
    hear({ committed: 'Call Robin', isFinal: false });
    press({ key: 'Enter' });
    press({ key: 'Escape' });

    expect(screen.queryByText(WAITING)).toBeNull();
    expect(useAppStore.getState().notesPanel.isOpen).toBe(true);
    hear({ committed: 'Call Robin at nine', isFinal: true });
    expect(box.value).toBe('Call Robin at nine');
    expect(await rows()).toHaveLength(0);
  });

  it('saves nothing when I stop the dictation myself, and asks again when nothing was heard', async () => {
    const box = await dictate();
    hear({ committed: 'Call Robin', isFinal: false });
    press({ key: 'Enter' });
    act(() => cancelDictation({ getState: useAppStore.getState, isByPerson: true }));
    expect(screen.queryByText(WAITING)).toBeNull();
    expect(box.value).toBe('');

    const target = dictationTargetOf({ element: box });
    if (target !== null) {
      act(() => beginDictation({ target, getState: useAppStore.getState }));
    }
    press({ key: 'Enter' });
    hear({ committed: '', isFinal: true });
    await screen.findByText('No words arrived. Say it again, or type it.');
    expect(await rows()).toHaveLength(0);
  });
});
