import { expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { listTeamAgentWrites } from './teamAgentWrites';

it('reads what agents wrote for one person, oldest first', async () => {
  const db = await makeMigratedTestDatabase();
  const insert = (values: ReadonlyArray<string | null>) =>
    db.execute(
      `INSERT INTO team_agent_writes
         (id, source, team_id, user_id, channel_id, thread_ts, after_ts, read_ts, message_ts, kind,
          emoji, name, created_at, updated_at)
       VALUES (?, 'slack', 'T1', ?, 'C1', '100.000000', ?, '0', ?, ?, ?, 'implementer', 1, 1)`,
      values,
    );
  await insert(['w2', 'U1', '110.000000', null, 'reaction', 'eyes']);
  await insert(['w1', 'U1', '100.000000', '101.000000', 'reply', null]);
  await insert(['w3', 'U2', '100.000000', null, 'reply', null]);

  const writes = await listTeamAgentWrites({
    db,
    person: { source: 'slack', teamId: 'T1', userId: 'U1' },
  });

  const shared = {
    channelId: 'C1',
    threadTs: '100.000000',
    readTs: '0',
    name: 'implementer',
  };
  expect(writes).toEqual([
    {
      ...shared,
      id: 'w1',
      kind: 'reply',
      afterTs: '100.000000',
      messageTs: '101.000000',
      emoji: null,
    },
    {
      ...shared,
      id: 'w2',
      kind: 'reaction',
      afterTs: '110.000000',
      messageTs: null,
      emoji: 'eyes',
    },
  ]);
});
