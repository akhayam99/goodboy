import type { ChipAction } from '../callChipTypes';
import type { ChipFace } from '../chipFaceTypes';
import { ChipCard } from './ChipCard';
import { ChipPill } from './ChipPill';

type ActParams = {
  readonly action: ChipAction;
};

type Props = {
  readonly face: ChipFace;
  readonly now: number;
  readonly canClose: boolean;
  readonly onAct: (params: ActParams) => void;
  readonly onClose: () => void;
};

export const CallChip = ({ face, now, canClose, onAct, onClose }: Props) => {
  if (face.kind === 'pill') {
    return <ChipPill face={face} now={now} canClose={canClose} onAct={onAct} onClose={onClose} />;
  }
  return <ChipCard face={face} now={now} onAct={onAct} onClose={onClose} />;
};
