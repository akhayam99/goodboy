import type { PaneSide } from '../pane/paneTree';

type Params = {
  readonly side: PaneSide | null;
};

const LABELS = {
  left: 'Left',
  right: 'Right',
  top: 'Top',
  bottom: 'Bottom',
} as const satisfies Record<PaneSide, string>;

export const dropSlotLabelOf = ({ side }: Params): string =>
  side === null ? 'Swap' : LABELS[side];
