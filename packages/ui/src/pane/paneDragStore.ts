import type { PaneLanding } from './paneDropTarget';
import type { PaneSpot } from './paneSpotsOf';
import type { PaneRect } from './paneTree';
import type { PaneCellBox, PaneZone } from './paneZoneAt';

export type PaneDragView = {
  readonly id: string;
  readonly title: string;
  readonly x: number;
  readonly y: number;
  readonly stage: PaneRect | null;
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly spots: ReadonlyArray<PaneSpot>;
  readonly zone: PaneZone | null;
  readonly landing: ReadonlyArray<PaneLanding> | null;
  readonly isDropping: boolean;
  readonly label: string | null;
  readonly sentence: string | null;
};

type Listener = () => void;

type SetParams = {
  readonly view: PaneDragView | null;
  readonly isHandedOff?: boolean;
};

type SubscribeParams = {
  readonly listener: Listener;
};

export type PaneDragStore = {
  readonly get: () => PaneDragView | null;
  readonly isHandedOff: () => boolean;
  readonly set: (params: SetParams) => void;
  readonly subscribe: (params: SubscribeParams) => () => void;
};

let current: PaneDragView | null = null;
let isHandedOffNow = false;
const listeners = new Set<Listener>();

export const paneDragStore: PaneDragStore = {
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
