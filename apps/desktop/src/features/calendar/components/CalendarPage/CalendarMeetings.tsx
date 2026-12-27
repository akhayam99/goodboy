import { Button, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../shared/utils/names';

type Props = {
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

export const CalendarMeetings = ({ isOpen, onToggle }: Props) => (
  <Button
    size="xs"
    variant="quiet"
    title={NAMES.meetings}
    aria-label={NAMES.meetings}
    aria-expanded={isOpen}
    onClick={onToggle}
  >
    <CONCEPT_ICONS.meetings size={ICON_SIZE.row} aria-hidden />
    <span className="hidden @2xl/title:inline">{NAMES.meetings}</span>
  </Button>
);
