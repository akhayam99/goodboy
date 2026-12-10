import { X } from '../icons';
import { ICON_SIZE } from '../iconSize';
import { IconButton } from './IconButton';

export type ChipRemoveButtonProps = {
  readonly label: string;
  readonly onRemove: () => void;
};

export const ChipRemoveButton = ({ label, onRemove }: ChipRemoveButtonProps) => (
  <IconButton
    icon={X}
    label={label}
    size="xs"
    iconSize={ICON_SIZE.row}
    className="size-4 cursor-pointer rounded-sm border-0 text-faint-foreground"
    onClick={onRemove}
  />
);
