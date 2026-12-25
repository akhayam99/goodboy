import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';
import type { BrowserTabEnded } from './types';

const TAB_ENDED_EVENT = 'browser://tab-ended';

type EndedParams = {
  readonly ended: BrowserTabEnded;
};

type Params = {
  readonly onEnded: (params: EndedParams) => void;
};

export const listenTabEnded = async ({ onEnded }: Params): Promise<UnlistenFn> => {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return listen<BrowserTabEnded>(TAB_ENDED_EVENT, (event) => onEnded({ ended: event.payload }));
};
