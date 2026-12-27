import { brandId, type ReminderId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { CALENDAR_LINES_KEY } from './calendarLinesOf';

type Params = {
  readonly key: string;
};

export const openCalendarLine = ({ key }: Params): void => {
  const { openNotes } = useAppStore.getState();
  if (key.startsWith(CALENDAR_LINES_KEY)) {
    openNotes({});
    return;
  }
  openNotes({ entryId: brandId<ReminderId>({ value: key }) });
};
