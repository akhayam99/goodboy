import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  brandId,
  type MeetingId,
  type MeetingReport,
  type MeetingReportId,
  type MeetingReportSection,
} from '@goodboy/types';
import { ReportSections } from '.';
import { reportSectionRowsOf } from '../reportSectionRowsOf';
import { reportSectionsOfReport } from '../reportSectionsOfReport';

afterEach(cleanup);

const MEETING = brandId<MeetingId>({ value: 'meeting-harborline' });

const reportOf = ({
  sections,
}: {
  readonly sections: ReadonlyArray<MeetingReportSection> | null;
}) =>
  ({
    id: brandId<MeetingReportId>({ value: 'report-1' }),
    meetingId: MEETING,
    provider: 'anthropic',
    model: 'sonnet',
    wordsSent: 120,
    summary: 'Old summary',
    decisionsJson: '[]',
    actionsJson: '[]',
    ask: 'A short update for the client',
    sectionsJson: sections === null ? '' : JSON.stringify(sections),
    createdAt: 1,
    updatedAt: 2,
  }) satisfies MeetingReport;

const EVERY_KIND = [
  { kind: 'summary', text: 'Harborline moves the cutover to Thursday.' },
  { kind: 'decisions', items: [{ text: 'Cut over on Thursday', owner: 'Mara Acme', when: null }] },
  { kind: 'actions', items: [{ text: 'Confirm the ledger-core numbers', owner: 'Dov Cascadia' }] },
  { kind: 'owners', items: [{ owner: 'Dov Cascadia', what: 'Ledger numbers', when: 'Wednesday' }] },
  { kind: 'open_questions', items: ['Who signs off the cutover?'] },
  {
    kind: 'client_update',
    blocks: [{ heading: 'Where we are', lines: ['payments-api is ready'] }],
  },
  { kind: 'timeline', items: [{ at: '10:05', text: 'Northwind joined' }] },
  { kind: 'risks', items: [{ text: 'notify-relay may lag', level: 'high' }] },
] as const satisfies ReadonlyArray<MeetingReportSection>;

describe('the report sections', () => {
  it('draws every section of the kit under its own heading', () => {
    const report = reportOf({ sections: EVERY_KIND });
    render(<ReportSections meetingId={MEETING} report={report} sections={EVERY_KIND} />);

    for (const title of [
      'Summary',
      'Decisions',
      'Actions',
      'Owners',
      'Open questions',
      'Client update',
      'Timeline',
      'Risks',
    ]) {
      screen.getByRole('heading', { name: title });
    }
    screen.getByText('Harborline moves the cutover to Thursday.');
    screen.getByText('Who signs off the cutover?');
    screen.getByText('payments-api is ready');
    screen.getByText('You asked: A short update for the client');
    within(document.querySelector('[data-report-section="risks"]') ?? document.body).getByText(
      'high',
    );
  });

  it('reads the saved sections, and returns null for an old report', () => {
    expect(reportSectionsOfReport({ report: reportOf({ sections: EVERY_KIND }) })).toHaveLength(8);
    expect(reportSectionsOfReport({ report: reportOf({ sections: null }) })).toBeNull();
  });

  it('puts the owner and the date after a row', () => {
    expect(reportSectionRowsOf({ section: EVERY_KIND[3] })).toEqual([
      { text: 'Ledger numbers', meta: 'Dov Cascadia · Wednesday' },
    ]);
    expect(reportSectionRowsOf({ section: EVERY_KIND[0] })).toEqual([]);
  });
});
