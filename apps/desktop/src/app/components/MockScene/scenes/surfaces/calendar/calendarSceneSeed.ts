import type { InvokeArgs } from '@tauri-apps/api/core';
import {
  brandId,
  type CalendarEvent,
  type CalendarGuest,
  type CalendarSourceId,
} from '@goodboy/types';
import { mockSceneIpc } from '../../mockSceneIpc';
import type { IpcHandler } from '../../sceneIpcAnswer';
import { payloadString } from '../../audit/ipcPayload';
import { WORKSPACE_ID } from '../../BoardScene';
import { dayStartOf } from '../../../../../../features/calendar/dayStartOf';

export type CalendarSceneVariant =
  'day' | 'live' | 'open' | 'late' | 'week' | 'reminders' | 'empty' | 'busy' | 'quiet';

type ReminderRow = {
  readonly id: string;
  readonly workspace_id: string;
  readonly kind: string;
  readonly text: string;
  readonly body: string;
  readonly trigger_kind: string;
  readonly due_at: number | null;
  readonly offset_ms: number | null;
  readonly target_kind: string | null;
  readonly target_id: string | null;
  readonly meeting_id: string | null;
  readonly repo_path: string | null;
  readonly snoozed_until: number | null;
  readonly done_at: number | null;
  readonly created_at: number;
};

type Params = {
  readonly variant: CalendarSceneVariant;
};

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const SOURCE_ID = brandId<CalendarSourceId>({ value: 'scene-source-mac' });
const WORK = 'scene-calendar-work';
const FOCUS = 'scene-calendar-focus';
const PERSONAL = 'scene-calendar-personal';

type EventParams = {
  readonly id: string;
  readonly calendarId: string;
  readonly title: string;
  readonly start: number;
  readonly minutes: number;
  readonly callLink?: string;
  readonly attendees?: ReadonlyArray<string>;
  readonly guests?: ReadonlyArray<CalendarGuest>;
};

type NamesParams = {
  readonly names: ReadonlyArray<string>;
};

const guestsNamed = ({ names }: NamesParams): ReadonlyArray<CalendarGuest> =>
  names.map((name, index) => ({
    name,
    status: 'accepted',
    isOrganizer: index === 0,
    isYou: false,
  }));

const eventOf = ({
  id,
  calendarId,
  title,
  start,
  minutes,
  callLink,
  attendees = [],
  guests,
}: EventParams): CalendarEvent => ({
  id,
  sourceId: SOURCE_ID,
  calendarId,
  uid: `${id}@scene`,
  title,
  start,
  end: start + minutes * MINUTE_MS,
  isAllDay: false,
  location: null,
  callLink: callLink ?? null,
  isCallLinkTrusted: callLink !== undefined,
  attendees: guests ?? guestsNamed({ names: attendees }),
  status: 'confirmed',
  isBusyOnly: false,
});

type NowParams = {
  readonly now: number;
};

type DayParams = NowParams & {
  readonly isStandupLive: boolean;
};

const dayEventsOf = ({ now, isStandupLive }: DayParams): ReadonlyArray<CalendarEvent> => [
  eventOf({
    id: 'scene-standup',
    calendarId: WORK,
    title: 'ledger-core standup',
    start: isStandupLive ? now - 6 * MINUTE_MS : now - 48 * MINUTE_MS,
    minutes: isStandupLive ? 30 : 15,
    callLink: 'https://meet.google.com/abc-defg-hij',
    attendees: ['Mara Ilic', 'Teo Brand', 'Ines Kova'],
  }),
  eventOf({
    id: 'scene-northwind',
    calendarId: WORK,
    title: 'Northwind sync: payments-api rollout',
    start: now + 12 * MINUTE_MS,
    minutes: 30,
    callLink: 'https://meet.google.com/xyz-abcd-efg',
    guests: [
      { name: 'Mara Ilic', status: 'accepted', isOrganizer: true, isYou: false },
      { name: 'Dov Arent', status: 'declined', isOrganizer: false, isYou: false },
      { name: 'Lea Moro', status: 'tentative', isOrganizer: false, isYou: false },
      { name: 'Nia Berg', status: 'accepted', isOrganizer: false, isYou: true },
    ],
  }),
  eventOf({
    id: 'scene-focus',
    calendarId: FOCUS,
    title: 'Focus',
    start: now + 102 * MINUTE_MS,
    minutes: 90,
  }),
  eventOf({
    id: 'scene-cascadia',
    calendarId: WORK,
    title: 'Cascadia design review',
    start: now + 222 * MINUTE_MS,
    minutes: 45,
    callLink: 'https://acme.zoom.us/j/123456789',
    attendees: ['Lea Moro', 'Teo Brand'],
  }),
  eventOf({
    id: 'scene-personal',
    calendarId: PERSONAL,
    title: 'Dentist',
    start: now + 372 * MINUTE_MS,
    minutes: 45,
  }),
];

