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
  readonly body?: string;
  readonly trigger: ReminderStoredTrigger;
  readonly dueAt: number | null;
  readonly repeatRule?: string | null;
  readonly target: ReminderTarget | null;
  readonly meeting: CaptureMeeting | null;
  readonly repoPath: string | null;
  readonly isUndoable: boolean;
  readonly isCutShort?: boolean;
};

export type CaptureEntryParams = {
  readonly workspaceId: WorkspaceId;
  readonly entryId: ReminderId;
};

export type SnoozeCaptureParams = CaptureEntryParams & {
  readonly snoozedUntil: number;
};

export type SnoozeCapturesParams = {
  readonly workspaceId: WorkspaceId;
  readonly entryIds: ReadonlyArray<ReminderId>;
  readonly snoozedUntil: number;
};

export type ScheduleCaptureParams = CaptureEntryParams & {
  readonly dueAt: number | null;
};

export type SaveCaptureWordsParams = CaptureEntryParams & {
  readonly expected: Pick<ReminderEntry, 'text' | 'body'>;
  readonly next: Pick<ReminderEntry, 'text' | 'body'>;
};

export type SavedCaptureWords =
  | { readonly kind: 'saved' | 'gone'; readonly entry: null }
  | { readonly kind: 'changed'; readonly entry: ReminderEntry };

export type EditCaptureParams = CaptureEntryParams & {
  readonly text: string;
  readonly dueAt?: number;
  readonly repeatRule?: string | null;
};

export type FireCaptureParams = CaptureEntryParams & {
  readonly firedAt: number;
};

export type CapturePatch = Partial<
  Pick<
    ReminderEntry,
    'kind' | 'trigger' | 'doneAt' | 'snoozedUntil' | 'dueAt' | 'text' | 'body' | 'repeatRule'
  >
>;
