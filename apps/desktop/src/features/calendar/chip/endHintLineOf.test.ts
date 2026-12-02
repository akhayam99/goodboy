import { describe, expect, it } from 'vitest';
import { autoStopLineOf } from './autoStopLineOf';
import { CALL_END_LIMITS } from './callEndLimits';
import { callEndOf, type CallEnd } from './callEndOf';
import { endHintLineOf } from './endHintLineOf';

const MINUTE = 60_000;
const START = Date.UTC(2026, 10, 27, 10, 30);
const END = Date.UTC(2026, 10, 27, 11, 0);
const HINT = 'The meeting ended. Stop transcript?';

type Overrides = Partial<Parameters<typeof callEndOf>[0]>;

const endOf = (overrides: Overrides): CallEnd | null =>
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

describe('endHintLineOf', () => {
  it('stays quiet until the event end passes', () => {
    expect(endHintLineOf({ callEnd: endOf({}), now: END - 1 })).toBeNull();
  });

  it('asks once the event end has passed, as a question and not an alarm', () => {
    expect(endHintLineOf({ callEnd: endOf({}), now: END })).toBe(HINT);
    expect(endHintLineOf({ callEnd: endOf({}), now: END + 5 * MINUTE })).toBe(HINT);
  });

  it('hands over to the countdown line at the moment the countdown starts, never both', () => {
    const callEnd = endOf({});
    const warnAt = END + CALL_END_LIMITS.overAfterMs - CALL_END_LIMITS.overWarnMs;
    expect(endHintLineOf({ callEnd, now: warnAt - 1 })).not.toBeNull();
    expect(autoStopLineOf({ callEnd, now: warnAt - 1 })).toBeNull();
    expect(endHintLineOf({ callEnd, now: warnAt })).toBeNull();
    expect(autoStopLineOf({ callEnd, now: warnAt })).not.toBeNull();
  });

  it('asks about the same moment the automatic end is built from', () => {
    const callEnd = endOf({});
    expect(callEnd?.hintAt).toBe(END);
    expect(callEnd?.stopAt).toBe(END + CALL_END_LIMITS.overAfterMs);
  });

  it('stays quiet while a measured call app still holds the call', () => {
    expect(endHintLineOf({ callEnd: endOf({ isHeld: true }), now: END + 5 * MINUTE })).toBeNull();
  });

  it('stays quiet for a call with no event, which has no end to pass', () => {
    const adHocEnd = START + 4 * 60 * MINUTE;
    expect(
      endHintLineOf({
        callEnd: endOf({ endAt: adHocEnd, isAdHoc: true }),
        now: adHocEnd + 1,
      }),
    ).toBeNull();
  });

  it('stays quiet while people are still talking, where the automatic end waits too', () => {
    const callEnd = endOf({ lastLineAt: END + 9 * MINUTE, isNoLineEndOn: false });
    expect(callEnd?.reason).toBe('long');
    expect(endHintLineOf({ callEnd, now: END + 5 * MINUTE })).toBeNull();
  });

  it('waits for two quiet minutes when someone speaks just after the end, and keeps the automatic end', () => {
    const lastLineAt = END + MINUTE;
    const callEnd = endOf({ lastLineAt, isNoLineEndOn: false });
    expect(callEnd?.reason).toBe('over');
    expect(callEnd?.stopAt).toBe(END + CALL_END_LIMITS.overAfterMs);
    expect(endHintLineOf({ callEnd, now: END + MINUTE + 30_000 })).toBeNull();
    expect(
      endHintLineOf({ callEnd, now: lastLineAt + CALL_END_LIMITS.stillTalkingMs - 1 }),
    ).toBeNull();
    expect(endHintLineOf({ callEnd, now: lastLineAt + CALL_END_LIMITS.stillTalkingMs })).toBe(HINT);
  });

  it('waits two quiet minutes after a line spoken just before the end', () => {
    const callEnd = endOf({ lastLineAt: END - 30_000, isNoLineEndOn: false });
    expect(endHintLineOf({ callEnd, now: END })).toBeNull();
    expect(endHintLineOf({ callEnd, now: END + 90_000 })).toBe(HINT);
  });

  it('stays quiet when the next call line comes first', () => {
    expect(endHintLineOf({ callEnd: endOf({ nextStart: END }), now: END + 10_000 })).toBeNull();
  });

  it('stays quiet after Keep going and speaks no more for that call', () => {
    const keptUntil = END + 12 * MINUTE;
    const callEnd = endOf({ keptUntil });
    expect(callEnd?.hintAt).toBeUndefined();
    expect(endHintLineOf({ callEnd, now: END + 2 * MINUTE })).toBeNull();
    expect(endHintLineOf({ callEnd, now: keptUntil + 5_000 })).toBeNull();
  });

  it('still asks when Keep going was pressed long before the event ended', () => {
    const keptUntil = END - 20 * MINUTE;
    const callEnd = endOf({ keptUntil });
    expect(callEnd?.hintAt).toBe(END);
    expect(endHintLineOf({ callEnd, now: END + MINUTE })).toBe(HINT);
  });

  it('stays quiet without a calendar end', () => {
    expect(endHintLineOf({ callEnd: null, now: END })).toBeNull();
  });

  it('stays quiet for a call I left, which has its own line', () => {
    const callEnd = endOf({ leftAt: END, leaveEndAt: END + 2 * MINUTE });
    expect(endHintLineOf({ callEnd, now: END + 30_000 })).toBeNull();
  });
});