type ClockParams = {
  readonly anchor: number;
  readonly day: number;
  readonly hour: number;
  readonly minute?: number;
};

const clockOf = ({ anchor, day, hour, minute = 0 }: ClockParams): number => {
  const first = new Date(anchor);
  return new Date(
    first.getFullYear(),
    first.getMonth(),
    first.getDate() + day,
    hour,
    minute,
  ).getTime();
};

const STANDUP_ATTENDEES = ['Mara Ilic', 'Teo Brand', 'Ines Kova'];
const WORKDAYS = [0, 1, 2, 3, 4];

const weekEventsOf = ({ now }: NowParams): ReadonlyArray<CalendarEvent> => {
  const anchor = dayStartOf({ at: now });
  const at = ({ day, hour, minute }: Omit<ClockParams, 'anchor'>): number =>
    clockOf({ anchor, day, hour, ...(minute !== undefined && { minute }) });
  return [
    ...WORKDAYS.map((day) =>
      eventOf({
        id: `scene-standup-${day}`,
        calendarId: WORK,
        title: 'ledger-core standup',
        start: at({ day, hour: 9, minute: 30 }),
        minutes: 15,
        callLink: 'https://meet.google.com/abc-defg-hij',
        attendees: STANDUP_ATTENDEES,
      }),
    ),
    eventOf({
      id: 'scene-harborline',
      calendarId: WORK,
      title: 'Harborline planning',
      start: at({ day: 0, hour: 10 }),
      minutes: 90,
    }),
    eventOf({
      id: 'scene-focus-mon',
      calendarId: FOCUS,
      title: 'Focus',
      start: at({ day: 0, hour: 13 }),
      minutes: 60,
    }),
    eventOf({
      id: 'scene-acme-onboarding',
      calendarId: WORK,
      title: 'Acme onboarding',
      start: at({ day: 1, hour: 10 }),
      minutes: 60,
    }),
    eventOf({
      id: 'scene-design-crit',
      calendarId: WORK,
      title: 'Harborline design crit',
      start: at({ day: 1, hour: 10, minute: 30 }),
      minutes: 60,
    }),
    eventOf({
      id: 'scene-one-on-one',
      calendarId: WORK,
      title: '1:1 with Ada',
      start: at({ day: 1, hour: 10, minute: 45 }),
      minutes: 30,
    }),
    eventOf({
      id: 'scene-incident',
      calendarId: WORK,
      title: 'notify-relay incident review',
      start: at({ day: 1, hour: 16 }),
      minutes: 30,
    }),
    eventOf({
      id: 'scene-northwind',
      calendarId: WORK,
      title: 'Northwind sync: payments-api rollout',
      start: at({ day: 2, hour: 11 }),
      minutes: 45,
      callLink: 'https://meet.google.com/xyz-abcd-efg',
      attendees: ['Mara Ilic', 'dov.arent@northwind.test', 'Lea Moro'],
    }),
    eventOf({
      id: 'scene-lunch',
      calendarId: PERSONAL,
      title: 'Lunch with Mira',
      start: at({ day: 2, hour: 12, minute: 30 }),
      minutes: 60,
    }),
    eventOf({
      id: 'scene-migration',
      calendarId: WORK,
      title: 'payments-api migration review',
      start: at({ day: 2, hour: 14 }),
      minutes: 60,
    }),
    eventOf({
      id: 'scene-security',
      calendarId: WORK,
      title: 'Acme security questions',
      start: at({ day: 2, hour: 14 }),
      minutes: 30,
    }),
    eventOf({
      id: 'scene-roadmap',
      calendarId: WORK,
      title: 'Northwind roadmap sync',
      start: at({ day: 2, hour: 14, minute: 5 }),
      minutes: 55,
    }),
    eventOf({
      id: 'scene-cascadia-crit',
      calendarId: WORK,
      title: 'Cascadia design crit',
      start: at({ day: 2, hour: 14, minute: 5 }),
      minutes: 40,
    }),
    eventOf({
      id: 'scene-focus-thu',
      calendarId: FOCUS,
      title: 'Focus',
      start: at({ day: 3, hour: 10 }),
      minutes: 180,
    }),
    eventOf({
      id: 'scene-cascadia',
      calendarId: WORK,
      title: 'Cascadia design review',
      start: at({ day: 3, hour: 15 }),
      minutes: 45,
      callLink: 'https://acme.zoom.us/j/123456789',
      attendees: ['Lea Moro', 'Teo Brand'],
    }),
    {
      ...eventOf({
        id: 'scene-offsite',
        calendarId: WORK,
        title: 'Cascadia offsite',
        start: at({ day: 4, hour: 0 }),
        minutes: 0,
      }),
      end: at({ day: 4, hour: 23, minute: 59 }),
      isAllDay: true,
    },
    eventOf({
      id: 'scene-retro',
      calendarId: WORK,
      title: 'Harborline retro',
      start: at({ day: 4, hour: 16 }),
      minutes: 45,
    }),
  ];
};

