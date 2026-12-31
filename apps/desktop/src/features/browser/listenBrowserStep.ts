import { listen } from '@tauri-apps/api/event';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';
import { useAppStore } from '../../store';
import type { BrowserStepNote } from '../../store/slices/browser-steps/types';

const STEP_EVENT = 'browser://step';

export const listenBrowserStep = async (): Promise<() => void> => {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return listen<BrowserStepNote>(STEP_EVENT, ({ payload }) => {
    void useAppStore.getState().noteBrowserStep({ note: payload });
  });
};
