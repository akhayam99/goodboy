import { getCurrentWindow } from '@tauri-apps/api/window';
import { isTauriRuntime } from '../../../shared/lib/isTauriRuntime';
import { isOffered } from '../../../shared/platform/isOffered';

type Params = {
  readonly count: number;
};

export const setDockBadge = async ({ count }: Params): Promise<void> => {
  if (!isTauriRuntime() || !isOffered({ thing: 'iconNumber' })) {
    return;
  }
  await getCurrentWindow().setBadgeCount(count > 0 ? count : undefined);
};
