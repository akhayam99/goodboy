import type { RowLiftSource } from '@goodboy/ui/row-drag';
import type { SessionId } from '@goodboy/types';
import type { PinDropTarget } from './pinDropTarget';

export type PinDragView = {
  readonly sessionId: SessionId;
  readonly title: string;
  readonly isPinned: boolean;
  readonly homeBeforeId: SessionId | null;
  readonly isKeyboard: boolean;
  readonly isInSidebar: boolean;
  readonly isOffPlace: boolean;
  readonly isSettling: boolean;
  readonly lift: RowLiftSource | null;
  readonly hover: PinDropTarget | null;
};

type Listener = () => void;

type SetParams = {
  readonly view: PinDragView | null;
};

type ListenParams = {
  readonly listener: Listener;
};

let current: PinDragView | null = null;

const listeners = new Set<Listener>();

export const pinDragStore = {
  get: (): PinDragView | null => current,
  set: ({ view }: SetParams): void => {
    current = view;
    listeners.forEach((listener) => listener());
  },
  subscribe: ({ listener }: ListenParams): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
