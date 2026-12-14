import { IconButton } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';

type Props = {
  readonly label: string;
  readonly onClose: () => void;
};

export const StudioCloseButton = ({ label, onClose }: Props) => (
  <IconButton icon={X} label={label} shortcut="app.close" size="xs" onClick={onClose} />
);
