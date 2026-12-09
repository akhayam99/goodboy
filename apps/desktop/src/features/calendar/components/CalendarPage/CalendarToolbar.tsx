import type { ReactNode } from 'react';
import { AnchoredPopover, Button, IconButton, SegmentedTabs, useDropdown } from '@goodboy/ui';
import { ChevronLeft, ChevronRight } from '@goodboy/ui/icons';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import type { StepDirection } from '../../calendarStepOf';
import type { CalendarView } from '../../calendarView';
import { CalendarMonth } from './CalendarMonth';
import { CalendarNotes } from './CalendarNotes';

type Props = {
  readonly span: CalendarView;
  readonly onSpan: (span: CalendarView) => void;
  readonly rangeLabel: string;
  readonly shown: number;
  readonly now: number;
  readonly onStep: (direction: StepDirection) => void;
  readonly onToday: () => void;
  readonly onPick: (day: number) => void;
  readonly days: number;
  readonly dueCount: number;
  readonly isNotesOpen: boolean;
  readonly onToggleNotes: () => void;
  readonly sources: ReactNode;
};

const VIEWS = [
  { value: 'day', label: 'Day', tooltip: `Show the day, ${shortcutGlyphs('calendar.day')}` },
  { value: 'week', label: 'Week', tooltip: `Show the week, ${shortcutGlyphs('calendar.week')}` },
] as const;

export const CalendarToolbar = ({
  span,
  onSpan,
  rangeLabel,
  shown,
  now,
  onStep,
  onToday,
  onPick,
  days,
  dueCount,
  isNotesOpen,
  onToggleNotes,
  sources,
}: Props) => {
  const month = useDropdown({
    side: 'bottom',
    align: 'start',
    expectedHeight: 232,
    expectedWidth: 232,
  });
  return (
    <div
      data-calendar-head=""
      className="flex min-w-0 flex-wrap items-center justify-end gap-default"
    >
      <AnchoredPopover
        dropdown={month}
        role="dialog"
        ariaLabel="Jump to a date"
        className="w-56 p-3"
        trigger={
          <Button
            size="xs"
            variant="quiet"
            aria-label="Jump to a date"
            aria-expanded={month.open}
            onClick={month.toggle}
          >
            <span aria-live="polite" className="text-heading text-foreground">
              {rangeLabel}
            </span>
          </Button>
        }
      >
        <CalendarMonth
          shown={shown}
          days={days}
          now={now}
          onPick={(day) => {
            onPick(day);
            month.close();
          }}
        />
      </AnchoredPopover>
      <div data-calendar-head-group="step" className="flex items-center gap-tight">
        <IconButton
          icon={ChevronLeft}
          label="Previous"
          shortcut="calendar.previous"
          size="xs"
          onClick={() => onStep(-1)}
        />
        <Button
          size="xs"
          variant="quiet"
          title={`Today, ${shortcutGlyphs('calendar.today')}`}
          onClick={onToday}
        >
          Today
        </Button>
        <IconButton
          icon={ChevronRight}
          label="Next"
          shortcut="calendar.next"
          size="xs"
          onClick={() => onStep(1)}
        />
      </div>
      <SegmentedTabs
        size="xs"
        ariaLabel="Day or week"
        options={VIEWS}
        value={span}
        onChange={onSpan}
      />
      <div data-calendar-head-group="list" className="flex items-center gap-tight">
        <CalendarNotes dueCount={dueCount} isOpen={isNotesOpen} onToggle={onToggleNotes} />
        {sources}
      </div>
    </div>
  );
};
