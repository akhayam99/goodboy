import { describe, expect, it } from 'vitest';
import { callFamilyOf } from './callFamilyOf';

describe('callFamilyOf', () => {
  it('reads the app out of an ad hoc call key', () => {
    expect(callFamilyOf({ meeting: { sourceId: null, eventUid: 'adhoc:discord:2:1000' } })).toBe(
      'discord',
    );
  });

  it('is null for a calendar event, a bound row or a blank app', () => {
    expect(
      callFamilyOf({ meeting: { sourceId: null, eventUid: 'harborline-sync@harborline.example' } }),
    ).toBeNull();
    expect(callFamilyOf({ meeting: { sourceId: null, eventUid: 'adhoc::1:1' } })).toBeNull();
  });
});
