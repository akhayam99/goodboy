// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type MeetingId, type MeetingReport, type MeetingReportId } from '@goodboy/types';
import type { PrepareReportView } from '../../hooks/usePrepareReport';
import { ReportMeta } from '.';

afterEach(cleanup);

const MEETING = brandId<MeetingId>({ value: 'meeting-harborline' });

const REPORT: MeetingReport = {
  id: brandId<MeetingReportId>({ value: 'report-1' }),
  meetingId: MEETING,
  provider: 'anthropic',
  model: 'sonnet',
  wordsSent: 120,
  summary: 'Harborline moves the cutover to Thursday.',
  decisionsJson: '[]',
  actionsJson: '[]',
  ask: 'A short update for the client',
  sectionsJson: JSON.stringify([{ kind: 'summary', text: 'Harborline moves the cutover.' }]),
  createdAt: 1,
  updatedAt: 2,
};

const ROUTE = { provider: 'anthropic', model: 'sonnet', effort: 'medium' } as const;

type ViewParams = {
  readonly canUndo: boolean;
  readonly undo: () => Promise<void>;
};

const viewOf = ({ canUndo, undo }: ViewParams): PrepareReportView => ({
  effective: ROUTE,
  suggestion: ROUTE,
  isPinned: false,
  connectedProviders: ['anthropic'],
  words: 120,
  hasReport: true,
  isBusy: false,
  canUndo,
  problem: null,
  hasWriteFailed: false,
  pick: () => undefined,
  prepare: async () => true,
  retry: async () => true,
  stop: async () => undefined,
  undo,
});

describe('the meta row of a report', () => {
  it('says who made it and what was asked, in one row', () => {
    render(
      <ReportMeta
        report={REPORT}
        prepare={viewOf({ canUndo: false, undo: async () => undefined })}
        isAsking={false}
        onWriteAgain={() => undefined}
      />,
    );

    expect(document.querySelector('[data-report-meta]')?.textContent).toContain(
      'You asked: A short update for the client',
    );
    screen.getByRole('button', { name: 'Copy report' });
    screen.getByRole('button', { name: 'Write again' });
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('opens the card on Write again and hides the button while the card is open', () => {
    const onWriteAgain = vi.fn();
    const view = render(
      <ReportMeta
        report={REPORT}
        prepare={viewOf({ canUndo: false, undo: async () => undefined })}
        isAsking={false}
        onWriteAgain={onWriteAgain}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Write again' }));

    expect(onWriteAgain).toHaveBeenCalledTimes(1);
    view.rerender(
      <ReportMeta
        report={REPORT}
        prepare={viewOf({ canUndo: false, undo: async () => undefined })}
        isAsking
        onWriteAgain={onWriteAgain}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Write again' })).toBeNull();
  });

  it('brings the earlier report back with Undo', async () => {
    const undo = vi.fn(async () => undefined);
    render(
      <ReportMeta
        report={REPORT}
        prepare={viewOf({ canUndo: true, undo })}
        isAsking={false}
        onWriteAgain={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(undo).toHaveBeenCalledTimes(1));
  });

  it('reads a legacy report with no question the same way', () => {
    render(
      <ReportMeta
        report={{ ...REPORT, ask: '', sectionsJson: '' }}
        prepare={viewOf({ canUndo: false, undo: async () => undefined })}
        isAsking={false}
        onWriteAgain={() => undefined}
      />,
    );

    expect(document.querySelector('[data-report-meta]')?.textContent).not.toContain('You asked');
    screen.getByRole('button', { name: 'Copy report' });
  });
});
