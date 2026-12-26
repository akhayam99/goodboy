import type { SliceDeps } from '../../slice-types';
import { createCaptureSlice } from '../capture';
import { addCalendarSource } from './addCalendarSource';
import { createMeetingsSlice } from '../meetings';
import { createNotesSlice } from '../notes';
import { loadCalendarEvents } from './loadCalendarEvents';
import { loadCalendarSources } from './loadCalendarSources';
import { removeCalendarSource } from './removeCalendarSource';
import { setCalendarRole } from './setCalendarRole';
import { showCalendarDay } from './showCalendarDay';
import { showCalendarDays } from './showCalendarDays';

export const createCalendarSlice = ({ set, get }: SliceDeps) => ({
  ...createMeetingsSlice({ set, get }),
  ...createCaptureSlice({ set, get }),
  ...createNotesSlice({ set, get }),
  loadCalendarSources: loadCalendarSources({ set, get }),
  addCalendarSource: addCalendarSource({ set, get }),
  removeCalendarSource: removeCalendarSource({ set, get }),
  setCalendarRole: setCalendarRole({ set, get }),
  loadCalendarEvents: loadCalendarEvents({ set, get }),
  showCalendarDay: showCalendarDay({ set, get }),
  showCalendarDays: showCalendarDays({ set, get }),
});

export { calendarInitialState } from './state';
