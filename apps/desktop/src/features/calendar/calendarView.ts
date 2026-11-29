import type { CalendarSpan } from '@goodboy/ui';

export type CalendarView = CalendarSpan;

export type SelectEventParams = {
  readonly id: string;
  readonly anchor: HTMLElement;
};
