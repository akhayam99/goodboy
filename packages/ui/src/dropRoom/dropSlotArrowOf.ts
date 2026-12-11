import { ArrowDown, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUp } from '../icons';
import type { PaneSide } from '../pane/paneTree';

type Params = {
  readonly side: PaneSide | null;
};

const ARROWS = {
  left: ArrowLeft,
  right: ArrowRight,
  top: ArrowUp,
  bottom: ArrowDown,
} as const;

export const dropSlotArrowOf = ({ side }: Params) =>
  side === null ? ArrowLeftRight : ARROWS[side];
