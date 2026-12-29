import { getCurrentWindow } from '@tauri-apps/api/window';
import { currentPlatform } from '../platform';
import { isTauriRuntime } from './isTauriRuntime';

const MAIN_WINDOW = 'main';
const VIBRANCY_ATTRIBUTE = 'data-vibrancy';

type Params = {
  readonly preference: 'dark' | 'light' | 'system';
};

export const matchNativeAppearance = async ({ preference }: Params): Promise<void> => {
  const platform = currentPlatform();
  if (platform === 'linux' || !isTauriRuntime()) {
    return;
  }
  const win = getCurrentWindow();
  if (platform === 'darwin' && win.label !== MAIN_WINDOW) {
    return;
  }
  try {
    await win.setTheme(preference === 'system' ? null : preference);
  } catch {
    document.documentElement.removeAttribute(VIBRANCY_ATTRIBUTE);
  }
};
