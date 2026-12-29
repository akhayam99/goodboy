import type { PinDragView } from './pinDragStore';

type Params = {
  readonly view: Pick<PinDragView, 'isPinned' | 'hover'>;
};

export const pinWordOf = ({ view }: Params): string | null => {
  if (view.hover?.kind === 'unpin') {
    return 'Unpin';
  }
  return view.hover?.kind === 'place' && !view.isPinned ? 'Pin' : null;
};
