import { useCallback, useSyncExternalStore } from 'react';
import type { SessionId } from '@goodboy/types';
import { pinDragStore } from '../../pinDrag/pinDragStore';

type Params = {
  readonly sessionId: SessionId;
};

type PinDragLook = 'slot' | 'lifted' | null;

export const usePinDragLook = ({ sessionId }: Params): PinDragLook => {
  const lookOf = useCallback((): PinDragLook => {
    const view = pinDragStore.get();
    if (view?.sessionId !== sessionId) {
      return null;
    }
    return view.isKeyboard ? 'lifted' : 'slot';
  }, [sessionId]);
  return useSyncExternalStore((listener) => pinDragStore.subscribe({ listener }), lookOf);
};
