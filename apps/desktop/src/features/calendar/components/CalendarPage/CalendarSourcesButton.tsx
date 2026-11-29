import { Button, ICON_SIZE } from '@goodboy/ui';
import { ChevronDown } from '@goodboy/ui/icons';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { useAppStore } from '../../../../store';

type Props = {
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

export const CalendarSourcesButton = ({ isOpen, onToggle }: Props) => {
  const sources = useAppStore((state) => state.calendarSources);
  const summary = joinFacts({
    facts: sources.map((source) => (source.kind === 'eventkit' ? 'This Mac' : source.label)),
  });
  return (
    <Button size="xs" variant="quiet" aria-expanded={isOpen} title={summary} onClick={onToggle}>
      Calendars
      <span className="max-w-40 truncate text-faint-foreground">{summary}</span>
      <ChevronDown size={ICON_SIZE.row} aria-hidden />
    </Button>
  );
};
