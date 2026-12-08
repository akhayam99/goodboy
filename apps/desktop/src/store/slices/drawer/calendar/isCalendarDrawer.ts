import type { OpenDrawer } from '../state';

type Params = {
  readonly entry: OpenDrawer;
};

export const isCalendarDrawer = ({ entry }: Params): boolean =>
  entry.kind === 'calendar-event' ||
  entry.kind === 'calendar-more' ||
  entry.kind === 'calendar-add' ||
  entry.kind === 'calendar-meeting' ||
  entry.kind === 'calendar-notes';
