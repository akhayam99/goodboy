import {
  TEAM_MARK_KINDS,
  type TeamMark,
  type TeamMarkPress,
  type TeamPerson,
  type TeamThreadKey,
} from '@goodboy/types';
import type { Database, PlainStatement, StatementResult } from '../client';
import { putTeamMarkStatement } from './putTeamMarkStatement';

const MARK_COLUMNS =
  'id, channel_id, thread_ts, kind, last_ts, until, created_at, updated_at' as const;
const TEAM_MIGRATION = 273;
const OF_PERSON = 'source = ? AND team_id = ? AND user_id = ?';
const OF_THREAD = `${OF_PERSON} AND channel_id = ? AND thread_ts = ?`;

type MarkRow = {
  readonly id: string;
  readonly channel_id: string;
  readonly thread_ts: string;
  readonly kind: string;
  readonly last_ts: string;
  readonly until: number | null;
  readonly created_at: number;
  readonly updated_at: number;
};

type RowParams = {
  readonly row: MarkRow;
};

const teamMarkOf = ({ row }: RowParams): ReadonlyArray<TeamMark> => {
  const kind = TEAM_MARK_KINDS.find((candidate) => candidate === row.kind);
  if (kind === undefined) {
    return [];
  }
  return [
    {
      id: row.id,
      channelId: row.channel_id,
      threadTs: row.thread_ts,
      kind,
      lastTs: row.last_ts,
      until: row.until,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
  ];
};

type PersonParams = {
  readonly db: Database;
  readonly person: TeamPerson;
};

type ThreadParams = TeamThreadKey & {
  readonly person: TeamPerson;
};

const personValues = ({ person }: Pick<ThreadParams, 'person'>): ReadonlyArray<string> => [
  person.source,
  person.teamId,
  person.userId,
];

const threadValues = ({ person, channelId, threadTs }: ThreadParams): ReadonlyArray<string> => [
  ...personValues({ person }),
  channelId,
  threadTs,
];

type TeamCameParams = {
  readonly db: Database;
};

export const teamCameAt = async ({ db }: TeamCameParams): Promise<number | null> => {
  const [row] = await db.select<{ readonly applied_at: number }>(
    'SELECT applied_at FROM schema_version WHERE version = ?',
    [TEAM_MIGRATION],
  );
  return row?.applied_at ?? null;
};

export const listTeamMarks = async ({
  db,
  person,
}: PersonParams): Promise<ReadonlyArray<TeamMark>> => {
  const rows = await db.select<MarkRow>(
    `SELECT ${MARK_COLUMNS} FROM team_marks WHERE ${OF_PERSON}
     ORDER BY channel_id, thread_ts, kind`,
    personValues({ person }),
  );
  return rows.flatMap((row) => teamMarkOf({ row }));
};

type SeenParams = PersonParams & {
  readonly threads: ReadonlyArray<TeamThreadKey & { readonly lastTs: string }>;
  readonly now: number;
};

export const markTeamThreadsSeen = async ({
  db,
  person,
  threads,
  now,
}: SeenParams): Promise<void> => {
  if (threads.length === 0) {
    return;
  }
  await db.transaction({
    statements: threads.map((thread) =>
      putTeamMarkStatement({ person, ...thread, kind: 'seen', now }),
    ),
  });
};

type PressParams = PersonParams &
  TeamThreadKey &
  Readonly<{
    kind: TeamMarkPress['kind'];
    lastTs: string;
    until: number | null;
    now: number;
  }>;

const PRESSED_KINDS = "kind IN ('done', 'later')";

type PressedParams = {
  readonly result: StatementResult | undefined;
};

const pressedMarksOf = ({ result }: PressedParams): ReadonlyArray<TeamMark> =>
  (result?.rows ?? []).flatMap((row) => {
    const { id, channel_id, thread_ts, kind, last_ts, until, created_at, updated_at } = row;
    if (
      typeof id !== 'string' ||
      typeof channel_id !== 'string' ||
      typeof thread_ts !== 'string' ||
      typeof kind !== 'string' ||
      typeof last_ts !== 'string' ||
      typeof created_at !== 'number' ||
      typeof updated_at !== 'number'
    ) {
      return [];
    }
    return teamMarkOf({
      row: {
        id,
        channel_id,
        thread_ts,
        kind,
        last_ts,
        until: typeof until === 'number' ? until : null,
        created_at,
        updated_at,
      },
    });
  });

export const pressTeamMark = async ({
  db,
  person,
  channelId,
  threadTs,
  kind,
  lastTs,
  until,
  now,
}: PressParams): Promise<TeamMarkPress> => {
  const thread = { person, channelId, threadTs };
  const values = threadValues(thread);
  const reading: PlainStatement = {
    sql: `SELECT ${MARK_COLUMNS} FROM team_marks WHERE ${OF_THREAD} AND ${PRESSED_KINDS} ORDER BY kind`,
    params: values,
  };
  const outcome = await db.transaction({
    statements: [
      reading,
      putTeamMarkStatement({ ...thread, kind, lastTs, until, now }),
      {
        sql: `DELETE FROM team_marks WHERE ${OF_THREAD} AND ${PRESSED_KINDS} AND kind <> ?`,
        params: [...values, kind],
      },
      reading,
    ],
  });
  if (outcome.status === 'aborted') {
    throw new Error(`team mark not saved: ${outcome.abortCode}`);
  }
  const [before, , , after] = outcome.results;
  return {
    ...thread,
    kind,
    pressedAt: pressedMarksOf({ result: after })[0]?.updatedAt ?? now,
    before: pressedMarksOf({ result: before }),
  };
};

type UndoParams = {
  readonly db: Database;
  readonly press: TeamMarkPress;
};

export const undoTeamMarkPress = async ({ db, press }: UndoParams): Promise<boolean> => {
  const values = threadValues(press);
  const outcome = await db.transaction({
    statements: [
      {
        sql: `DELETE FROM team_marks WHERE ${OF_THREAD} AND kind = ? AND updated_at = ?`,
        params: [...values, press.kind, press.pressedAt],
        abortWhen: 'noChanges',
        abortCode: 'TEAM_MARK_MOVED',
      },
      ...press.before.map((mark) => ({
        sql: `INSERT INTO team_marks
            (id, source, team_id, user_id, channel_id, thread_ts, kind, last_ts, until, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          mark.id,
          ...values,
          mark.kind,
          mark.lastTs,
          mark.until,
          mark.createdAt,
          mark.updatedAt,
        ],
      })),
    ],
  });
  return outcome.status === 'committed';
};

type EndLaterParams = PersonParams &
  TeamThreadKey & {
    readonly updatedAt: number;
  };

export const endTeamLater = async ({ db, updatedAt, ...thread }: EndLaterParams): Promise<void> => {
  await db.execute(
    `DELETE FROM team_marks WHERE ${OF_THREAD} AND kind = 'later' AND updated_at = ?`,
    [...threadValues(thread), updatedAt],
  );
};

type PruneParams = {
  readonly db: Database;
  readonly beforeTs: string;
};

export const pruneTeamMarks = async ({ db, beforeTs }: PruneParams): Promise<void> => {
  await db.execute("DELETE FROM team_marks WHERE kind IN ('seen', 'done') AND last_ts < ?", [
    beforeTs,
  ]);
};
