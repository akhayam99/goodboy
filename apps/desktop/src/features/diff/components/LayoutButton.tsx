import { IconButton } from '@goodboy/ui';
import { Columns2 } from '@goodboy/ui/icons';
import type { DiffLayoutMode } from '../hooks/useDiffLayoutMode/diffLayoutMode';
import {
  SPLIT_MIN_INNER_PX,
  type EffectiveDiffLayout,
} from '../hooks/useDiffLayoutMode/effectiveDiffLayout';

type Props = {
  readonly fit: EffectiveDiffLayout;
  readonly onLayout: (mode: DiffLayoutMode) => void;
};

const ONE_COLUMN = 'Show in one column';
const TWO_COLUMNS = 'Show old and new side by side';
const TOO_NARROW = `Side by side needs ${SPLIT_MIN_INNER_PX}px`;

export const LayoutButton = ({ fit, onLayout }: Props) => {
  const isSplit = fit.layout === 'split';
  const label = isSplit ? ONE_COLUMN : TWO_COLUMNS;
  return (
    <IconButton
      icon={Columns2}
      size="sm"
      label={label}
      tooltip={fit.isSplitAvailable ? label : TOO_NARROW}
      aria-pressed={isSplit}
      disabled={!fit.isSplitAvailable}
      onClick={() => onLayout(isSplit ? 'unified' : 'split')}
    />
  );
};
