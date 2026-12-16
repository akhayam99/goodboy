import type { PaneRect, PaneSide } from '../pane/paneTree';

export type DropMarkShape =
  | {
      readonly kind: 'edge';
      readonly id: string;
      readonly side: PaneSide;
      readonly rect: PaneRect;
    }
  | { readonly kind: 'landing'; readonly id: string; readonly rect: PaneRect }
  | { readonly kind: 'replace'; readonly id: string; readonly rect: PaneRect }
  | {
      readonly kind: 'insert';
      readonly id: string;
      readonly rect: PaneRect;
      readonly wash: PaneRect | null;
    };
