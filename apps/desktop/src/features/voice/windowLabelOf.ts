import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';

const FALLBACK_WINDOW = 'main';

export const windowLabelOf = (): string =>
  isTauriRuntime() ? getCurrentWebviewWindow().label : FALLBACK_WINDOW;
