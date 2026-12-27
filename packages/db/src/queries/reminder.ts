import {
  brandId,
  REMINDER_KINDS,
  REMINDER_STORED_TRIGGERS,
  REMINDER_TARGET_KINDS,
  REMINDER_TRIGGERS,
  type MeetingId,
  type Reminder,
  type ReminderEntry,
  type ReminderId,
  type ReminderKind,
  type ReminderStoredTrigger,
  type ReminderTarget,
  type ReminderTargetKind,
  type ReminderTrigger,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';

type ReminderRow = {
  readonly id: string;
  readonly workspace_id: string;
  readonly text: string;
  readonly trigger_kind: string;
  readonly due_at: number | null;
  readonly target_kind: string | null;
  readonly target_id: string | null;
  readonly snoozed_until: number | null;
  readonly done_at: number | null;
  readonly created_at: number;
};

type ValueParams = {
  readonly value: string;
};

const triggerOf = ({ value }: ValueParams): ReminderTrigger | null =>
  REMINDER_TRIGGERS.find((trigger) => trigger === value) ?? null;

const targetKindOf = ({ value }: ValueParams): ReminderTargetKind | null =>
  REMINDER_TARGET_KINDS.find((kind) => kind === value) ?? null;

type RowParams = {
  readonly row: ReminderRow;
};

const reminderTargetRowOf = ({ row }: RowParams): ReminderTarget | null => {
  if (row.target_kind === null || row.target_id === null) {
    return null;
  }
  const kind = targetKindOf({ value: row.target_kind });
  return kind === null ? null : { kind, id: row.target_id };
};

const reminderOf = ({ row }: RowParams): Reminder | null => {
  const trigger = triggerOf({ value: row.trigger_kind });
  if (trigger === null) {
    return null;
  }
  return {
    id: brandId<ReminderId>({ value: row.id }),
    workspaceId: brandId<WorkspaceId>({ value: row.workspace_id }),
    text: row.text,
    trigger,
    dueAt: row.due_at,
    target: reminderTargetRowOf({ row }),
    snoozedUntil: row.snoozed_until,
    doneAt: row.done_at,
    createdAt: row.created_at,
  };
};

type ListParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly doneSince: number;
};

export const listReminders = async ({
  db,
  workspaceId,
  doneSince,
}: ListParams): Promise<ReadonlyArray<Reminder>> => {
  const rows = await db.select<ReminderRow>(
    `SELECT id, workspace_id, text, trigger_kind, due_at, target_kind, target_id,
       snoozed_until, done_at, created_at
     FROM reminders
     WHERE workspace_id = ? AND kind = 'reminder' AND (done_at IS NULL OR done_at >= ?)
     ORDER BY due_at IS NULL, due_at, created_at, id`,
    [workspaceId, doneSince],
  );
  return rows.flatMap((row) => {
    const reminder = reminderOf({ row });
    return reminder === null ? [] : [reminder];
  });
};

type ReadParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly reminderId: ReminderId;
};

export const readReminder = async ({
  db,
  workspaceId,
  reminderId,
}: ReadParams): Promise<Reminder | null> => {
  const rows = await db.select<ReminderRow>(
    `SELECT id, workspace_id, text, trigger_kind, due_at, target_kind, target_id,
       snoozed_until, done_at, created_at
     FROM reminders
     WHERE id = ? AND workspace_id = ? AND kind = 'reminder'`,
    [reminderId, workspaceId],
  );
  return rows[0] === undefined ? null : reminderOf({ row: rows[0] });
};

type InsertParams = {
  readonly db: Database;
  readonly reminder: Reminder;
};

