vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { getSetting } from '@goodboy/db';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SETTING_VOICE_WORDS } from '../../../features/settings/settings';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  injectDbHook,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../storyHarness';
import { changeVoiceWords } from './changeVoiceWords';
import { addWord, noteCorrections, noteUsed, removeWord, SEEN_WORD_MS } from './voiceWordsChanges';

let store: StoryStore;

const DAY_MS = 24 * 60 * 60 * 1000;

const listed = (): ReadonlyArray<string> => store.getState().voiceWords.map(({ word }) => word);

type CorrectParams = {
  readonly word: string;
};

const correct = ({ word }: CorrectParams): Promise<boolean> =>
  store
    .getState()
    .noteVoiceCorrections({ words: [word], field: document.createElement('textarea') });

const stored = async (): Promise<string> =>
  (await getSetting(storySqlite(), SETTING_VOICE_WORDS)) ?? '';

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
});

describe('the words you use', () => {
  it('keeps a learned word after a restart, in one row that holds only words', async () => {
    await correct({ word: 'Harborline' });
    expect(store.getState().voiceWordHint?.word).toBe('Harborline');
    expect(listed()).toEqual([]);
    await correct({ word: 'Harborline' });
    expect(store.getState().voiceWordHint).toBeNull();
    expect(listed()).toEqual(['Harborline']);
    await resetStoryStore();
    expect(store.getState().voiceWordsRead).toBe('unread');
    await store.getState().loadVoiceWords();
    expect(store.getState().voiceWordsRead).toBe('ready');
    expect(listed()).toEqual(['Harborline']);
    expect(JSON.parse(await stored())).toEqual({
      words: [{ word: 'Harborline', isLearned: true, usedAt: expect.any(Number) }],
      seen: [],
      removed: [],
    });
    expect(store.getState().settings[SETTING_VOICE_WORDS]).toBeUndefined();
  });

  it('forgets a word corrected once more than 30 days ago as soon as it reads the list', async () => {
    const old = Date.now() - SEEN_WORD_MS - DAY_MS;
    await changeVoiceWords({ change: noteCorrections({ words: ['Harborline'], now: old }) });
    expect(await stored()).toContain('Harborline');
    await store.getState().loadVoiceWords();
    expect(store.getState().voiceWordsRead).toBe('ready');
    expect(await stored()).not.toContain('Harborline');
  });

  it('shows a word that another window added', async () => {
    await store.getState().addVoiceWord({ word: 'Acme' });
    await changeVoiceWords({ change: addWord({ word: 'Northwind', now: Date.now() }) });
    await store.getState().loadVoiceWords();
    expect(listed()).toEqual(['Northwind', 'Acme']);
  });

  it('never brings back a word that another window removed while this one writes', async () => {
    await store.getState().addVoiceWord({ word: 'Harborline' });
    injectDbHook({
      match: /UPDATE settings/,
      before: () => changeVoiceWords({ change: removeWord({ word: 'Harborline' }) }),
    });
    await store.getState().addVoiceWord({ word: 'Acme' });
    expect(listed()).toEqual(['Acme']);
    await changeVoiceWords({
      change: noteUsed({ words: ['Harborline'], now: Date.now() + 2 * DAY_MS }),
    });
    await store.getState().loadVoiceWords();
    expect(listed()).toEqual(['Acme']);
    await correct({ word: 'Harborline' });
    await correct({ word: 'Harborline' });
    expect(store.getState().voiceWordHint).toBeNull();
    expect(await store.getState().learnVoiceWord({ word: 'Harborline' })).toBe(false);
    expect(listed()).toEqual(['Acme']);
  });

  it('removes a word and undo puts it back in its place', async () => {
    for (const word of ['Acme', 'Harborline', 'Northwind']) {
      await store.getState().addVoiceWord({ word });
    }
    await store.getState().removeVoiceWord({ word: 'Harborline' });
    expect(listed()).toEqual(['Northwind', 'Acme']);
    expect(store.getState().undoNotices.at(-1)?.toast.message).toBe('Word removed');
    await store.getState().undoLastOperation();
    expect(listed()).toEqual(['Northwind', 'Harborline', 'Acme']);
  });

  it('says so when undo finds the word already back', async () => {
    await store.getState().addVoiceWord({ word: 'Harborline' });
    await store.getState().removeVoiceWord({ word: 'Harborline' });
    await store.getState().addVoiceWord({ word: 'Harborline' });
    await store.getState().undoLastOperation();
    expect(listed()).toEqual(['Harborline']);
    expect(store.getState().undoNotices.at(-1)?.toast.message).toContain('already in the list');
  });

  it('says that a word added twice is known', async () => {
    expect(await store.getState().addVoiceWord({ word: 'Harborline' })).toBe('added');
    expect(await store.getState().addVoiceWord({ word: 'harborline' })).toBe('known');
    expect(listed()).toEqual(['Harborline']);
  });

  it('leaves the list as it was and says so when a write fails', async () => {
    await store.getState().addVoiceWord({ word: 'Acme' });
    const reported = vi.spyOn(store.getState(), 'reportError');
    injectDbFault({ match: /settings/ });
    expect(await store.getState().addVoiceWord({ word: 'Harborline' })).toBe('failed');
    expect(listed()).toEqual(['Acme']);
    expect(store.getState().undoNotices).toEqual([]);
    expect(JSON.stringify(reported.mock.calls)).not.toContain('Harborline');
  });

  it('keeps the words it has when a later read fails', async () => {
    injectDbFault({ match: /settings/ });
    await store.getState().loadVoiceWords();
    expect(store.getState().voiceWordsRead).toBe('failed');
    await store.getState().loadVoiceWords();
    expect(store.getState().voiceWordsRead).toBe('ready');
    await store.getState().addVoiceWord({ word: 'Acme' });
    injectDbFault({ match: /settings/ });
    await store.getState().loadVoiceWords();
    expect(store.getState().voiceWordsRead).toBe('ready');
    expect(listed()).toEqual(['Acme']);
  });
});
