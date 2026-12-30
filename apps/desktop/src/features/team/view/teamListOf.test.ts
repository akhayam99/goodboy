// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ADA, ME, OMAR, channelOf, rowsAt, said, threadOf } from '../rows/testing/teamFixtures';
import type { TeamRow } from '../rows/teamRowTypes';
import { teamDaysOf } from './teamDaysOf';
import { teamListOf } from './teamListOf';
import { teamRowKeyOf } from './teamRowKeyOf';

const GROUP = 'channel:C1' as const;
const NOTHING_HELD: ReadonlyMap<string, string> = new Map();
const [known] = rowsAt({ channels: [channelOf({ messages: [said({ at: 0, by: ADA })] })], now: 1 });

type WrittenParams = {
  readonly at: string;
  readonly thread?: string;
};

const tsOf = (at: string) => `${Date.parse(at) / 1000}.000100`;

const writtenAt = ({ at, thread = at }: WrittenParams): TeamRow => {
  if (known === undefined) {
    throw new Error('the fixture has no row');
  }
  return { ...known, threadTs: tsOf(thread), lastTs: tsOf(at) };
};

const daysAt = (rows: ReadonlyArray<TeamRow>, now: string) =>
  teamDaysOf({
    rows: teamListOf({ rows, group: GROUP, openKey: '', heldTs: NOTHING_HELD }),
    group: GROUP,
    heldTs: NOTHING_HELD,
    now: Date.parse(now),
  }).map(({ heading, rows: inDay }) => [heading, inDay.map(({ lastTs }) => lastTs)]);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the days of a list', () => {
  const late = writtenAt({ at: '2026-12-27T22:59:00Z' });
  const early = writtenAt({ at: '2026-12-27T23:01:00Z' });
  const old = writtenAt({ at: '2026-12-12T12:00:00Z' });

  it('puts the newest first and starts a day at midnight where I am', () => {
    vi.stubEnv('TZ', 'Europe/Rome');

    expect(daysAt([old, late, early], '2026-12-28T12:00:00Z')).toEqual([
      ['Today', [early.lastTs]],
      ['Yesterday', [late.lastTs]],
      ['Dec 12', [old.lastTs]],
    ]);
  });

  it('gives the same two threads one day in another time zone', () => {
    vi.stubEnv('TZ', 'America/New_York');

    expect(daysAt([late, early], '2026-12-28T12:00:00Z')).toEqual([
      ['Yesterday', [early.lastTs, late.lastTs]],
    ]);
  });

  it('moves a thread from today to yesterday when midnight passes', () => {
    vi.stubEnv('TZ', 'Europe/Rome');

    expect(daysAt([early], '2026-12-28T22:59:00Z')).toEqual([['Today', [early.lastTs]]]);
    expect(daysAt([early], '2026-12-28T23:01:00Z')).toEqual([['Yesterday', [early.lastTs]]]);
  });
});

describe('the order of a list', () => {
  const first = writtenAt({ at: '2026-12-28T10:00:00Z' });
  const second = writtenAt({ at: '2026-12-28T09:00:00Z' });
  const heldTs = new Map([first, second].map((row) => [teamRowKeyOf(row), row.lastTs]));

  it('keeps a row where it was when an answer comes in it', () => {
    const answered = writtenAt({ at: '2026-12-28T11:00:00Z', thread: '2026-12-28T09:00:00Z' });

    const held = teamListOf({ rows: [answered, first], group: GROUP, openKey: '', heldTs });
    const fresh = teamListOf({
      rows: [answered, first],
      group: GROUP,
      openKey: '',
      heldTs: NOTHING_HELD,
    });

    expect(held.map(teamRowKeyOf)).toEqual([first, second].map(teamRowKeyOf));
    expect(fresh.map(teamRowKeyOf)).toEqual([second, first].map(teamRowKeyOf));
  });

  it('puts a new thread on top without moving the others', () => {
    const third = writtenAt({ at: '2026-12-28T11:00:00Z' });

    const listed = teamListOf({ rows: [third, second, first], group: GROUP, openKey: '', heldTs });

    expect(listed.map(teamRowKeyOf)).toEqual([third, first, second].map(teamRowKeyOf));
  });

  it('puts a new mention above the ones For you holds', () => {
    const messages = [300, 200, 100].map((at) =>
      said({ at, by: ADA, text: `<@${ME}> can you look?` }),
    );
    const rows = rowsAt({
      channels: [
        channelOf({
          messages,
          threads: messages.map((message) => threadOf({ messages: [message] })),
        }),
      ],
      now: 400,
    });
    const known = new Map(rows.slice(1).map((row) => [teamRowKeyOf(row), row.lastTs]));

    const listed = teamListOf({ rows, group: 'forYou', openKey: '', heldTs: known });

    expect(listed.map(({ lastTs }) => lastTs)).toEqual(messages.map(({ ts }) => ts));
  });

  it('keeps For you in the order of the page, and the open row that left it', () => {
    const asked = said({ at: 100, by: ADA, text: `<@${ME}> can you look?` });
    const newer = said({ at: 200, by: OMAR, text: `<@${ME}> is it safe?` });
    const rows = rowsAt({
      channels: [
        channelOf({
          messages: [newer, asked],
          threads: [newer, asked].map((message) => threadOf({ messages: [message] })),
        }),
      ],
      now: 300,
    });
    const [top, below] = teamListOf({
      rows,
      group: 'forYou',
      openKey: '',
      heldTs: NOTHING_HELD,
    });
    if (top === undefined || below === undefined) {
      throw new Error('two threads wait');
    }
    const openKey = teamRowKeyOf(below);
    const held = new Map([top, below].map((row) => [teamRowKeyOf(row), row.lastTs]));
    const left = { ...below, place: 'channel' as const };

    const listed = teamListOf({ rows: [left, top], group: 'forYou', openKey, heldTs: held });

    expect(listed.map(teamRowKeyOf)).toEqual([teamRowKeyOf(top), openKey]);
    expect(teamListOf({ rows: [left, top], group: 'forYou', openKey: '', heldTs: held })).toEqual([
      top,
    ]);
  });
});
