import type { MeetingId, WorkspaceId } from './ids';

export * from './meetings';

export type CalendarSourceId = string & { readonly __brand: 'CalendarSourceId' };
export type ReminderId = string & { readonly __brand: 'ReminderId' };

export const CALENDAR_SOURCE_KINDS = ['eventkit', 'ics'] as const;
export type CalendarSourceKind = (typeof CALENDAR_SOURCE_KINDS)[number];

export const CALENDAR_ROLES = ['show', 'busy', 'focus', 'hide'] as const;
export type CalendarRole = (typeof CALENDAR_ROLES)[number];

export const DEFAULT_CALENDAR_ROLE: CalendarRole = 'show';

export const REMINDER_TRIGGERS = ['time', 'ci_green', 'agent_done', 'call_end'] as const;
export type ReminderTrigger = (typeof REMINDER_TRIGGERS)[number];

export const REMINDER_STORED_TRIGGERS = [...REMINDER_TRIGGERS, 'none'] as const;
export type ReminderStoredTrigger = (typeof REMINDER_STORED_TRIGGERS)[number];

export const REMINDER_KINDS = ['reminder', 'todo', 'note'] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

export const REMINDER_TARGET_KINDS = ['session', 'pull_request', 'event'] as const;
export type ReminderTargetKind = (typeof REMINDER_TARGET_KINDS)[number];

export const CALENDAR_EVENT_STATUSES = ['confirmed', 'tentative', 'cancelled'] as const;
export type CalendarEventStatus = (typeof CALENDAR_EVENT_STATUSES)[number];

export const CALENDAR_GUEST_STATUSES = ['accepted', 'declined', 'tentative', 'pending'] as const;
export type CalendarGuestStatus = (typeof CALENDAR_GUEST_STATUSES)[number];

export type CalendarGuest = Readonly<{
  name: string;
  status: CalendarGuestStatus;
  isOrganizer: boolean;
  isYou: boolean;
}>;

export type CalendarGuestPhoto = Readonly<{
  name: string;
  photo: string;
}>;

export type CalendarGuestPhotosRequest = Readonly<{
  sourceId: CalendarSourceId;
  eventId: string;
  start: number;
  end: number;
}>;

export type CalendarSource = Readonly<{
  id: CalendarSourceId;
  kind: CalendarSourceKind;
  label: string;
  host: string | null;
  createdAt: number;
}>;

export type CalendarRoleEntry = Readonly<{
  sourceId: CalendarSourceId;
  calendarId: string;
  role: CalendarRole;
}>;

export type ReminderTarget = Readonly<{
  kind: ReminderTargetKind;
  id: string;
}>;

export type Reminder = Readonly<{
  id: ReminderId;
  workspaceId: WorkspaceId;
  text: string;
  trigger: ReminderTrigger;
  dueAt: number | null;
  target: ReminderTarget | null;
  snoozedUntil: number | null;
  doneAt: number | null;
  createdAt: number;
}>;

export type ReminderEntry = Readonly<{
  id: ReminderId;
  workspaceId: WorkspaceId;
  kind: ReminderKind;
  text: string;
  body: string;
  trigger: ReminderStoredTrigger;
  dueAt: number | null;
  offsetMs: number | null;
  target: ReminderTarget | null;
  meetingId: MeetingId | null;
  repoPath: string | null;
  snoozedUntil: number | null;
  doneAt: number | null;
  repeatRule: string | null;
  createdAt: number;
}>;

export type CalendarEvent = Readonly<{
  id: string;
  sourceId: CalendarSourceId;
  calendarId: string;
  uid: string;
  title: string;
  start: number;
  end: number;
  isAllDay: boolean;
  location: string | null;
  callLink: string | null;
  isCallLinkTrusted: boolean;
  attendees: ReadonlyArray<CalendarGuest>;
  status: CalendarEventStatus;
  isBusyOnly: boolean;
}>;

export type CalendarRange = Readonly<{
  from: number;
  to: number;
}>;

export type CalendarAccessState =
  'not-determined' | 'denied' | 'granted' | 'restricted' | 'unsupported';

export type CalendarSourceRef = Readonly<{
  id: CalendarSourceId;
  kind: CalendarSourceKind;
}>;

export type CalendarInfo = Readonly<{
  id: string;
  sourceId: CalendarSourceId;
  title: string;
  account: string | null;
}>;

export type CalendarFailureKind =
  'refused' | 'no_access' | 'unsupported' | 'fetch' | 'parse' | 'keychain' | 'failed';

export type CalendarSourceFailure = Readonly<{
  sourceId: CalendarSourceId;
  kind: CalendarFailureKind;
  message: string;
}>;

export type CalendarList<Item> = Readonly<{
  items: ReadonlyArray<Item>;
  failedSources: ReadonlyArray<CalendarSourceFailure>;
}>;

export type CalendarEventsRequest = CalendarRange &
  Readonly<{
    sources: ReadonlyArray<CalendarSourceRef>;
  }>;
