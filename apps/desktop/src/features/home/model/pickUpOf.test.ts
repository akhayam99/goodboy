import { describe, expect, it } from 'vitest';
import type { Session, SessionStageInfo } from '@goodboy/types';
import { sessionOf } from '../../workspace/testing/sessionColumn';
import { pickUpOf } from './pickUpOf';

const NOW = Date.parse('2026-12-27T12:00:00.000Z');

type LeftParams = {
  readonly goal: string;
  readonly minutes: number;
};

const leftOf = ({ goal, minutes }: LeftParams): Session =>
  sessionOf({ goal, updatedAt: new Date(NOW - minutes * 60_000).toISOString() });

type InfoParams = Partial<SessionStageInfo>;

const infoOf = (over: InfoParams = {}): SessionStageInfo => ({
  stage: 'building',
  reason: '',
  addsFact: false,
  attention: null,
  prState: null,
  ...over,
});

type PickParams = {
  readonly entries: ReadonlyArray<readonly [Session, SessionStageInfo]>;
  readonly waiting?: ReadonlyArray<Session>;
};

const pick = ({ entries, waiting = [] }: PickParams) =>
  pickUpOf({
    sessions: entries.map(([session]) => session),
    infos: Object.fromEntries(entries.map(([session, info]) => [session.id, info])),
    lastTurnBySession: {},
    waitingIds: new Set(waiting.map(({ id }) => id)),
    now: NOW,
  });

const goalsOf = (params: PickParams): ReadonlyArray<string> =>
  pick(params).items.map(({ session }) => session.goal);

describe('pickUpOf', () => {
  it('leaves out what is finished, archived or already waits above', () => {
    const open = leftOf({ goal: 'Open', minutes: 4 });
    const done = leftOf({ goal: 'Done', minutes: 3 });
    const waits = leftOf({ goal: 'Waits', minutes: 2 });
    const away = { ...leftOf({ goal: 'Away', minutes: 1 }), archivedAt: open.updatedAt };

    expect(
      goalsOf({
        entries: [
          [open, infoOf()],
          [done, infoOf({ stage: 'done' })],
          [waits, infoOf()],
          [away, infoOf()],
        ],
        waiting: [waits],
      }),
    ).toEqual(['Open']);
  });

  it('puts an unread one first only among those of the same age', () => {
    const newest = leftOf({ goal: 'Newest', minutes: 5 });
    const read = leftOf({ goal: 'Read', minutes: 61 });
    const unread = leftOf({ goal: 'Unread', minutes: 90 });

    expect(
      goalsOf({
        entries: [
          [unread, infoOf({ attention: 'unread-reply', stage: 'attention' })],
          [read, infoOf()],
          [newest, infoOf()],
        ],
      }),
    ).toEqual(['Newest', 'Unread', 'Read']);
  });

  it('offers no more when five is all there is', () => {
    const five = [1, 2, 3, 4, 5].map((minutes) => leftOf({ goal: `${minutes}`, minutes }));

    expect(pick({ entries: five.map((session) => [session, infoOf()]) }).hasMore).toBe(false);
  });
});
