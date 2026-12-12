import { describe, expect, it } from 'vitest';
import { brandId, type MeetingId, type MeetingReport, type MeetingReportId } from '@goodboy/types';
import { reportMarkdownOf } from './reportMarkdownOf';

type ReportParams = {
  readonly sectionsJson: string;
};

const reportOf = ({ sectionsJson }: ReportParams): MeetingReport => ({
  id: brandId<MeetingReportId>({ value: 'report-1' }),
  meetingId: brandId<MeetingId>({ value: 'meeting-harborline' }),
  provider: 'anthropic',
  model: 'sonnet',
  wordsSent: 120,
  summary: 'Harborline moves the cutover.',
  decisionsJson: JSON.stringify(['Cut over on Thursday']),
  actionsJson: JSON.stringify([{ text: 'Confirm ledger-core numbers', owner: 'Dov Cascadia' }]),
  ask: '',
  sectionsJson,
  createdAt: 1,
  updatedAt: 2,
});

describe('reportMarkdownOf', () => {
  it('writes each section of the kit under its heading', () => {
    const sections = [
      { kind: 'summary', text: 'Harborline moves the cutover.' },
      {
        kind: 'decisions',
        items: [{ text: 'Cut over on Thursday', owner: 'Mara Acme', when: null }],
      },
      { kind: 'open_questions', items: ['Who signs off?'] },
      {
        kind: 'client_update',
        blocks: [{ heading: 'Where we are', lines: ['payments-api is ready'] }],
      },
    ];

    expect(reportMarkdownOf({ report: reportOf({ sectionsJson: JSON.stringify(sections) }) })).toBe(
      [
        '## Summary',
        'Harborline moves the cutover.',
        '## Decisions',
        '- Cut over on Thursday (Mara Acme)',
        '## Open questions',
        '- Who signs off?',
        '## Client update',
        '**Where we are**\n- payments-api is ready',
      ].join('\n\n') + '\n',
    );
  });

  it('reads a legacy report from its summary, decisions and actions', () => {
    expect(reportMarkdownOf({ report: reportOf({ sectionsJson: '' }) })).toBe(
      [
        'Harborline moves the cutover.',
        '## Decisions',
        '- Cut over on Thursday',
        '## Actions',
        '- Confirm ledger-core numbers (Dov Cascadia)',
      ].join('\n\n') + '\n',
    );
  });
});
