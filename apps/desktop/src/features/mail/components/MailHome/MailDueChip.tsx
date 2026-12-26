import { Chip, ICON_SIZE } from '@goodboy/ui';
import { Clock } from '@goodboy/ui/icons';

type Props = {
  readonly label: string;
};

export const MailDueChip = ({ label }: Props) => (
  <Chip tone="warning" label={label} icon={<Clock size={ICON_SIZE.mark} aria-hidden />} />
);
