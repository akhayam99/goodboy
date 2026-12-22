import { getCurrentWindow } from '@tauri-apps/api/window';
import { isTauriRuntime } from '../../../shared/lib/isTauriRuntime';

export const isWindowInFront = async (): Promise<boolean> => {
  if (!isTauriRuntime()) {
    return document.hasFocus();
  }
  return getCurrentWindow()
    .isFocused()
    .catch(() => document.hasFocus());
};
