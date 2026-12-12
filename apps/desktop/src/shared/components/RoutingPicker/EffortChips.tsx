import type { EffortAxis, EffortLevel } from '@goodboy/types';
import { EFFORT_LABEL } from '../../../features/chat/utils/chat-constants';
import { moveWithArrows } from './moveWithArrows';
import { PickerChip } from './PickerChip';

type Props = {
  readonly axis: EffortAxis;
  readonly value: EffortLevel;
  readonly canEdit: boolean;
  readonly onPick: (level: EffortLevel) => void;
};

type TitleParams = {
  readonly canEdit: boolean;
  readonly isAvailable: boolean;
};

const effortTitleOf = ({ canEdit, isAvailable }: TitleParams): string | undefined => {
  if (canEdit === false) {
    return 'Tuning is fixed in this context';
  }
  return isAvailable ? undefined : 'Not available for this model';
};

export const EffortChips = ({ axis, value, canEdit, onPick }: Props) => (
  <div
    role="group"
    aria-label={axis.label}
    onKeyDown={(event) => moveWithArrows({ event, orientation: 'horizontal' })}
    className="flex flex-1 flex-wrap justify-end gap-1 rounded-lg bg-background p-1"
  >
    {axis.levels.map(({ level, available: isAvailable }) => (
      <PickerChip
        key={level}
        label={EFFORT_LABEL[level]}
        active={value === level}
        disabled={canEdit === false || !isAvailable}
        isRoving
        title={effortTitleOf({ canEdit, isAvailable })}
        onSelect={() => onPick(level)}
      />
    ))}
  </div>
);
