import type { PaneSide } from './pane/paneTree';

export const PANE_SIDE_WORDS = {
  left: 'Left',
  right: 'Right',
  top: 'Top',
  bottom: 'Bottom',
} as const satisfies Record<PaneSide, string>;
