import type { CallPresenceFamily } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { ChipCall } from './callChipTypes';
import { isCallOfFamily } from './isCallOfFamily';

const callOf = (link: string | null): ChipCall => ({
  id: 'harborline-sync',
  title: 'Harborline weekly sync',
  start: 1_000,
  end: 2_000,
  key: { sourceId: null, eventUid: 'harborline-sync', occurrenceDate: 1_000 },
  link,
  isLinkTrusted: true,
  people: [],
});

const familyOf = (family: string, kind: 'app' | 'browser'): CallPresenceFamily => ({
  family,
  label: family,
  kind,
  phase: 'present',
  episode: 1,
  startedAtMs: 1_000,
  goneAtMs: null,
  isMeasured: false,
  canEndByPresence: false,
  canFollowMute: false,
});

describe('isCallOfFamily', () => {
  it('lets a browser hold any web link', () => {
    for (const link of [
      'https://meet.google.com/abc-defg-hij',
      'https://acme.zoom.us/j/1',
      'https://teams.microsoft.com/l/meetup-join/1',
    ]) {
      expect(isCallOfFamily({ call: callOf(link), family: familyOf('chrome', 'browser') })).toBe(
        true,
      );
    }
  });

  it('lets an app hold only the links of its own vendor, subdomains included', () => {
    expect(
      isCallOfFamily({ call: callOf('https://acme.zoom.us/j/1'), family: familyOf('zoom', 'app') }),
    ).toBe(true);
    expect(
      isCallOfFamily({
        call: callOf('https://teams.microsoft.com/l/meetup-join/1'),
        family: familyOf('teams', 'app'),
      }),
    ).toBe(true);
    expect(
      isCallOfFamily({
        call: callOf('https://meet.google.com/abc-defg-hij'),
        family: familyOf('slack', 'app'),
      }),
    ).toBe(false);
    expect(
      isCallOfFamily({
        call: callOf('https://notzoom.us.example.com/j/1'),
        family: familyOf('zoom', 'app'),
      }),
    ).toBe(false);
  });

  it('never matches an app to a call with no link, or to a vendor it does not know', () => {
    expect(isCallOfFamily({ call: callOf(null), family: familyOf('zoom', 'app') })).toBe(false);
    expect(
      isCallOfFamily({
        call: callOf('https://acme.zoom.us/j/1'),
        family: familyOf('mystery', 'app'),
      }),
    ).toBe(false);
  });
});
