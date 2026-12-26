// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aSession } from '@goodboy/types/testing';
import { brandId, type IsoDateTime, type Session, type SessionId } from '@goodboy/types';
import { openSessionsOf } from './openSessionsOf';

const at = (iso: string) => brandId<IsoDateTime>({ value: iso });

const session = (id: string, updatedAt: string): Session =>
  aSession({
    id: brandId<SessionId>({ value: id }),
    goal: id,
    createdAt: at('2026-09-01T09:00:00.000Z'),
    updatedAt: at(updatedAt),
  });

const idsOf = (sessions: ReadonlyArray<Session>): ReadonlyArray<string> =>
  sessions.map((candidate) => candidate.id);

const older = session('older', '2026-10-01T09:00:00.000Z');
const newer = session('newer', '2026-10-03T09:00:00.000Z');
const pinned = session('pinned', '2026-10-04T09:00:00.000Z');

const NONE = { pinnedIds: [], lastTurnBySession: {}, stages: {}, shownId: null } as const;

describe('openSessionsOf', () => {
  it('lists the open sessions with the newest activity first', () => {
    const { open, finished } = openSessionsOf({ ...NONE, sessions: [older, newer] });

    expect(idsOf(open)).toEqual(['newer', 'older']);
    expect(finished).toEqual([]);
  });

  it('counts the last finished turn as activity', () => {
    const { open } = openSessionsOf({
      ...NONE,
      sessions: [older, newer],
      lastTurnBySession: { older: '2026-10-09T09:00:00.000Z' },
    });

    expect(idsOf(open)).toEqual(['older', 'newer']);
  });

  it('leaves a pinned session out so it is never listed twice', () => {
    const { open } = openSessionsOf({
      ...NONE,
      sessions: [older, pinned, newer],
      pinnedIds: [brandId<SessionId>({ value: 'pinned' })],
    });

    expect(idsOf(open)).toEqual(['newer', 'older']);
  });

  it('puts the done sessions apart, newest first, and leaves the others open', () => {
    const { open, finished } = openSessionsOf({
      ...NONE,
      sessions: [older, newer, pinned],
      stages: { older: 'done', newer: 'review', pinned: 'done' },
    });

    expect(idsOf(open)).toEqual(['newer']);
    expect(idsOf(finished)).toEqual(['pinned', 'older']);
  });

  it('never folds the session you have open', () => {
    const { open, finished } = openSessionsOf({
      ...NONE,
      sessions: [older, newer],
      stages: { older: 'done', newer: 'done' },
      shownId: 'older',
    });

    expect(idsOf(open)).toEqual(['older']);
    expect(idsOf(finished)).toEqual(['newer']);
  });
});
