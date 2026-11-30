import type { ShortcutEntry } from './registry';

export const CALENDAR_SHORTCUTS = {
  'calendar.previous': {
    combo: 'ArrowLeft',
    label: 'Previous week or day',
    plane: 'pane',
    group: 'navigate',
    scope: 'calendarPage',
  },
  'calendar.previousKey': {
    combo: 'KeyK',
    label: 'Previous week or day',
    plane: 'pane',
    group: 'navigate',
    scope: 'calendarPage',
  },
  'calendar.next': {
    combo: 'ArrowRight',
    label: 'Next week or day',
    plane: 'pane',
    group: 'navigate',
    scope: 'calendarPage',
  },
  'calendar.nextKey': {
    combo: 'KeyJ',
    label: 'Next week or day',
    plane: 'pane',
    group: 'navigate',
    scope: 'calendarPage',
  },
  'calendar.today': {
    combo: 'KeyT',
    label: 'Go to today',
    plane: 'pane',
    group: 'navigate',
    scope: 'calendarPage',
  },
  'calendar.day': {
    combo: 'KeyD',
    label: 'Show the day',
    plane: 'pane',
    group: 'views',
    scope: 'calendarPage',
  },
  'calendar.week': {
    combo: 'KeyW',
    label: 'Show the week',
    plane: 'pane',
    group: 'views',
    scope: 'calendarPage',
  },
} as const satisfies Record<string, ShortcutEntry>;
