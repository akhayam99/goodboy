import { SPLIT_DRAG_ATTRIBUTE } from './splitDragAttribute';

export type SplitDragPhase = 'move' | 'land';

export const splitDragPhase = (): SplitDragPhase | null => {
  const value =
    typeof document === 'undefined' ? null : document.body.getAttribute(SPLIT_DRAG_ATTRIBUTE);
  return value === 'move' || value === 'land' ? value : null;
};
