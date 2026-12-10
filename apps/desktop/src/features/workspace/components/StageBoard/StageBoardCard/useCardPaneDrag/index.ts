import type { PointerEvent } from 'react';
import { usePaneDrag } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';

type Params = {
  readonly id: SessionId;
  readonly title: string;
  readonly isArchived: boolean;
};

export const useCardPaneDrag = ({ id, title, isArchived }: Params) => {
  const drag = usePaneDrag();
  return (event: PointerEvent<HTMLElement>): void => {
    if (!isArchived) {
      drag.start({ event, id, title });
    }
  };
};
