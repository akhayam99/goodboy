import {
  brandId,
  type Meeting,
  type MeetingId,
  type MeetingReport,
  type MeetingReportId,
} from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { deleteMeeting, ensureMeeting } from './meeting';
import { deleteMeetingReport, readMeetingReport, saveMeetingReport } from './meetingReport';

const MEETING_ID = brandId<MeetingId>({ value: 'mtg-sync' });

const MEETING: Meeting = {
  id: MEETING_ID,
  sourceId: null,
  eventUid: 'sync@acme.example',
  occurrenceDate: 1000,
  titleSnapshot: 'Sync with Acme',
  startAt: 1000,
  endAt: 2000,
  createdAt: 1,
  updatedAt: 1,
};

const REPORT: MeetingReport = {
  id: brandId<MeetingReportId>({ value: 'rep-1' }),
  meetingId: MEETING_ID,
  provider: 'acme',
  model: 'acme-small',
  wordsSent: 420,
  summary: 'Ship payments-api on Friday.',
  decisionsJson: '["Ship on Friday"]',
  actionsJson: '[{"text":"Tell notify-relay"}]',
  ask: 'A decision log with owners',
  sectionsJson: '[{"kind":"open_questions","items":["Who tells ledger-core?"]}]',
  createdAt: 50,
  updatedAt: 50,
};

describe('meeting report queries', () => {
  it('saves one report per meeting and replaces it on a second save', async () => {
    const db = await makeMigratedTestDatabase();
    await ensureMeeting({ db, meeting: MEETING });

    await saveMeetingReport({ db, report: REPORT });
    await saveMeetingReport({
      db,
      report: {
        ...REPORT,
        id: brandId<MeetingReportId>({ value: 'rep-2' }),
        summary: 'Moved to Monday.',
        wordsSent: 500,
        createdAt: 60,
        updatedAt: 60,
      },
    });

    expect(await readMeetingReport({ db, meetingId: MEETING_ID })).toEqual({
      ...REPORT,
      summary: 'Moved to Monday.',
      wordsSent: 500,
      updatedAt: 60,
    });
    expect(await db.select('SELECT id FROM meeting_reports')).toEqual([{ id: 'rep-1' }]);
  });

  it('refuses a report whose lists are not JSON arrays', async () => {
    const db = await makeMigratedTestDatabase();
    await ensureMeeting({ db, meeting: MEETING });

    await expect(
      saveMeetingReport({ db, report: { ...REPORT, decisionsJson: 'not json' } }),
    ).rejects.toThrow();
    await expect(
      saveMeetingReport({ db, report: { ...REPORT, actionsJson: '{}' } }),
    ).rejects.toThrow();
    expect(await readMeetingReport({ db, meetingId: MEETING_ID })).toBeNull();
  });

  it('deletes the report alone, and with its meeting', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute('PRAGMA foreign_keys = ON');
    await ensureMeeting({ db, meeting: MEETING });
    await saveMeetingReport({ db, report: REPORT });

    expect(await deleteMeetingReport({ db, meetingId: MEETING_ID })).toBe(true);
    expect(await deleteMeetingReport({ db, meetingId: MEETING_ID })).toBe(false);
    await saveMeetingReport({ db, report: REPORT });
    await deleteMeeting({ db, meetingId: MEETING_ID });

    expect(await readMeetingReport({ db, meetingId: MEETING_ID })).toBeNull();
  });
});
