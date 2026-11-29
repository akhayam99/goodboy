import type { StepDirection } from '../../calendarStepOf';
import type { CalendarView } from '../../calendarView';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';

type Params = {
  readonly onStep: (direction: StepDirection) => void;
  readonly onToday: () => void;
  readonly onSpan: (span: CalendarView) => void;
  readonly isEnabled: boolean;
};

export const useCalendarKeys = ({ onStep, onToday, onSpan, isEnabled }: Params) => {
  useShortcut('calendar.previous', () => onStep(-1), isEnabled);
  useShortcut('calendar.previousKey', () => onStep(-1), isEnabled);
  useShortcut('calendar.next', () => onStep(1), isEnabled);
  useShortcut('calendar.nextKey', () => onStep(1), isEnabled);
  useShortcut('calendar.today', onToday, isEnabled);
  useShortcut('calendar.day', () => onSpan('day'), isEnabled);
  useShortcut('calendar.week', () => onSpan('week'), isEnabled);
};
