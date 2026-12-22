import type { DockDropZone } from './dockDropZonesOf';
import type { DockPanePlace } from './dockPressOf';
import type { DockGhost } from './dockGhostOf';

export type DockDragPosition = {
  readonly index: number;
  readonly total: number;
};

export type DockDragView = {
  readonly key: string;
  readonly title: string;
  readonly x: number;
  readonly y: number;
  readonly zones: ReadonlyArray<DockDropZone>;
  readonly panes: ReadonlyArray<DockPanePlace>;
  readonly hoverId: string | null;
  readonly names: Readonly<Record<string, string>>;
  readonly ghost: DockGhost | null;
  readonly isSwap: boolean;
  readonly isKeyboard: boolean;
  readonly position: DockDragPosition | null;
  readonly status: string;
  readonly isDropping?: boolean;
};

type Listener = () => void;

type SetParams = {
  readonly view: DockDragView | null;
  readonly isHandedOff?: boolean;
};

type SubscribeParams = {
  readonly listener: Listener;
};

export type DockDragStore = {
  readonly get: () => DockDragView | null;
  readonly isHandedOff: () => boolean;
  readonly set: (params: SetParams) => void;
  readonly subscribe: (params: SubscribeParams) => () => void;
};

export const createDockDragStore = (): DockDragStore => {
  let current: DockDragView | null = null;
  let isHandedOffNow = false;
  const listeners = new Set<Listener>();
  return {
    get: () => current,
    isHandedOff: () => isHandedOffNow,
    set: ({ view, isHandedOff = false }) => {
      current = view;
      isHandedOffNow = isHandedOff;
      listeners.forEach((listener) => listener());
    },
    subscribe: ({ listener }) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
