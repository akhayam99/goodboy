import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { createSerialQueue } from '../../runtime/state-writes/serialQueue';

export const calendarWrites = {
  loads: createLatestOnly(),
  roles: createSerialQueue(),
  sourcesKey: 'calendar-sources',
  dayKey: 'calendar-day',
};