const lateEventOf = ({ now }: NowParams): CalendarEvent =>
  eventOf({
    id: 'scene-late-launch',
    calendarId: WORK,
    title: 'Cascadia launch call',
    start: clockOf({ anchor: dayStartOf({ at: now }), day: 2, hour: 22, minute: 30 }),
    minutes: 45,
    callLink: 'https://meet.google.com/lat-eeve-nts',
    attendees: ['Lea Moro', 'Teo Brand', 'Ines Kova'],
  });

const sourceRows = [
  { id: SOURCE_ID, kind: 'eventkit', label: 'This Mac', host: null, created_at: 1 },
];

type RolesParams = {
  readonly variant: CalendarSceneVariant;
};

const roleRowsOf = ({ variant }: RolesParams) => [
  { source_id: SOURCE_ID, calendar_id: FOCUS, role: 'focus' },
  { source_id: SOURCE_ID, calendar_id: PERSONAL, role: 'busy' },
  ...(variant === 'busy' ? [{ source_id: SOURCE_ID, calendar_id: WORK, role: 'busy' }] : []),
];

const reminderRowsOf = ({ now }: NowParams): Array<ReminderRow> => [
  {
    id: 'scene-reminder-merge',
    workspace_id: WORKSPACE_ID,
    kind: 'reminder',
    body: '',
    text: 'Merge payments-api #412',
    trigger_kind: 'time',
    due_at: now + 2 * HOUR_MS,
    offset_ms: null,
    target_kind: null,
    target_id: null,
    meeting_id: null,
    repo_path: null,
    snoozed_until: null,
    done_at: null,
    created_at: now - DAY_MS,
  },
  {
    id: 'scene-reminder-reply',
    workspace_id: WORKSPACE_ID,
    kind: 'reminder',
    body: '',
    text: 'Reply to Mara about the rollout',
    trigger_kind: 'time',
    due_at: now + 4 * HOUR_MS,
    offset_ms: null,
    target_kind: null,
    target_id: null,
    meeting_id: null,
    repo_path: null,
    snoozed_until: null,
    done_at: null,
    created_at: now - DAY_MS,
  },
  {
    id: 'scene-reminder-plan',
    workspace_id: WORKSPACE_ID,
    kind: 'reminder',
    body: '',
    text: 'Review the notify-relay plan',
    trigger_kind: 'time',
    due_at: now + DAY_MS,
    offset_ms: null,
    target_kind: null,
    target_id: null,
    meeting_id: null,
    repo_path: null,
    snoozed_until: null,
    done_at: null,
    created_at: now - DAY_MS,
  },
];

type HourRowParams = NowParams & {
  readonly id: string;
  readonly text: string;
  readonly day: number;
  readonly hour: number;
  readonly minute?: number;
};

const hourRowOf = ({ now, id, text, ...clock }: HourRowParams): ReminderRow => ({
  id,
  workspace_id: WORKSPACE_ID,
  kind: 'reminder',
  body: '',
  text,
  trigger_kind: 'time',
  due_at: clockOf({ anchor: dayStartOf({ at: now }), ...clock }),
  offset_ms: null,
  target_kind: null,
  target_id: null,
  meeting_id: null,
  repo_path: null,
  snoozed_until: null,
  done_at: null,
  created_at: now - DAY_MS,
});

const MORNING_TEXTS: ReadonlyArray<string> = [
  'Answer Mara on the rollout dates',
  'Close the old branches of ledger-core',
  'Update the runbook for the relay',
  'Tell Dov that the certificate was renewed',
];

