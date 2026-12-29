import { TEAM_AGENT_WRITE_KINDS, type TeamAgentWrite, type TeamPerson } from '@goodboy/types';
import type { Database } from '../client';

type WriteRow = {
  readonly id: string;
  readonly channel_id: string;
  readonly thread_ts: string;
  readonly after_ts: string;
  readonly read_ts: string;
  readonly message_ts: string | null;
  readonly kind: string;
  readonly emoji: string | null;
  readonly name: string;
};

type Params = {
  readonly db: Database;
  readonly person: TeamPerson;
};

export const listTeamAgentWrites = async ({
  db,
  person,
}: Params): Promise<ReadonlyArray<TeamAgentWrite>> => {
  const rows = await db.select<WriteRow>(
    `SELECT id, channel_id, thread_ts, after_ts, read_ts, message_ts, kind, emoji, name
     FROM team_agent_writes WHERE source = ? AND team_id = ? AND user_id = ?
     ORDER BY after_ts, created_at, id`,
    [person.source, person.teamId, person.userId],
  );
  return rows.flatMap((row) => {
    const kind = TEAM_AGENT_WRITE_KINDS.find((candidate) => candidate === row.kind);
    if (kind === undefined) {
      return [];
    }
    return [
      {
        id: row.id,
        channelId: row.channel_id,
        threadTs: row.thread_ts,
        kind,
        afterTs: row.after_ts,
        readTs: row.read_ts,
        messageTs: row.message_ts,
        emoji: row.emoji,
        name: row.name,
      },
    ];
  });
};
