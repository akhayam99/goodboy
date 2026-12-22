import { useSyncExternalStore } from 'react';
import { pinDragStore } from '../pinDragStore';

const isPinningNewOf = (): boolean => pinDragStore.get()?.isPinned === false;

export const useIsPinningNew = (): boolean =>
  useSyncExternalStore((listener) => pinDragStore.subscribe({ listener }), isPinningNewOf);
