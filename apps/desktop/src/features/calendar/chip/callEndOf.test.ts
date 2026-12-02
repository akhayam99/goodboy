import { describe, expect, it } from 'vitest';
import { CALL_END_LIMITS } from './callEndLimits';
import { callEndOf } from './callEndOf';

const MINUTE = 60_000;
const START = Date.UTC(2026, 10, 27, 10, 30);
const END = Date.UTC(2026, 10, 27, 11, 0);

type Overrides = Partial<Parameters<typeof callEndOf>[0]>;

const endOf = (overrides: Overrides) =>
  callEndOf({
    endAt: END,
    isAdHoc: false,
    isHeld: false,
    isNoLineEndOn: true,
    nextStart: null,
    lastLineAt: null,
    since: START,
    leftAt: null,
    leaveEndAt: null,
    keptUntil: null,
    ...overrides,
  });

describe('callEndOf', () => {
  it('keeps the floor: ten minutes after the event ends, warned for the last minute', () => {
    expect(endOf({})).toEqual({
      reason: 'over',
      hintAt: END,
      warnAt: END + 9 * MINUTE,
      stopAt: END + 10 * MINUTE,
    });
  });

  it('holds a call a measured app still holds until the cap, then gives two minutes', () => {
    expect(endOf({ isHeld: true })).toEqual({
      reason: 'long',
      warnAt: END + 60 * MINUTE,
      stopAt: END + 62 * MINUTE,
    });
  });

  it('ends a call with no event four hours after it started, with two minutes of warning', () => {
    const adHocEnd = START + 4 * 60 * MINUTE;
    expect(endOf({ endAt: adHocEnd, isAdHoc: true, isHeld: true })).toEqual({
      reason: 'long',
      warnAt: adHocEnd,
      stopAt: adHocEnd + 2 * MINUTE,
    });
  });

  it('gives the next call a half minute line from its start, not a silent cut', () => {
    expect(endOf({ nextStart: END })).toEqual({
      reason: 'next-call',
      warnAt: END,
      stopAt: END + 30_000,
    });
  });

  it('lets the floor win over a next call that starts later than the floor', () => {
    expect(endOf({ nextStart: END + 45 * MINUTE })?.reason).toBe('over');
  });

  it('ends after twenty minutes with no line written, then two minutes of warning', () => {
    const lastLineAt = END - 25 * MINUTE;
    expect(endOf({ lastLineAt, isHeld: true })).toEqual({
      reason: 'no-line',
      warnAt: lastLineAt + 20 * MINUTE,
      stopAt: lastLineAt + 22 * MINUTE,
    });
  });

  it('ships with the no line end on, because Keep going is a button on the chip', () => {
    expect(CALL_END_LIMITS.isNoLineEndOn).toBe(true);
  });

  it('leaves silence alone when the no line end is switched off', () => {
    const quiet = { lastLineAt: END - 25 * MINUTE, isNoLineEndOn: false };
    expect(endOf(quiet)?.reason).toBe('over');
    expect(endOf({ ...quiet, endAt: null })).toBeNull();
  });

  it('holds the floor while a line was written inside the two minutes before it', () => {
    const floorAt = END + 10 * MINUTE;
    const talking = endOf({ lastLineAt: floorAt - MINUTE, isNoLineEndOn: false });
    expect(talking).toEqual({
      reason: 'long',
      warnAt: END + 60 * MINUTE,
      stopAt: END + 62 * MINUTE,
    });
    const quiet = endOf({ lastLineAt: floorAt - 3 * MINUTE, isNoLineEndOn: false });
    expect(quiet?.reason).toBe('over');
  });

  it('holds the floor on the edge of the two minutes only when the line is later than it', () => {
    const floorAt = END + 10 * MINUTE;
    expect(endOf({ lastLineAt: floorAt - 2 * MINUTE, isNoLineEndOn: false })?.reason).toBe('over');
    expect(endOf({ lastLineAt: floorAt - 2 * MINUTE + 1, isNoLineEndOn: false })?.reason).toBe(
      'long',
    );
  });

  it('lets silence end a call whose floor was held, twenty minutes after the last line', () => {
    const lastLineAt = END + 12 * MINUTE;
    expect(endOf({ lastLineAt })).toEqual({
      reason: 'no-line',
      warnAt: lastLineAt + 20 * MINUTE,
      stopAt: lastLineAt + 22 * MINUTE,
    });
  });

  it('answers the two minutes of a call I left from the held end, even after a reload', () => {
    const leaveEndAt = START + 2 * MINUTE;
    expect(endOf({ leftAt: START, leaveEndAt, since: START + 5 * MINUTE })).toEqual({
      reason: 'left',
      warnAt: START,
      stopAt: leaveEndAt,
    });
  });

  it('warns from the leave time and ends at the held end, whatever the grace between them', () => {
    expect(endOf({ leftAt: START, leaveEndAt: START + 7 * MINUTE })).toEqual({
      reason: 'left',
      warnAt: START,
      stopAt: START + 7 * MINUTE,
    });
  });

  it('holds no left end without the leave time Rust sends with it', () => {
    expect(endOf({ leftAt: null, leaveEndAt: START + 2 * MINUTE })?.reason).toBe('over');
    expect(endOf({ leftAt: START, leaveEndAt: null })?.reason).toBe('over');
  });

  it('reads the earliest of the left end and a calendar end', () => {
    expect(endOf({ leftAt: END + 9 * MINUTE, leaveEndAt: END + 11 * MINUTE })?.reason).toBe('over');
    expect(endOf({ leftAt: END + 7 * MINUTE, leaveEndAt: END + 9 * MINUTE })?.reason).toBe('left');
  });

  it('moves every calendar cut to the end of the time kept going, with its own warning', () => {
    const keptUntil = END + 30 * MINUTE;
    expect(endOf({ keptUntil })).toEqual({
      reason: 'over',
      warnAt: keptUntil,
      stopAt: keptUntil + MINUTE,
    });
    expect(endOf({ keptUntil, nextStart: END })).toEqual({
      reason: 'next-call',
      warnAt: keptUntil,
      stopAt: keptUntil + 30_000,
    });
    expect(endOf({ keptUntil, isHeld: true })).toEqual({
      reason: 'long',
      warnAt: END + 60 * MINUTE,
      stopAt: END + 62 * MINUTE,
    });
  });

  it('leaves a cut that starts after the time kept going where it is', () => {
    expect(endOf({ keptUntil: END })?.warnAt).toBe(END + 9 * MINUTE);
  });

  it('does not move the end of a call I left, since Keep going resumes it', () => {
    const leaveEndAt = START + 2 * MINUTE;
    expect(endOf({ leftAt: START, leaveEndAt, keptUntil: START + 10 * MINUTE })?.reason).toBe(
      'left',
    );
  });

  it('moves the no line end out when a line is written', () => {
    const early = endOf({ lastLineAt: END - 25 * MINUTE, isHeld: true });
    const later = endOf({ lastLineAt: END - 5 * MINUTE, isHeld: true });
    expect(later?.reason).toBe('no-line');
    expect((later?.stopAt ?? 0) - (early?.stopAt ?? 0)).toBe(20 * MINUTE);
  });

  it('still ends a call whose event could not be read, by the line backstop alone', () => {
    const lastLineAt = START;
    expect(endOf({ endAt: null, lastLineAt })?.reason).toBe('no-line');
    expect(endOf({ endAt: null, lastLineAt: null })).toBeNull();
  });

  it('never ends a transcript started after the floor passed, for the floor alone', () => {
    expect(endOf({ since: END + 15 * MINUTE })).toBeNull();
    expect(endOf({ since: END + 15 * MINUTE, lastLineAt: END + 15 * MINUTE })?.reason).toBe(
      'no-line',
    );
  });

  it('reads the earliest of the three when all apply', () => {
    const end = endOf({ nextStart: END + 5 * MINUTE, lastLineAt: END + 2 * MINUTE });
    expect(end?.reason).toBe('next-call');
    expect(end?.stopAt).toBe(END + 5 * MINUTE + 30_000);
  });
});
