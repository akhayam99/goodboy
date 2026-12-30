import { getSetting } from '@goodboy/db';
import { formatError } from '@goodboy/ui';
import { SETTING_VOICE_WORDS } from '../../../features/settings/settings';
import { announceDataChanged } from '../../../shared/lib/dataChanged';
import { tauriDatabase } from '../../../shared/lib/db';
import { createSerialQueue } from '../../runtime/state-writes/serialQueue';
import type { SliceDeps } from '../../slice-types';
import { NOTHING_CHANGED, READ_FAILED } from '../notifications/errorRecovery';
import { changeVoiceWords, type VoiceWordsChanged } from './changeVoiceWords';
import { showVoiceWords } from './showVoiceWords';
import { voiceWordsInitialState, type VoiceWord } from './state';
import type { VoiceWordsSlice } from './types';
import { voiceWordsBook } from './voiceWordsBook';
import {
  addWord,
  isKnownVoiceWord,
  learnWord,
  noteCorrections,
  noteUsed,
  pruneSeen,
  removeWord,
  restoreWord,
  type VoiceWordsChange,
} from './voiceWordsChanges';

type ApplyParams = {
  readonly change: VoiceWordsChange;
};

type SaveParams = ApplyParams & {
  readonly failureTitle: string;
};

type RestoreParams = {
  readonly entry: VoiceWord;
  readonly at: number;
};

const tellOtherWindows = (): void => {
  announceDataChanged({ change: { kind: 'setting', key: SETTING_VOICE_WORDS } }).catch(
    (error: unknown) => console.warn(`telling the other windows failed: ${formatError(error)}`),
  );
};

export const createVoiceWordsSlice = ({ set, get }: SliceDeps): VoiceWordsSlice => {
  const queue = createSerialQueue();
  const key = SETTING_VOICE_WORDS;

  const apply = ({ change }: ApplyParams): Promise<VoiceWordsChanged> =>
    queue.run({
      key,
      task: async () => {
        const changed = await changeVoiceWords({ change });
        showVoiceWords({ set, book: changed.after });
        if (changed.after !== changed.before) {
          tellOtherWindows();
        }
        return changed;
      },
    });

  const save = async ({ change, failureTitle }: SaveParams): Promise<VoiceWordsChanged | null> => {
    try {
      return await apply({ change });
    } catch (error: unknown) {
      void get().reportError({
        title: failureTitle,
        error,
        recovery: NOTHING_CHANGED,
        coalesceKey: 'voice-words',
      });
      return null;
    }
  };

  const restore = async ({ entry, at }: RestoreParams): Promise<boolean> => {
    const { before, after } = await apply({ change: restoreWord({ entry, at }) });
    return before !== after;
  };

  return {
    ...voiceWordsInitialState,
    loadVoiceWords: () =>
      queue.run({
        key,
        task: async () => {
          try {
            const saved = voiceWordsBook({ raw: await getSetting(tauriDatabase, key) });
            const change = pruneSeen({ now: Date.now() });
            const book = change(saved);
            showVoiceWords({ set, book });
            if (book !== saved) {
              await changeVoiceWords({ change }).catch((error: unknown) =>
                console.warn(`forgetting old corrections failed: ${formatError(error)}`),
              );
            }
          } catch (error: unknown) {
            set(({ voiceWordsRead: read }) => ({
              voiceWordsRead: read === 'ready' ? 'ready' : 'failed',
            }));
            void get().reportError({
              title: "Couldn't read the words you use",
              error,
              recovery: READ_FAILED,
              severity: 'warning',
              coalesceKey: 'voice-words-read',
            });
          }
        },
      }),
    noteVoiceCorrections: async ({ words, field }) => {
      const changed = await save({
        change: noteCorrections({ words, now: Date.now() }),
        failureTitle: "Couldn't keep a word you corrected",
      });
      if (changed === null) {
        return false;
      }
      const before = new Set(changed.before.seen);
      const fresh = changed.after.seen.find((entry) => !before.has(entry));
      if (fresh !== undefined) {
        set({ voiceWordHint: { word: fresh.word, field: new WeakRef(field) } });
      }
      return true;
    },
    learnVoiceWord: async ({ word }) => {
      const changed = await save({
        change: learnWord({ word, now: Date.now() }),
        failureTitle: "Couldn't add the word",
      });
      return changed !== null && isKnownVoiceWord({ book: changed.after, word });
    },
    addVoiceWord: async ({ word }) => {
      const changed = await save({
        change: addWord({ word, now: Date.now() }),
        failureTitle: "Couldn't add the word",
      });
      if (changed === null) {
        return 'failed';
      }
      return changed.after === changed.before ? 'known' : 'added';
    },
    removeVoiceWord: async ({ word }) => {
      const changed = await save({
        change: removeWord({ word }),
        failureTitle: "Couldn't remove the word",
      });
      if (changed === null) {
        return false;
      }
      const { words } = changed.before;
      const at = words.findIndex((entry) => entry.word === word);
      const entry = words[at];
      if (entry === undefined) {
        return true;
      }
      get().undoable({
        message: 'Word removed',
        undo: () => restore({ entry, at }),
        conflictMessage: 'Nothing changed. The word is already in the list.',
      });
      return true;
    },
    noteVoiceWordsUsed: async ({ words }) => {
      if (words.length === 0) {
        return;
      }
      await apply({ change: noteUsed({ words, now: Date.now() }) }).catch((error: unknown) =>
        console.warn(`noting the words you use failed: ${formatError(error)}`),
      );
    },
    hideVoiceWordHint: () => set({ voiceWordHint: null }),
  };
};