export const insertReminder = async ({ db, reminder }: InsertParams): Promise<void> => {
  await db.execute(
    `INSERT INTO reminders
       (id, workspace_id, text, trigger_kind, due_at, target_kind, target_id,
        snoozed_until, done_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      reminder.id,
      reminder.workspaceId,
      reminder.text,
      reminder.trigger,
      reminder.dueAt,
      reminder.target?.kind ?? null,
      reminder.target?.id ?? null,
      reminder.snoozedUntil,
      reminder.doneAt,
      reminder.createdAt,
      reminder.createdAt,
    ],
  );
};

type MarkParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly reminderId: ReminderId;
  readonly doneAt: number;
};

export const markReminderDone = async ({
  db,
  workspaceId,
  reminderId,
  doneAt,
}: MarkParams): Promise<boolean> => {
  const result = await db.execute(
    `UPDATE reminders SET done_at = ?, updated_at = ?
     WHERE id = ? AND workspace_id = ? AND done_at IS NULL`,
    [doneAt, doneAt, reminderId, workspaceId],
  );
  return result.rowsAffected > 0;
};

export const reopenReminder = async ({
  db,
  workspaceId,
  reminderId,
  doneAt,
}: MarkParams): Promise<boolean> => {
  const result = await db.execute(
    `UPDATE reminders SET done_at = NULL, updated_at = ?
     WHERE id = ? AND workspace_id = ? AND done_at = ?`,
    [Date.now(), reminderId, workspaceId, doneAt],
  );
  return result.rowsAffected > 0;
};

type SnoozeParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly reminderId: ReminderId;
  readonly snoozedUntil: number | null;
};

export const snoozeReminder = async ({
  db,
  workspaceId,
  reminderId,
  snoozedUntil,
}: SnoozeParams): Promise<boolean> => {
  const result = await db.execute(
    `UPDATE reminders SET snoozed_until = ?, updated_at = ?
     WHERE id = ? AND workspace_id = ? AND done_at IS NULL`,
    [snoozedUntil, Date.now(), reminderId, workspaceId],
  );
  return result.rowsAffected > 0;
};

type FireParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly reminderId: ReminderId;
  readonly firedAt: number;
};

export const fireReminder = async ({
  db,
  workspaceId,
  reminderId,
  firedAt,
}: FireParams): Promise<boolean> => {
  const result = await db.execute(
    `UPDATE reminders SET due_at = ?, updated_at = ?
     WHERE id = ? AND workspace_id = ? AND due_at IS NULL AND done_at IS NULL
       AND trigger_kind NOT IN ('time', 'none')`,
    [firedAt, firedAt, reminderId, workspaceId],
  );
  return result.rowsAffected > 0;
};

type EntryRow = ReminderRow & {
  readonly kind: string;
  readonly body: string;
  readonly offset_ms: number | null;
  readonly meeting_id: string | null;
  readonly repo_path: string | null;
  readonly repeat_rule: string | null;
};

const ENTRY_COLUMNS = `id, workspace_id, kind, text, body, trigger_kind, due_at, offset_ms,
       target_kind, target_id, meeting_id, repo_path, snoozed_until, done_at, repeat_rule,
       created_at`;

const reminderKindOf = ({ value }: ValueParams): ReminderKind | null =>
  REMINDER_KINDS.find((kind) => kind === value) ?? null;

const storedTriggerOf = ({ value }: ValueParams): ReminderStoredTrigger | null =>
  REMINDER_STORED_TRIGGERS.find((trigger) => trigger === value) ?? null;

type EntryRowParams = {
  readonly row: EntryRow;
};

const reminderEntryOf = ({ row }: EntryRowParams): ReminderEntry | null => {
  const kind = reminderKindOf({ value: row.kind });
  const trigger = storedTriggerOf({ value: row.trigger_kind });
  if (kind === null || trigger === null) {
    return null;
  }
  return {
    id: brandId<ReminderId>({ value: row.id }),
    workspaceId: brandId<WorkspaceId>({ value: row.workspace_id }),
    kind,
    text: row.text,
    body: row.body,
    trigger,
    dueAt: row.due_at,
    offsetMs: row.offset_ms,
    target: reminderTargetRowOf({ row }),
    meetingId: row.meeting_id === null ? null : brandId<MeetingId>({ value: row.meeting_id }),
    repoPath: row.repo_path,
    snoozedUntil: row.snoozed_until,
    doneAt: row.done_at,
    repeatRule: row.repeat_rule ?? null,
    createdAt: row.created_at,
  };
};

type ListEntriesParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly kinds: ReadonlyArray<ReminderKind>;
  readonly doneSince: number;
};

export const listReminderEntries = async ({
  db,
  workspaceId,
  kinds,
  doneSince,
}: ListEntriesParams): Promise<ReadonlyArray<ReminderEntry>> => {
  if (kinds.length === 0) {
    return [];
  }
  const marks = kinds.map(() => '?').join(', ');
  const rows = await db.select<EntryRow>(
    `SELECT ${ENTRY_COLUMNS}
     FROM reminders
     WHERE workspace_id = ? AND kind IN (${marks}) AND (done_at IS NULL OR done_at >= ?)
     ORDER BY due_at IS NULL, due_at, created_at, id`,
    [workspaceId, ...kinds, doneSince],
  );
  return rows.flatMap((row) => {
    const entry = reminderEntryOf({ row });
    return entry === null ? [] : [entry];
  });
};

type ListMeetingEntriesParams = {
  readonly db: Database;
  readonly meetingId: MeetingId;
};

export const listReminderEntriesOfMeeting = async ({
  db,
  meetingId,
}: ListMeetingEntriesParams): Promise<ReadonlyArray<ReminderEntry>> => {
  const rows = await db.select<EntryRow>(
    `SELECT ${ENTRY_COLUMNS}
     FROM reminders
     WHERE meeting_id = ?
     ORDER BY offset_ms IS NULL, offset_ms, created_at, id`,
    [meetingId],
  );
  return rows.flatMap((row) => {
    const entry = reminderEntryOf({ row });
    return entry === null ? [] : [entry];
  });
};

type ReadEntryParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly reminderId: ReminderId;
};

export const readReminderEntry = async ({
  db,
  workspaceId,
  reminderId,
}: ReadEntryParams): Promise<ReminderEntry | null> => {
  const rows = await db.select<EntryRow>(
    `SELECT ${ENTRY_COLUMNS}
     FROM reminders
     WHERE id = ? AND workspace_id = ?`,
    [reminderId, workspaceId],
  );
  return rows[0] === undefined ? null : reminderEntryOf({ row: rows[0] });
};

type InsertEntryParams = {
  readonly db: Database;
  readonly entry: ReminderEntry;
};

export const insertReminderEntry = async ({ db, entry }: InsertEntryParams): Promise<void> => {
  await db.execute(
    `INSERT INTO reminders
       (id, workspace_id, kind, text, body, trigger_kind, due_at, offset_ms, target_kind,
        target_id, meeting_id, repo_path, snoozed_until, done_at, repeat_rule, created_at,
        updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entry.id,
      entry.workspaceId,
      entry.kind,
      entry.text,
      entry.body,
      entry.trigger,
      entry.dueAt,
      entry.offsetMs,
      entry.target?.kind ?? null,
      entry.target?.id ?? null,
      entry.meetingId,
      entry.repoPath,
      entry.snoozedUntil,
      entry.doneAt,
      entry.repeatRule,
      entry.createdAt,
      entry.createdAt,
    ],
  );
};

type EditParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly reminderId: ReminderId;
  readonly text: string;
  readonly body: string;
  readonly schedule?: ReminderSchedule;
  readonly updatedAt: number;
};

export const editReminderText = async ({
  db,
  workspaceId,
  reminderId,
  text,
  body,
  schedule,
  updatedAt,
}: EditParams): Promise<boolean> => {
  if (schedule !== undefined) {
    const moved = await db.execute(
      `UPDATE reminders SET text = ?, body = ?, kind = ?, trigger_kind = ?, due_at = ?,
       snoozed_until = ?, repeat_rule = ?, updated_at = ?
     WHERE id = ? AND workspace_id = ? AND trigger_kind IN ('time', 'none') AND done_at IS NULL`,
      [
        text,
        body,
        schedule.kind,
        schedule.trigger,
        schedule.dueAt,
        schedule.snoozedUntil,
        schedule.repeatRule,
        updatedAt,
        reminderId,
        workspaceId,
      ],
    );
    return moved.rowsAffected > 0;
  }
  const result = await db.execute(
    `UPDATE reminders SET text = ?, body = ?, updated_at = ?
     WHERE id = ? AND workspace_id = ?`,
    [text, body, updatedAt, reminderId, workspaceId],
  );
  return result.rowsAffected > 0;
};

type DeleteParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly reminderId: ReminderId;
};

