import type { DownloadEvent } from '@tauri-apps/plugin-updater';
import { formatError } from '@goodboy/ui';
import { isWindows } from '../../../shared/platform/isWindows';
import { getPendingUpdate } from './pendingUpdate';
import { progressFrom } from './downloadProgress';
import { findUpdateAgain } from './findUpdateAgain';
import { installAndEnd } from './installAndEnd';
import { relaunchWithResume } from './relaunchWithResume';
import type { GetFn, SetFn } from './types';

type NoteParams = {
  readonly event: DownloadEvent;
};

type FailParams = {
  readonly error: unknown;
};

export const applyUpdate = (set: SetFn, get: GetFn) => {
  return async (): Promise<void> => {
    const update = getPendingUpdate() ?? (await findUpdateAgain({ set, get }));
    if (update === null) {
      return;
    }
    const isDownloaded = get().updaterStatus === 'ready';
    set({
      updaterStatus: 'downloading',
      updateFailure: null,
      updateProgress: isDownloaded ? null : { downloaded: 0, total: null },
    });
    const note = ({ event }: NoteParams): void => {
      const current = get().updateProgress ?? { downloaded: 0, total: null };
      set({ updateProgress: progressFrom({ event, current }) });
    };
    const fail = async ({ error }: FailParams): Promise<void> => {
      set({
        updaterStatus: isDownloaded ? 'ready' : 'available',
        updateProgress: null,
        updateFailure: { phase: 'install', message: formatError(error) },
      });
      await get().reportError({
        title: `Couldn't install ${update.version}`,
        error,
        recovery: { action: { kind: 'retry-update' } },
      });
    };
    try {
      if (isWindows()) {
        if (!isDownloaded) {
          await update.download((event) => note({ event }));
        }
        await installAndEnd({ update, onRefused: fail });
        return;
      }
      if (isDownloaded) {
        await update.install();
      }
      if (!isDownloaded) {
        await update.downloadAndInstall((event) => note({ event }));
      }
      await relaunchWithResume({ reason: 'update' });
    } catch (error) {
      void fail({ error });
    }
  };
};
