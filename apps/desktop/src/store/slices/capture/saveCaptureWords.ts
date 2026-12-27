import { readReminderEntry, replaceReminderWords } from '@goodboy/db';
import { isSameWords } from '../../../features/capture/isSameWords';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { captureWrites } from './captureWrites';
import { putCaptureEntry, removeCaptureEntry, replaceCaptureEntry } from './replaceCaptureEntry';
import type { SaveCaptureWordsParams, SavedCaptureWords } from './types';

const EMPTY_TEXT = 'Write something to save.';

export const saveCaptureWords = ({ set, get }: SliceDeps) => {
  return ({
    workspaceId,
    entryId,
    expected,
    next,
  }: SaveCaptureWordsParams): Promise<CommitResult<SavedCaptureWords>> => {
    if (next.text === '') {
      return Promise.resolve({ isOk: false, error: new Error(EMPTY_TEXT) });
    }
    const target = { db: tauriDatabase, workspaceId, reminderId: entryId };
    captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
    return commitAfterConfirm<SavedCaptureWords>({
      get,
      failureTitle: "Couldn't save the note",
      target: { workspaceId },
      step: async () => {
        if (await replaceReminderWords({ ...target, updatedAt: Date.now(), expected, next })) {
          return { kind: 'saved', entry: null };
        }
        const entry = await readReminderEntry(target);
        if (entry === null) {
          return { kind: 'gone', entry: null };
        }
        return isSameWords({ a: entry, b: next })
          ? { kind: 'saved', entry: null }
          : { kind: 'changed', entry };
      },
      commit: ({ kind, entry }) => {
        switch (kind) {
          case 'saved':
            replaceCaptureEntry({ set, workspaceId, entryId, patch: next });
            return;
          case 'changed':
            putCaptureEntry({ set, entry });
            return;
          case 'gone':
            removeCaptureEntry({ set, workspaceId, entryId });
            return;
          default: {
            const unreachable: never = kind;
            return unreachable;
          }
        }
      },
    });
  };
};
