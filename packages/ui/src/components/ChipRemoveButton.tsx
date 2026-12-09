import { X } from '../icons';
import { FOCUS_RING } from '../focusRing';
import { ICON_SIZE } from '../iconSize';
import { cn } from '../cn';
import { Tooltip } from './Tooltip';

export type ChipRemoveButtonProps = {
  readonly label: string;
  readonly onRemove: () => void;
};

export const ChipRemoveButton = ({ label, onRemove }: ChipRemoveButtonProps) => (
  <Tooltip content={label}>
    <button
      type="button"
      aria-label={label}
      onClick={onRemove}
      className={cn(
        'flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm text-faint-foreground hover:bg-hover hover:text-foreground',
        FOCUS_RING,
      )}
    >
      <X size={ICON_SIZE.row} aria-hidden />
    </button>
  </Tooltip>
);
