import { useAppStore } from '../../store';
import { listCalendarEvents } from './listCalendarEvents';

export const rereadCalendarDay = async (): Promise<void> => {
  const { calendarDay, loadCalendarEvents } = useAppStore.getState();
  if (calendarDay !== null) {
    await loadCalendarEvents({ range: calendarDay.range, listEvents: listCalendarEvents });
  }
};
