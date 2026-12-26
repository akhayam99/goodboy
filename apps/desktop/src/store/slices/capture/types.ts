import type {
  CalendarSourceId,
  ReminderEntry,
  ReminderId,
  ReminderKind,
  ReminderStoredTrigger,
  ReminderTarget,
  WorkspaceId,
} from '@goodboy/types';

export type { SetFn } from '../../slice-types';

export type LoadCaptureEntriesParams = {
  readonly workspaceId: WorkspaceId;
  readonly doneSince: number;
};

export type CaptureMeeting = Readonly<{
  sourceId: CalendarSourceId;
  eventUid: string;
  occurrenceDate: number;
  title: string;
  startAt: number;
  endAt: number;
}>;

export type AddCaptureEntryParams = {
  readonly workspaceId: WorkspaceId;
  readonly kind: ReminderKind;
  readonly text: string;
  readonly trigger: ReminderStoredTrigger;
  readonly dueAt: number | null;
  readonly target: ReminderTarget | null;
  readonly meeting: CaptureMeeting | null;
  readonly repoPath: string | null;
  readonly isUndoable: boolean;
};

export type CaptureEntryParams = {
  readonly workspaceId: WorkspaceId;
  readonly entryId: ReminderId;
};

export type SnoozeCaptureParams = CaptureEntryParams & {
  readonly snoozedUntil: number;
};

export type EditCaptureParams = CaptureEntryParams & {
  readonly text: string;
  readonly dueAt?: number;
};

export type FireCaptureParams = CaptureEntryParams & {
  readonly firedAt: number;
};

export type CapturePatch = Partial<
  Pick<ReminderEntry, 'doneAt' | 'snoozedUntil' | 'dueAt' | 'text' | 'body'>
>;
