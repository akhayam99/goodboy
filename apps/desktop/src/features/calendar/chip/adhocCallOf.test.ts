import type { CallPresenceFamily } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { AD_HOC_SPAN_MS, adhocCallOf } from './adhocCallOf';
import { callEndOf } from './callEndOf';

const STARTED = new Date(2026, 11, 1, 14, 5).getTime();

const familyOf = (overrides: Partial<CallPresenceFamily>): CallPresenceFamily => ({
  family: 'slack',
  label: 'Slack',
  kind: 'app',
  phase: 'present',
  episode: 1,
  startedAtMs: STARTED,
  goneAtMs: null,
  isMeasured: false,
  canEndByPresence: false,
  canFollowMute: false,
  ...overrides,
});

describe('adhocCallOf', () => {
  it('calls a Slack call a huddle and every other app a call, with the time it started', () => {
    expect(adhocCallOf({ family: familyOf({}) }).title).toBe('Slack huddle, 14:05');
    expect(adhocCallOf({ family: familyOf({ family: 'zoom', label: 'Zoom' }) }).title).toBe(
      'Zoom call, 14:05',
    );
    expect(
      adhocCallOf({ family: familyOf({ family: 'chrome', label: 'Chrome', kind: 'browser' }) })
        .title,
    ).toBe('Chrome call, 14:05');
  });

  it('is unbound, has no link and a generated id of its own episode', () => {
    const first = adhocCallOf({ family: familyOf({}) });
    const second = adhocCallOf({ family: familyOf({ episode: 2, startedAtMs: STARTED + 1 }) });

    expect(first.link).toBeNull();
    expect(first.people).toEqual([]);
    expect(first.key).toEqual({ sourceId: null, eventUid: first.id, occurrenceDate: STARTED });
    expect(second.id).not.toBe(first.id);
  });

  it('ends four hours after it started, so the saved meeting is not stopped ten minutes in', () => {
    const call = adhocCallOf({ family: familyOf({}) });

    expect(call.end - call.start).toBe(AD_HOC_SPAN_MS);
    expect(
      callEndOf({
        endAt: call.end,
        isAdHoc: true,
        isHeld: false,
        isNoLineEndOn: false,
        leaveEndAt: null,
        leftAt: null,
        keptUntil: null,
        nextStart: null,
        lastLineAt: null,
        since: STARTED,
      }),
    ).toEqual({
      reason: 'long',
      warnAt: STARTED + 4 * 60 * 60_000,
      stopAt: STARTED + 4 * 60 * 60_000 + 2 * 60_000,
    });
  });
});
