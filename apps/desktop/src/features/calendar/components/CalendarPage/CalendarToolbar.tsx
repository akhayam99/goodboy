import type { ReactNode } from 'react';
import {
  AnchoredPopover,
  Button,
  ICON_SIZE,
  IconButton,
  SegmentedTabs,
  useDropdown,
} from '@goodboy/ui';
import { Calendar, ChevronLeft, ChevronRight } from '@goodboy/ui/icons';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';
import type { StepDirection } from '../../calendarStepOf';
import type { CalendarView } from '../../calendarView';
import { CalendarMonth } from './CalendarMonth';

type Props = {
  readonly span: CalendarView;
  readonly onSpan: (span: CalendarView) => void;
  readonly rangeLabel: string;
  readonly hasMonthRail: boolean;
  readonly shown: number;
  readonly now: number;
  readonly onStep: (direction: StepDirection) => void;
  readonly onToday: () => void;
  readonly onPick: (day: number) => void;
  readonly weekendNote: string | null;
  readonly onOpenWeekend: () => void;
  readonly yourListCount: number;
  readonly onOpenYourList: () => void;
  readonly onOpenMeetings: () => void;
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
  hasMonthRail,
  shown,
  now,
  onStep,
  onToday,
  onPick,
  weekendNote,
  onOpenWeekend,
  yourListCount,
  onOpenYourList,
  onOpenMeetings,
  sources,
}: Props) => {
  const month = useDropdown({
    side: 'bottom',
    align: 'start',
    expectedHeight: 232,
    expectedWidth: 232,
  });
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <SegmentedTabs
          size="xs"
          ariaLabel="Day or week"
          options={VIEWS}
          value={span}
          onChange={onSpan}
        />
        <Button size="xs" variant="quiet" onClick={onOpenYourList}>
          {NAMES.yourList}
          {yourListCount > 0 ? (
            <span data-your-list-count="" className="tabular-nums text-warning">
              {yourListCount}
            </span>
          ) : null}
        </Button>
        <Button size="xs" variant="quiet" onClick={onOpenMeetings}>
          Meetings
        </Button>
        <div className="flex items-center gap-1">
          <IconButton
            icon={ChevronLeft}
            label="Previous"
            shortcut="calendar.previous"
            size="xs"
            onClick={() => onStep(-1)}
          />
          <IconButton
            icon={ChevronRight}
            label="Next"
            shortcut="calendar.next"
            size="xs"
            onClick={() => onStep(1)}
          />
          <Button
            size="xs"
            variant="quiet"
            title={`Today, ${shortcutGlyphs('calendar.today')}`}
            onClick={onToday}
          >
            Today
          </Button>
        </div>
        {hasMonthRail ? (
          <h2 aria-live="polite" className="min-w-0 truncate text-heading text-foreground">
            {rangeLabel}
          </h2>
        ) : (
          <AnchoredPopover
            dropdown={month}
            role="dialog"
            ariaLabel="Jump to a date"
            className="w-56 p-3"
            trigger={
              <Button
                size="xs"
                variant="quiet"
                title="Jump to a date"
                aria-expanded={month.open}
                onClick={month.toggle}
              >
                <Calendar size={ICON_SIZE.row} aria-hidden />
                <span aria-live="polite">{rangeLabel}</span>
              </Button>
            }
          >
            <CalendarMonth
              shown={shown}
              now={now}
              onPick={(day) => {
                onPick(day);
                month.close();
              }}
            />
          </AnchoredPopover>
        )}
        {weekendNote === null ? null : (
          <Button size="xs" variant="quiet" onClick={onOpenWeekend}>
            {weekendNote}
          </Button>
        )}
      </div>
      <div className="flex items-center gap-2">{sources}</div>
    </div>
  );
};
