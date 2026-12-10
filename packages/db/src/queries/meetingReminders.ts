import type { MeetingId } from '@goodboy/types';
import type { Database } from '../client';

type IdRow = {
  readonly id: string;
};

type MoveParams = {
  readonly db: Database;
  readonly fromMeetingId: MeetingId;
  readonly toMeetingId: MeetingId;
};

type RestoreParams = {
  readonly db: Database;
  readonly fromMeetingId: MeetingId;
  readonly toMeetingId: MeetingId;
  readonly reminderIds: ReadonlyArray<string>;
};

export const moveMeetingReminders = async ({
  db,
  fromMeetingId,
  toMeetingId,
}: MoveParams): Promise<ReadonlyArray<string>> => {
  const rows = await db.select<IdRow>('SELECT id FROM reminders WHERE meeting_id = ? ORDER BY id', [
    fromMeetingId,
  ]);
  const ids = rows.map((row) => row.id);
  if (ids.length === 0) {
    return [];
  }
  await db.execute(
    `UPDATE reminders SET meeting_id = ? WHERE meeting_id = ? AND id IN (${ids.map(() => '?').join(', ')})`,
    [toMeetingId, fromMeetingId, ...ids],
  );
  return ids;
};

export const restoreMeetingReminders = async ({
  db,
  fromMeetingId,
  toMeetingId,
  reminderIds,
}: RestoreParams): Promise<void> => {
  if (reminderIds.length === 0) {
    return;
  }
  await db.execute(
    `UPDATE reminders SET meeting_id = ? WHERE meeting_id = ? AND id IN (${reminderIds.map(() => '?').join(', ')})`,
    [toMeetingId, fromMeetingId, ...reminderIds],
  );
};