export const deleteReminder = async ({
  db,
  workspaceId,
  reminderId,
}: DeleteParams): Promise<boolean> => {
  const result = await db.execute('DELETE FROM reminders WHERE id = ? AND workspace_id = ?', [
    reminderId,
    workspaceId,
  ]);
  return result.rowsAffected > 0;
};

export type ReminderWords = Pick<ReminderEntry, 'text' | 'body'>;

export type ReminderSchedule = Pick<
  ReminderEntry,
  'kind' | 'trigger' | 'dueAt' | 'snoozedUntil' | 'repeatRule'
>;

type LineParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly reminderId: ReminderId;
  readonly updatedAt: number;
};

type WordsParams = LineParams & {
  readonly expected: ReminderWords;
  readonly next: ReminderWords;
};

export const replaceReminderWords = async ({
  db,
  workspaceId,
  reminderId,
  updatedAt,
  expected,
  next,
}: WordsParams): Promise<boolean> => {
  const result = await db.execute(
    `UPDATE reminders SET text = ?, body = ?, updated_at = ?
     WHERE id = ? AND workspace_id = ? AND text = ? AND body = ?`,
    [next.text, next.body, updatedAt, reminderId, workspaceId, expected.text, expected.body],
  );
  return result.rowsAffected > 0;
};

type ScheduleParams = LineParams & {
  readonly expected: ReminderSchedule;
  readonly next: ReminderSchedule;
};

export const replaceReminderSchedule = async ({
  db,
  workspaceId,
  reminderId,
  updatedAt,
  expected,
  next,
}: ScheduleParams): Promise<boolean> => {
  const result = await db.execute(
    `UPDATE reminders SET kind = ?, trigger_kind = ?, due_at = ?, snoozed_until = ?,
       repeat_rule = ?, updated_at = ?
     WHERE id = ? AND workspace_id = ? AND done_at IS NULL AND kind = ? AND trigger_kind = ?
       AND due_at IS ? AND COALESCE(snoozed_until, 0) = COALESCE(?, 0) AND repeat_rule IS ?`,
    [
      next.kind,
      next.trigger,
      next.dueAt,
      next.snoozedUntil,
      next.repeatRule,
      updatedAt,
      reminderId,
      workspaceId,
      expected.kind,
      expected.trigger,
      expected.dueAt,
      expected.snoozedUntil,
      expected.repeatRule,
    ],
  );
  return result.rowsAffected > 0;
};

type ManyParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly updatedAt: number;
};

type SnoozeManyParams = ManyParams & {
  readonly reminderIds: ReadonlyArray<ReminderId>;
  readonly snoozedUntil: number;
};

export const snoozeReminders = async ({
  db,
  workspaceId,
  updatedAt,
  reminderIds,
  snoozedUntil,
}: SnoozeManyParams): Promise<number> => {
  if (reminderIds.length === 0) {
    return 0;
  }
  const result = await db.execute(
    `UPDATE reminders SET snoozed_until = ?, updated_at = ?
     WHERE workspace_id = ? AND done_at IS NULL AND id IN (${reminderIds.map(() => '?').join(', ')})`,
    [snoozedUntil, updatedAt, workspaceId, ...reminderIds],
  );
  return result.rowsAffected;
};

export type EarlierSnooze = Readonly<{
  reminderId: ReminderId;
  snoozedUntil: number | null;
}>;

type RestoreParams = ManyParams & {
  readonly snoozedUntil: number;
  readonly earlier: ReadonlyArray<EarlierSnooze>;
};

export const restoreReminderSnoozes = async ({
  db,
  workspaceId,
  updatedAt,
  snoozedUntil,
  earlier,
}: RestoreParams): Promise<number> => {
  if (earlier.length === 0) {
    return 0;
  }
  const cases = earlier.map(() => 'WHEN ? THEN ?').join(' ');
  const marks = earlier.map(() => '?').join(', ');
  const result = await db.execute(
    `UPDATE reminders SET snoozed_until = CASE id ${cases} END, updated_at = ?
     WHERE workspace_id = ? AND done_at IS NULL AND snoozed_until = ? AND id IN (${marks})`,
    [
      ...earlier.flatMap((line) => [line.reminderId, line.snoozedUntil]),
      updatedAt,
      workspaceId,
      snoozedUntil,
      ...earlier.map((line) => line.reminderId),
    ],
  );
  return result.rowsAffected;
};
