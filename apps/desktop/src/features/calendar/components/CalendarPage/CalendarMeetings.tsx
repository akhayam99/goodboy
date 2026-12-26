import { Button, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../shared/utils/names';

type Props = {
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

export const CalendarMeetings = ({ isOpen, onToggle }: Props) => (
  <Button size="xs" variant="quiet" aria-expanded={isOpen} onClick={onToggle}>
    <CONCEPT_ICONS.meetings size={ICON_SIZE.row} aria-hidden />
    {NAMES.meetings}
  </Button>
);
