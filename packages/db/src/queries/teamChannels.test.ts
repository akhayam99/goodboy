import type { TeamPerson } from '@goodboy/types';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { seedSlackWorkspace } from '../test-helpers/team-seeds';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  keepTeamThreadsWaiting,
  leaveTeamChannel,
  listTeamChannelReads,
  settleTeamChannelRead,
  startTeamChannel,
} from './teamChannels';
import { listTeamMarks, pressTeamMark } from './teamMarks';

const ME: TeamPerson = { source: 'slack', teamId: 'T-harborline', userId: 'U1' };
const channelId = 'C1';

let db: Database;

const start = (startTs: string) => startTeamChannel({ db, person: ME, channelId, startTs, now: 1 });

const settle = (params: {
  readonly readTs: string;
  readonly waiting?: ReadonlyArray<string>;
  readonly quietThreads?: ReadonlyArray<string>;
}) =>
  settleTeamChannelRead({
    db,
    person: ME,
    channelId,
    readTs: params.readTs,
    waiting: (params.waiting ?? []).map((threadTs) => ({ threadTs, lastTs: threadTs })),
    quietThreads: params.quietThreads ?? [],
    now: 2,
  });

const waitingThreads = async () =>
  (await listTeamMarks({ db, person: ME }))
    .filter((mark) => mark.kind === 'waiting')
    .map((mark) => mark.threadTs);

const reads = () => listTeamChannelReads({ db, person: ME });

beforeEach(async () => {
  db = await makeMigratedTestDatabase();
});

describe('team channels', () => {
  it('keeps a thread waiting in a channel nobody follows, and starts no channel', async () => {
    const keep = { db, person: ME, channelId, now: 2 };
    const thread = { threadTs: '100.000100', lastTs: '120.000100' };
    await keepTeamThreadsWaiting({ ...keep, waiting: [thread], quietThreads: [] });
    expect(await waitingThreads()).toEqual(['100.000100']);
    expect(await reads()).toEqual([]);

    await keepTeamThreadsWaiting({ ...keep, waiting: [], quietThreads: ['100.000100'] });
    expect(await waitingThreads()).toEqual([]);
  });

  it('starts a channel that was never read to the end', async () => {
    await start('200.000100');

    expect(await reads()).toEqual([{ channelId, startTs: '200.000100', readTs: '0' }]);
  });

  it('only moves the start and the read time forward', async () => {
    await start('200.000200');
    await start('200.000100');
    await settle({ readTs: '210.000200' });
    await settle({ readTs: '210.000100' });

    expect(await reads()).toEqual([{ channelId, startTs: '200.000200', readTs: '210.000200' }]);
  });

  it('writes the read time and the threads that wait in one step', async () => {
    await start('200.000000');

    expect(await settle({ readTs: '210.000000', waiting: ['205.000000', '206.000000'] })).toBe(
      true,
    );
    expect(await waitingThreads()).toEqual(['205.000000', '206.000000']);

    await settle({ readTs: '220.000000', waiting: ['206.000000'], quietThreads: ['205.000000'] });
    expect(await waitingThreads()).toEqual(['206.000000']);
  });

  it('writes nothing for a channel that was left while it was being read', async () => {
    expect(await settle({ readTs: '210.000000', waiting: ['205.000000'] })).toBe(false);
    expect(await waitingThreads()).toEqual([]);
    expect(await reads()).toEqual([]);
  });

  it('forgets a channel nobody follows and keeps what was put aside for later', async () => {
    await seedSlackWorkspace({ db, id: 'harborline', userId: 'U1', followed: ['C2'] });
    await start('200.000000');
    await settle({ readTs: '210.000000', waiting: ['205.000000'] });
    await pressTeamMark({
      db,
      person: ME,
      channelId,
      threadTs: '204.000000',
      kind: 'later',
      lastTs: '204.000000',
      until: 9000,
      now: 3,
    });

    await leaveTeamChannel({ db, person: ME, channelId });

    expect(await reads()).toEqual([]);
    expect((await listTeamMarks({ db, person: ME })).map((mark) => mark.kind)).toEqual(['later']);
  });

  it('keeps a channel that another workspace of the same person follows', async () => {
    await seedSlackWorkspace({ db, id: 'harborline', userId: 'U1' });
    await seedSlackWorkspace({ db, id: 'northwind', userId: 'U1', followed: [channelId] });
    await start('200.000000');
    await settle({ readTs: '210.000000', waiting: ['205.000000'] });

    await leaveTeamChannel({ db, person: ME, channelId });

    expect(await reads()).toHaveLength(1);
    expect(await waitingThreads()).toEqual(['205.000000']);
  });

  it('does not keep a channel for another person who follows it', async () => {
    await seedSlackWorkspace({ db, id: 'northwind', userId: 'U2', followed: [channelId] });
    await start('200.000000');

    await leaveTeamChannel({ db, person: ME, channelId });

    expect(await reads()).toEqual([]);
  });
});
