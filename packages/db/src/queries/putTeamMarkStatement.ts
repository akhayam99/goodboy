import type { TeamMarkKind, TeamPerson, TeamThreadKey } from '@goodboy/types';
import type { PlainStatement } from '../client';

type Params = TeamThreadKey & {
  readonly person: TeamPerson;
  readonly kind: TeamMarkKind;
  readonly lastTs: string;
  readonly until?: number | null;
  readonly now: number;
};

export const putTeamMarkStatement = ({
  kind,
  lastTs,
  until = null,
  now,
  person,
  channelId,
  threadTs,
}: Params): PlainStatement => ({
  sql: `INSERT INTO team_marks
      (id, source, team_id, user_id, channel_id, thread_ts, kind, last_ts, until, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (source, team_id, user_id, channel_id, thread_ts, kind) DO UPDATE SET
      last_ts = max(team_marks.last_ts, excluded.last_ts),
      until = excluded.until,
      updated_at = max(team_marks.updated_at + 1, excluded.updated_at)`,
  params: [
    crypto.randomUUID(),
    person.source,
    person.teamId,
    person.userId,
    channelId,
    threadTs,
    kind,
    lastTs,
    until,
    now,
    now,
  ],
});
