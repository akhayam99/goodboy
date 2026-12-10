import type { PaneCellBox, PaneZone } from './paneZoneAt';
import type { PaneRect } from './paneTree';

export type PaneJudgement =
  | { readonly isAllowed: true; readonly label: string }
  | { readonly isAllowed: false; readonly sentence: string };

export type PaneDropRequest = {
  readonly id: string;
  readonly zone: PaneZone;
};

export type PaneDropTarget = {
  readonly cells: () => ReadonlyArray<PaneCellBox>;
  readonly stage: () => PaneRect | null;
  readonly judge: (params: PaneDropRequest) => PaneJudgement;
  readonly onDrop: (params: PaneDropRequest) => void;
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
