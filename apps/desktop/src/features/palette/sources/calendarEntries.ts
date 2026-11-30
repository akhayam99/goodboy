import { Calendar, ChevronLeft, ChevronRight } from '@goodboy/ui/icons';
import type { CalendarView } from '../../calendar/calendarView';
import type { StepDirection } from '../../calendar/calendarStepOf';
import type { PaletteEntry } from '../types';

type StepParams = {
  readonly direction: StepDirection;
};

type SpanParams = {
  readonly span: CalendarView;
};

type Params = {
  readonly isOnCalendar: boolean;
  readonly span: CalendarView;
  readonly onStep: (params: StepParams) => void;
  readonly onToday: () => void;
  readonly onSpan: (params: SpanParams) => void;
};

export const calendarEntries = ({
  isOnCalendar,
  span,
  onStep,
  onToday,
  onSpan,
}: Params): ReadonlyArray<PaletteEntry> => {
  if (!isOnCalendar) {
    return [];
  }
  const unit = span === 'day' ? 'day' : 'week';
  return [
    {
      key: 'action:calendar-today',
      label: 'Go to today',
      secondary: ['Calendar today', 'Jump to today'],
      kind: 'action',
      group: 'action',
      icon: Calendar,
      shortcut: 'calendar.today',
      run: onToday,
    },
    {
      key: 'action:calendar-next',
      label: `Next ${unit}`,
      secondary: ['Calendar next', 'Forward in the calendar'],
      kind: 'action',
      group: 'action',
      icon: ChevronRight,
      shortcut: 'calendar.next',
      run: () => onStep({ direction: 1 }),
    },
    {
      key: 'action:calendar-previous',
      label: `Previous ${unit}`,
      secondary: ['Calendar previous', 'Back in the calendar'],
      kind: 'action',
      group: 'action',
      icon: ChevronLeft,
      shortcut: 'calendar.previous',
      run: () => onStep({ direction: -1 }),
    },
    {
      key: 'action:calendar-day',
      label: 'Show the day',
      secondary: ['Calendar day view'],
      kind: 'action',
      group: 'action',
      icon: Calendar,
      shortcut: 'calendar.day',
      run: () => onSpan({ span: 'day' }),
    },
    {
      key: 'action:calendar-week',
      label: 'Show the week',
      secondary: ['Calendar week view'],
      kind: 'action',
      group: 'action',
      icon: Calendar,
      shortcut: 'calendar.week',
      run: () => onSpan({ span: 'week' }),
    },
  ];
};
