import type { PaneRect } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';

export type PinPlaceTarget = {
  readonly kind: 'place';
  readonly id: string;
  readonly beforeId: SessionId | null;
  readonly line: PaneRect;
  readonly hit: PaneRect;
  readonly words: string;
};

export type PinUnpinTarget = {
  readonly kind: 'unpin';
  readonly id: 'unpin';
  readonly landing: PaneRect;
  readonly hit: PaneRect;
  readonly words: string;
};

export type PinDropTarget = PinPlaceTarget | PinUnpinTarget;