const hourRowsOf = ({ now }: NowParams): Array<ReminderRow> => [
  ...MORNING_TEXTS.map((text, index) =>
    hourRowOf({ now, id: `scene-reminder-morning-${index}`, text, day: 1, hour: 9 }),
  ),
  hourRowOf({ now, id: 'scene-reminder-key', text: 'Renew the relay key', day: 1, hour: 18 }),
  hourRowOf({
    now,
    id: 'scene-reminder-dates',
    text: 'Bring the rollout dates',
    day: 2,
    hour: 11,
    minute: 15,
  }),
  hourRowOf({ now, id: 'scene-reminder-audit', text: 'Ask about the audit', day: 2, hour: 14 }),
  hourRowOf({ now, id: 'scene-reminder-export', text: 'Look at the export', day: 3, hour: 11 }),
];

type PayloadParams = {
  readonly payload: InvokeArgs | undefined;
};

const paramsOf = ({ payload }: PayloadParams): ReadonlyArray<unknown> => {
  if (payload === undefined || Array.isArray(payload) || payload instanceof ArrayBuffer) {
    return [];
  }
  if (payload instanceof Uint8Array) {
    return [];
  }
  const params = payload['params'];
  return Array.isArray(params) ? params : [];
};

type VariantNowParams = NowParams & {
  readonly variant: CalendarSceneVariant;
};

const eventsOf = ({ variant, now }: VariantNowParams): ReadonlyArray<CalendarEvent> => {
  if (variant === 'quiet' || variant === 'empty') {
    return [];
  }
  if (variant === 'day' || variant === 'live') {
    return dayEventsOf({ now, isStandupLive: variant === 'live' });
  }
  if (variant === 'late') {
    return [...weekEventsOf({ now }), lateEventOf({ now })];
  }
  return weekEventsOf({ now });
};

export const calendarSceneAnswerOf = ({ variant }: Params): IpcHandler => {
  const now = Date.now();
  const isEmpty = variant === 'empty';
  const events = eventsOf({ variant, now });
  const reminders = isEmpty
    ? []
    : variant === 'reminders'
      ? hourRowsOf({ now })
      : reminderRowsOf({ now });

  return (command, payload) => {
    const sql = (payloadString({ payload, key: 'sql' }) ?? '').replace(/\s+/g, ' ');
    const params = paramsOf({ payload });
    if (command === 'calendar_list_events') {
      return { items: events, failedSources: [] };
    }
    if (command === 'calendar_contacts_access_state') {
      return 'not-determined';
    }
    if (command === 'calendar_contacts_request_access') {
      return 'granted';
    }
    if (command === 'calendar_guest_photos') {
      return [];
    }
    if (command === 'db_select' && sql.includes('FROM workspace_values')) {
      return (variant === 'day' || variant === 'live') && params[1] === 'calendar.span'
        ? [{ value: 'day' }]
        : [];
    }
    if (command === 'db_select' && sql.includes('FROM calendar_sources')) {
      return isEmpty ? [] : sourceRows;
    }
    if (command === 'db_select' && sql.includes('FROM calendar_roles')) {
      return isEmpty ? [] : roleRowsOf({ variant });
    }
    if (command === 'db_select' && sql.includes('FROM reminders') && sql.includes('WHERE id = ?')) {
      return reminders.filter((row) => row.id === params[0]);
    }
    if (command === 'db_select' && sql.includes('FROM reminders')) {
      return reminders;
    }
    if (command === 'db_execute' && sql.startsWith('INSERT INTO reminders')) {
      reminders.push({
        id: String(params[0]),
        workspace_id: String(params[1]),
        kind: String(params[2]),
        text: String(params[3]),
        body: String(params[4]),
        trigger_kind: String(params[5]),
        due_at: typeof params[6] === 'number' ? params[6] : null,
        offset_ms: null,
        target_kind: null,
        target_id: null,
        meeting_id: null,
        repo_path: null,
        snoozed_until: null,
        done_at: null,
        created_at: now,
      });
      return { rowsAffected: 1 };
    }
    if (command === 'db_execute' && sql.startsWith('UPDATE reminders SET done_at = ?')) {
      const row = reminders.find((entry) => entry.id === params[2] && entry.done_at === null);
      if (row === undefined) {
        return { rowsAffected: 0 };
      }
      reminders.splice(reminders.indexOf(row), 1, { ...row, done_at: Number(params[0]) });
      return { rowsAffected: 1 };
    }
    if (command === 'db_execute' && sql.startsWith('UPDATE reminders SET done_at = NULL')) {
      const row = reminders.find((entry) => entry.id === params[1] && entry.done_at === params[3]);
      if (row === undefined) {
        return { rowsAffected: 0 };
      }
      reminders.splice(reminders.indexOf(row), 1, { ...row, done_at: null });
      return { rowsAffected: 1 };
    }
    return null;
  };
};

export const installCalendarScene = ({ variant }: Params): void => {
  mockSceneIpc(calendarSceneAnswerOf({ variant }));
};
