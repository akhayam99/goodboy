import { IconButton } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import { NAMES } from '../../../../shared/utils/names';

type Props = {
  readonly onClose: () => void;
};

export const CardClose = ({ onClose }: Props) => (
  <IconButton
    icon={X}
    size="xs"
    label={NAMES.close}
    tooltipSide="top"
    onClick={onClose}
    className="shrink-0"
  />
);
