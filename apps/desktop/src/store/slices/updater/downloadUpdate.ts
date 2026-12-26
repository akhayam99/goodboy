import { check, type Update } from '@tauri-apps/plugin-updater';
import { formatError } from '@goodboy/ui';
import { parseUpdateNotes } from '../../../features/changelog/parseUpdateNotes';
import { prefetchReleaseImages } from '../../../features/changelog/prefetchReleaseImages';
import { progressFrom } from './downloadProgress';
import { getPendingUpdate, setPendingUpdate } from './pendingUpdate';
import type { GetFn, SetFn } from './types';

type FreshParams = {
  readonly known: Update;
};

const freshUpdateOf = async ({ known }: FreshParams): Promise<Update> => {
  const fresh = await check();
  if (fresh === null) {
    return known;
  }
  setPendingUpdate(fresh);
  return fresh;
};

export const downloadUpdate = (set: SetFn, get: GetFn) => {
  return async (): Promise<void> => {
    const known = getPendingUpdate();
    if (known === null) {
      return;
    }
    const isRetry = get().updateFailure?.phase === 'download';
    set({
      updaterStatus: 'downloading-bg',
      updateFailure: null,
      updateProgress: { downloaded: 0, total: null },
    });
    try {
      const update = isRetry ? await freshUpdateOf({ known }) : known;
      set({ updateVersion: update.version });
      await update.download((event) => {
        const current = get().updateProgress ?? { downloaded: 0, total: null };
        set({ updateProgress: progressFrom({ event, current }) });
      });
      const notes = parseUpdateNotes({ version: update.version, body: update.body ?? '' });
      if (notes !== null) {
        prefetchReleaseImages({ release: notes });
      }
      set({ updaterStatus: 'ready', updateNotes: notes, updateProgress: null });
    } catch (err) {
      set({
        updaterStatus: 'available',
        updateProgress: null,
        updateFailure: { phase: 'download', message: formatError(err) },
      });
    }
  };
};
