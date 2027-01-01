import type { PaneCellBox, PaneZone } from './paneZoneAt';
import type { PaneRect } from './paneTree';

export type PaneJudgement =
  | { readonly isAllowed: true; readonly label: string }
  | { readonly isAllowed: false; readonly sentence: string };

export type PaneDropRequest = {
  readonly id: string;
  readonly zone: PaneZone;
  readonly twinId?: string;
};

export type PaneLanding = {
  readonly id: string;
  readonly rect: PaneRect;
};

type ElementParams = {
  readonly id: string;
};

type FramesParams = {
  readonly width: number;
  readonly height: number;
  readonly without?: string;
};

type SubscribeParams = {
  readonly listener: () => void;
};

export type PaneDropTarget = {
  readonly cells: () => ReadonlyArray<PaneCellBox>;
  readonly stage: () => PaneRect | null;
  readonly judge: (params: PaneDropRequest) => PaneJudgement;
  readonly landing: (params: PaneDropRequest) => ReadonlyArray<PaneLanding> | null;
  readonly frames?: (params: FramesParams) => ReadonlyArray<PaneLanding> | null;
  readonly pageMinWidth?: (params: PaneDropRequest) => number | null;
  readonly element: (params: ElementParams) => HTMLElement | null;
  readonly isKnown?: (params: ElementParams) => boolean;
  readonly subscribe?: (params: SubscribeParams) => () => void;
  readonly onDrop: (params: PaneDropRequest) => boolean | Promise<boolean>;
};

type RegisterParams = {
  readonly target: PaneDropTarget;
};

export type PaneDropRegistry = {
  readonly register: (params: RegisterParams) => () => void;
  readonly current: () => PaneDropTarget | null;
};

let registered: PaneDropTarget | null = null;

export const paneDropRegistry: PaneDropRegistry = {
  register: ({ target }) => {
    registered = target;
    return () => {
      if (registered === target) {
        registered = null;
      }
    };
  },
  current: () => registered,
};
