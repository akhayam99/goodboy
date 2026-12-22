import { getAllWebviewWindows } from '@tauri-apps/api/webviewWindow';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';
import { APP_WINDOW_PREFIX, currentWindowLabel, MAIN_WINDOW_LABEL } from './window';

export const hasOtherAppWindow = async (): Promise<boolean> => {
  if (!isTauriRuntime()) {
    return false;
  }
  const own = currentWindowLabel();
  const windows = await getAllWebviewWindows();
  return windows.some(
    ({ label }) =>
      label !== own && (label === MAIN_WINDOW_LABEL || label.startsWith(APP_WINDOW_PREFIX)),
  );
};
