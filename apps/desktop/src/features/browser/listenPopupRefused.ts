import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';
import type { BrowserPopupRefused } from './types';

const POPUP_REFUSED_EVENT = 'browser://popup-refused';

type RefusedParams = {
  readonly refused: BrowserPopupRefused;
};

type Params = {
  readonly onRefused: (params: RefusedParams) => void;
};

export const listenPopupRefused = async ({ onRefused }: Params): Promise<UnlistenFn> => {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return listen<BrowserPopupRefused>(POPUP_REFUSED_EVENT, (event) =>
    onRefused({ refused: event.payload }),
  );
};
