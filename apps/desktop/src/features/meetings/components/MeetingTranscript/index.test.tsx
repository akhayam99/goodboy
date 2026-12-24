// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type Meeting, type MeetingId, type MeetingTranscriptLine } from '@goodboy/types';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { MeetingTranscript } from '.';

const MINUTE_MS = 60_000;
const START = new Date(2026, 11, 10, 12, 5).getTime();

const MEETING: Meeting = {
  id: brandId<MeetingId>({ value: 'm-harborline' }),
  sourceId: null,
  eventUid: 'adhoc:discord:1:1',
  occurrenceDate: START,
  titleSnapshot: 'Discord call',
  startAt: START,
  endAt: START + 40 * MINUTE_MS,
  createdAt: 1,
  updatedAt: 1,
};

const lineOf = (id: string, startMs: number, text: string): MeetingTranscriptLine => ({
  id,
  channel: 'call',
  startMs,
  endMs: startMs + 1_000,
  text,
  speakerKey: null,
});

afterEach(cleanup);

describe('a transcript made of two calls', () => {
  it('shows each time range and the gap between them', () => {
    render(
      <MeetingTranscript
        meeting={MEETING}
        lines={[lineOf('a', 0, 'Ship it'), lineOf('b', 25 * MINUTE_MS, 'Back again')]}
        speakers={[]}
        captures={[
          { startedAt: START, endedAt: START + 20 * MINUTE_MS },
          { startedAt: START + 24 * MINUTE_MS, endedAt: START + 40 * MINUTE_MS },
        ]}
        invitees={[]}
        isTranscribing={false}
      />,
    );

    screen.getByText(
      `${formatClock({ at: START })} to ${formatClock({ at: START + 20 * MINUTE_MS })}`,
    );
    screen.getByText(
      `${formatClock({ at: START + 24 * MINUTE_MS })} to ${formatClock({ at: START + 40 * MINUTE_MS })}`,
    );
    screen.getByText('4m with no recording');
    screen.getByText('25:00');
  });

  it('draws one plain list when only one call was recorded', () => {
    const { container } = render(
      <MeetingTranscript
        meeting={MEETING}
        lines={[lineOf('a', 0, 'Ship it')]}
        speakers={[]}
        captures={[{ startedAt: START, endedAt: START + 20 * MINUTE_MS }]}
        invitees={[]}
        isTranscribing={false}
      />,
    );

    expect(container.querySelector('[data-transcript-run]')).toBeNull();
  });
});

describe('finding in a transcript', () => {
  const TWO_CALLS = {
    lines: [
      lineOf('a', 0, 'Ship notify-relay on Friday'),
      lineOf('b', 1_000, 'Harborline needs the ledger-core numbers'),
      lineOf('c', 25 * MINUTE_MS, 'Friday works for Northwind'),
    ],
    captures: [
      { startedAt: START, endedAt: START + 20 * MINUTE_MS },
      { startedAt: START + 24 * MINUTE_MS, endedAt: START + 40 * MINUTE_MS },
    ],
  };

  it('keeps only the lines that match, across every call', () => {
    render(
      <MeetingTranscript
        meeting={MEETING}
        lines={TWO_CALLS.lines}
        speakers={[]}
        captures={TWO_CALLS.captures}
        invitees={[]}
        isTranscribing={false}
      />,
    );

    fireEvent.change(screen.getByRole('searchbox', { name: 'Find in the transcript' }), {
      target: { value: 'friday' },
    });

    screen.getByText('Ship notify-relay on Friday');
    screen.getByText('Friday works for Northwind');
    expect(screen.queryByText('Harborline needs the ledger-core numbers')).toBeNull();
  });

  it('says so when no line matches, and brings every line back when cleared', () => {
    render(
      <MeetingTranscript
        meeting={MEETING}
        lines={TWO_CALLS.lines}
        speakers={[]}
        captures={[{ startedAt: START, endedAt: START + 40 * MINUTE_MS }]}
        invitees={[]}
        isTranscribing={false}
      />,
    );
    const field = screen.getByRole('searchbox', { name: 'Find in the transcript' });

    fireEvent.change(field, { target: { value: 'payments-api' } });

    screen.getByText('No line says "payments-api".');
    expect(screen.queryByText('Ship notify-relay on Friday')).toBeNull();
    fireEvent.change(field, { target: { value: '' } });
    screen.getByText('Ship notify-relay on Friday');
    screen.getByText('Harborline needs the ledger-core numbers');
  });

  it('writes one speaker for a run of lines and leaves each turn to be drawn lazily', () => {
    const { container } = render(
      <MeetingTranscript
        meeting={MEETING}
        lines={TWO_CALLS.lines.slice(0, 2)}
        speakers={[]}
        captures={[{ startedAt: START, endedAt: START + 20 * MINUTE_MS }]}
        invitees={[]}
        isTranscribing={false}
      />,
    );

    expect(screen.getAllByText('Call')).toHaveLength(1);
    expect(container.querySelectorAll('[data-transcript-turn]')).toHaveLength(1);
  });
});
