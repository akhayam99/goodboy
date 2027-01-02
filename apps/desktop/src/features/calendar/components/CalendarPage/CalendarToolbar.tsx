import type { ReactNode } from 'react';
import {
  AnchoredPopover,
  Button,
  ICON_SIZE,
  IconButton,
  SegmentedTabs,
  useDropdown,
} from '@goodboy/ui';
import { Crosshair, ChevronLeft, ChevronRight } from '@goodboy/ui/icons';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import type { StepDirection } from '../../calendarStepOf';
import type { CalendarView } from '../../calendarView';
import type { ShortRange } from '../../calendarViewOf';
import { CalendarMonth } from './CalendarMonth';
import { CalendarMeetings } from './CalendarMeetings';

type Props = {
  readonly span: CalendarView;
  readonly onSpan: (span: CalendarView) => void;
  readonly rangeLabel: string;
  readonly shortRange: ShortRange;
  readonly shown: number;
  readonly now: number;
  readonly onStep: (direction: StepDirection) => void;
  readonly onToday: () => void;
  readonly onPick: (day: number) => void;
  readonly days: number;
  readonly isMeetingsOpen: boolean;
  readonly onToggleMeetings: () => void;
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
  shortRange,
  shown,
  now,
  onStep,
  onToday,
  onPick,
  days,
  isMeetingsOpen,
  onToggleMeetings,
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
      className="flex min-w-0 flex-wrap items-center justify-end gap-tight @xl/title:gap-default"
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
              <span className="hidden @3xl/title:inline">{rangeLabel}</span>
              <span className="@3xl/title:hidden">
                {shortRange.month}
                <span className="hidden @lg/title:inline"> {shortRange.day}</span>
                {shortRange.end === null ? null : (
                  <span className="hidden @2xl/title:inline"> to {shortRange.end}</span>
                )}
              </span>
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
      <div data-calendar-head-group="step" className="flex items-center @xl/title:gap-tight">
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
          aria-label="Today"
          onClick={onToday}
        >
          <Crosshair size={ICON_SIZE.row} aria-hidden className="@xl/title:hidden" />
          <span className="hidden @xl/title:inline">Today</span>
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
      <div data-calendar-head-group="list" className="flex items-center @xl/title:gap-tight">
        <CalendarMeetings isOpen={isMeetingsOpen} onToggle={onToggleMeetings} />
        {sources}
      </div>
    </div>
  );
};
