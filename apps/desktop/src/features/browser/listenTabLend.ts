import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';
import type { BrowserLendEvent } from '../../store/slices/browser-lend/types';

const TAB_LEND_EVENT = 'browser://tab-lend';

type LendParams = {
  readonly lend: BrowserLendEvent;
};

type Params = {
  readonly onLend: (params: LendParams) => void;
};

export const listenTabLend = async ({ onLend }: Params): Promise<UnlistenFn> => {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return listen<BrowserLendEvent>(TAB_LEND_EVENT, (event) => onLend({ lend: event.payload }));
};
