import type { SessionId } from '@goodboy/types';

export type PinPlaceTarget = {
  readonly kind: 'place';
  readonly id: string;
  readonly beforeId: SessionId | null;
  readonly words: string;
};

export type PinUnpinTarget = {
  readonly kind: 'unpin';
  readonly id: 'unpin';
  readonly words: string;
};

export type PinDropTarget = PinPlaceTarget | PinUnpinTarget;
