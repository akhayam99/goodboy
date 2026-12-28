import { useSyncExternalStore } from 'react';
import { pinDragStore, type PinDragView } from '../../pinDrag/pinDragStore';

export const usePinDragView = (): PinDragView | null =>
  useSyncExternalStore((listener) => pinDragStore.subscribe({ listener }), pinDragStore.get);
