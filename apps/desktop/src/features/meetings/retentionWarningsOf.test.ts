import { describe, expect, it } from 'vitest';
import { brandId, type MeetingId } from '@goodboy/types';
import {
  freshWarningsOf,
  retentionNoticeOf,
  settledKeysOf,
  warnedKeysOf,
  warnedValueOf,
  warningKeyOf,
} from './retentionWarningsOf';

const WARNING = { meetingId: brandId<MeetingId>({ value: 'meeting-sync' }), expiresAt: 1_000 };
const OTHER = { meetingId: brandId<MeetingId>({ value: 'meeting-review' }), expiresAt: 2_000 };

describe('retentionWarningsOf', () => {
  it('keys a warning by its meeting and its date, so a new date warns again', () => {
    expect(warningKeyOf({ warning: WARNING })).not.toBe(
      warningKeyOf({ warning: { ...WARNING, expiresAt: 3_000 } }),
    );
  });

  it('reads what was stored and writes it back the same', () => {
    const keys = [warningKeyOf({ warning: WARNING }), warningKeyOf({ warning: OTHER })];

    expect(warnedKeysOf({ value: warnedValueOf({ keys }) })).toEqual(keys);
    expect(warnedKeysOf({ value: undefined })).toEqual([]);
    expect(warnedKeysOf({ value: '' })).toEqual([]);
  });

  it('warns only for what was not warned before and settles what left the window', () => {
    const warned = [warningKeyOf({ warning: WARNING })];

    expect(freshWarningsOf({ warnings: [WARNING, OTHER], warned })).toEqual([OTHER]);
    expect(settledKeysOf({ warnings: [OTHER], warned })).toEqual(warned);
    expect(settledKeysOf({ warnings: [WARNING], warned })).toEqual([]);
  });

  it('says what goes, when, and how to keep it', () => {
    const notice = retentionNoticeOf({
      meetingTitle: 'Harborline weekly sync',
      deletedOn: '2 Mar',
    });

    expect(notice.title).toContain('Harborline weekly sync');
    expect(notice.body).toBe(
      'Deleted on 2 Mar. Turn on Keep this transcript on the meeting to save it.',
    );
  });
});
