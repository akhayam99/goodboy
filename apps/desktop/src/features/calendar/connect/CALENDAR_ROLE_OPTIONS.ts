import type { CalendarRole } from '@goodboy/types';
import type { SegmentedTabOption } from '@goodboy/ui';

export const CALENDAR_ROLE_OPTIONS: ReadonlyArray<SegmentedTabOption<CalendarRole>> = [
  { value: 'show', label: 'Show' },
  { value: 'busy', label: 'Busy only' },
  { value: 'hide', label: 'Hide' },
];
