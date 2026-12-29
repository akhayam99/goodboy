import type { TeamPerson } from '@goodboy/types';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  endTeamLater,
  listTeamMarks,
  markTeamThreadsSeen,
  pressTeamMark,
  pruneTeamMarks,
  teamCameAt,
  undoTeamMarkPress,
} from './teamMarks';

const ME: TeamPerson = { source: 'slack', teamId: 'T1', userId: 'U1' };
const COLLEAGUE: TeamPerson = { source: 'slack', teamId: 'T1', userId: 'U2' };
const THREAD = { channelId: 'C1', threadTs: '100.000000' };
const TOMORROW = 9000;

let db: Database;

const marks = async (person: TeamPerson = ME) =>
  (await listTeamMarks({ db, person })).map(({ kind, lastTs, until }) => ({ kind, lastTs, until }));

beforeEach(async () => {
  db = await makeMigratedTestDatabase();
});

describe('team marks', () => {
  it('knows when Team came to this Mac', async () => {
    await db.execute('UPDATE schema_version SET applied_at = 1 WHERE version <> 273');
    await db.execute('UPDATE schema_version SET applied_at = 500 WHERE version = 273');

    expect(await teamCameAt({ db })).toBe(500);
  });

  it('keeps the newest message that was seen, whoever writes last', async () => {
    const seen = (lastTs: string) =>
      markTeamThreadsSeen({ db, person: ME, threads: [{ ...THREAD, lastTs }], now: 1 });

    await seen('105.000200');
    await seen('105.000100');

    expect(await marks()).toEqual([{ kind: 'seen', lastTs: '105.000200', until: null }]);
  });

  it('writes nothing when no thread was seen', async () => {
    await markTeamThreadsSeen({ db, person: ME, threads: [], now: 1 });

    expect(await marks()).toEqual([]);
  });

  it('never holds done and later on one thread', async () => {
    await pressTeamMark({
      db,
      person: ME,
      ...THREAD,
      kind: 'done',
      lastTs: '101.000000',
      until: null,
      now: 1,
    });
    await pressTeamMark({
      db,
      person: ME,
      ...THREAD,
      kind: 'later',
      lastTs: '102.000000',
      until: TOMORROW,
      now: 2,
    });
    expect(await marks()).toEqual([{ kind: 'later', lastTs: '102.000000', until: TOMORROW }]);

    await pressTeamMark({
      db,
      person: ME,
      ...THREAD,
      kind: 'done',
      lastTs: '102.000000',
      until: null,
      now: 3,
    });
    expect(await marks()).toEqual([{ kind: 'done', lastTs: '102.000000', until: null }]);
  });

  it('keeps the marks of two people on one Slack apart', async () => {
    await pressTeamMark({
      db,
      person: ME,
      ...THREAD,
      kind: 'done',
      lastTs: '101.000000',
      until: null,
      now: 1,
    });

    expect(await marks(COLLEAGUE)).toEqual([]);
  });

  it('puts back the later mark that a done replaced', async () => {
    const later = { ...THREAD, kind: 'later', lastTs: '101.000000', until: TOMORROW } as const;
    await pressTeamMark({ db, person: ME, ...later, now: 1 });
    const before = await listTeamMarks({ db, person: ME });
    const press = await pressTeamMark({
      db,
      person: ME,
      ...THREAD,
      kind: 'done',
      lastTs: '103.000000',
      until: null,
      now: 2,
    });

    expect(await undoTeamMarkPress({ db, press })).toBe(true);
    expect(await listTeamMarks({ db, person: ME })).toEqual(before);
  });

  it('puts back the first done when the second is undone, older time included', async () => {
    const done = (lastTs: string) =>
      pressTeamMark({ db, person: ME, ...THREAD, kind: 'done', lastTs, until: null, now: 5 });
    const first = await done('101.000000');
    const second = await done('104.000000');

    expect(await undoTeamMarkPress({ db, press: second })).toBe(true);
    expect(await marks()).toEqual([{ kind: 'done', lastTs: '101.000000', until: null }]);
    expect(await undoTeamMarkPress({ db, press: first })).toBe(true);
    expect(await marks()).toEqual([]);
  });

  it('refuses an undo once a newer press took the row, even in the same millisecond', async () => {
    const done = (lastTs: string) =>
      pressTeamMark({ db, person: ME, ...THREAD, kind: 'done', lastTs, until: null, now: 5 });
    const first = await done('101.000000');
    await done('104.000000');

    expect(await undoTeamMarkPress({ db, press: first })).toBe(false);
    expect(await marks()).toEqual([{ kind: 'done', lastTs: '104.000000', until: null }]);
  });

  it('leaves the seen mark alone on a press and on its undo', async () => {
    await markTeamThreadsSeen({
      db,
      person: ME,
      threads: [{ ...THREAD, lastTs: '101.000000' }],
      now: 1,
    });
    const press = await pressTeamMark({
      db,
      person: ME,
      ...THREAD,
      kind: 'done',
      lastTs: '101.000000',
      until: null,
      now: 2,
    });
    await undoTeamMarkPress({ db, press });

    expect(await marks()).toEqual([{ kind: 'seen', lastTs: '101.000000', until: null }]);
  });

  it('ends only the later mark the caller saw', async () => {
    const later = (until: number, now: number) =>
      pressTeamMark({
        db,
        person: ME,
        ...THREAD,
        kind: 'later',
        lastTs: '101.000000',
        until,
        now,
      });
    const old = await later(TOMORROW, 1);
    const again = await later(TOMORROW * 2, 2);

    await endTeamLater({ db, person: ME, ...THREAD, updatedAt: old.pressedAt });
    expect(await marks()).toHaveLength(1);
    await endTeamLater({ db, person: ME, ...THREAD, updatedAt: again.pressedAt });
    expect(await marks()).toEqual([]);
  });

  it('prunes old seen and done marks and never a later one', async () => {
    const old = '50.000000';
    await markTeamThreadsSeen({ db, person: ME, threads: [{ ...THREAD, lastTs: old }], now: 1 });
    await pressTeamMark({
      db,
      person: ME,
      ...THREAD,
      kind: 'later',
      lastTs: old,
      until: TOMORROW,
      now: 1,
    });
    await pressTeamMark({
      db,
      person: ME,
      channelId: 'C2',
      threadTs: old,
      kind: 'done',
      lastTs: old,
      until: null,
      now: 1,
    });

    await pruneTeamMarks({ db, beforeTs: '60.000000' });

    expect(await marks()).toEqual([{ kind: 'later', lastTs: old, until: TOMORROW }]);
  });
});
