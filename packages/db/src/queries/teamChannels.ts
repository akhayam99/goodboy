import type { TeamChannelRead, TeamPerson } from '@goodboy/types';
import type { Database, PlainStatement } from '../client';
import { putTeamMarkStatement } from './putTeamMarkStatement';

const OF_PERSON = 'source = ? AND team_id = ? AND user_id = ?';
const OF_CHANNEL = `${OF_PERSON} AND channel_id = ?`;
const NOT_READ_YET = '0';

type ChannelRow = {
  readonly channel_id: string;
  readonly start_ts: string;
  readonly read_ts: string;
};

type PersonParams = {
  readonly db: Database;
  readonly person: TeamPerson;
};

type ChannelParams = PersonParams & {
  readonly channelId: string;
};

const channelValues = ({ person, channelId }: Omit<ChannelParams, 'db'>): ReadonlyArray<string> => [
  person.source,
  person.teamId,
  person.userId,
  channelId,
];

export const listTeamChannelReads = async ({
  db,
  person,
}: PersonParams): Promise<ReadonlyArray<TeamChannelRead>> => {
  const rows = await db.select<ChannelRow>(
    `SELECT channel_id, start_ts, read_ts FROM team_channels WHERE ${OF_PERSON} ORDER BY channel_id`,
    [person.source, person.teamId, person.userId],
  );
  return rows.map((row) => ({
    channelId: row.channel_id,
    startTs: row.start_ts,
    readTs: row.read_ts,
  }));
};

type StartParams = ChannelParams & {
  readonly startTs: string;
  readonly now: number;
};

export const startTeamChannel = async ({
  db,
  person,
  channelId,
  startTs,
  now,
}: StartParams): Promise<void> => {
  await db.execute(
    `INSERT INTO team_channels
       (id, source, team_id, user_id, channel_id, start_ts, read_ts, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (source, team_id, user_id, channel_id) DO UPDATE SET
       start_ts = max(team_channels.start_ts, excluded.start_ts),
       updated_at = excluded.updated_at`,
    [crypto.randomUUID(), ...channelValues({ person, channelId }), startTs, NOT_READ_YET, now, now],
  );
};

type WaitingParams = ChannelParams & {
  readonly waiting: ReadonlyArray<{ readonly threadTs: string; readonly lastTs: string }>;
  readonly quietThreads: ReadonlyArray<string>;
  readonly now: number;
};

type SettleParams = WaitingParams & {
  readonly readTs: string;
};

const waitingStatements = ({
  person,
  channelId,
  waiting,
  quietThreads,
  now,
}: Omit<WaitingParams, 'db'>): ReadonlyArray<PlainStatement> => [
  {
    sql: `DELETE FROM team_marks WHERE ${OF_CHANNEL} AND kind = 'waiting'
      AND thread_ts IN (SELECT value FROM json_each(?))`,
    params: [...channelValues({ person, channelId }), JSON.stringify(quietThreads)],
  },
  ...waiting.map((thread) =>
    putTeamMarkStatement({ person, channelId, ...thread, kind: 'waiting', now }),
  ),
];

export const keepTeamThreadsWaiting = async ({ db, ...marks }: WaitingParams): Promise<void> => {
  await db.transaction({ statements: waitingStatements(marks) });
};

export const settleTeamChannelRead = async ({
  db,
  person,
  channelId,
  readTs,
  waiting,
  quietThreads,
  now,
}: SettleParams): Promise<boolean> => {
  const values = channelValues({ person, channelId });
  const outcome = await db.transaction({
    statements: [
      {
        sql: `UPDATE team_channels SET read_ts = max(read_ts, ?), updated_at = ? WHERE ${OF_CHANNEL}`,
        params: [readTs, now, ...values],
        abortWhen: 'noChanges',
        abortCode: 'TEAM_CHANNEL_LEFT',
      },
      ...waitingStatements({ person, channelId, waiting, quietThreads, now }),
    ],
  });
  return outcome.status === 'committed';
};

const CONFIG = `iif(json_valid(b.config), b.config, '{}')`;
const IS_FOLLOWED = `EXISTS (
  SELECT 1 FROM integration_bindings b, json_each(${CONFIG}, '$.followedChannels') followed
  WHERE b.provider = ? AND json_extract(${CONFIG}, '$.teamId') = ?
    AND ifnull(json_extract(${CONFIG}, '$.userId'), '') IN ('', ?)
    AND json_extract(followed.value, '$.id') = ?
)`;

export const leaveTeamChannel = async ({ db, person, channelId }: ChannelParams): Promise<void> => {
  const values = channelValues({ person, channelId });
  await db.transaction({
    statements: [
      {
        sql: `DELETE FROM team_marks WHERE ${OF_CHANNEL} AND kind = 'waiting' AND NOT ${IS_FOLLOWED}`,
        params: [...values, ...values],
      },
      {
        sql: `DELETE FROM team_channels WHERE ${OF_CHANNEL} AND NOT ${IS_FOLLOWED}`,
        params: [...values, ...values],
      },
    ],
  });
};
