import type { PaneSide } from './pane/paneTree';

export type DockStageRoom = {
  readonly width: number;
  readonly height: number;
};

export type DockMoveTarget =
  | { readonly at: 'beside'; readonly key: string; readonly side: 'before' | 'after' }
  | { readonly at: 'above' | 'below' | 'swap'; readonly key: string }
  | { readonly at: 'tab'; readonly key: string; readonly keeps?: ReadonlyArray<string> }
  | { readonly at: 'bottom'; readonly index: number }
  | { readonly at: 'page' }
  | {
      readonly at: 'stage';
      readonly anchorId: string;
      readonly side: PaneSide;
      readonly room?: DockStageRoom;
    };

export type DockMoveUnit = 'panel' | 'cell';
