// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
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
      />,
    );

    expect(
      screen.getByText(
        `${formatClock({ at: START })} to ${formatClock({ at: START + 20 * MINUTE_MS })}`,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        `${formatClock({ at: START + 24 * MINUTE_MS })} to ${formatClock({ at: START + 40 * MINUTE_MS })}`,
      ),
    ).toBeTruthy();
    expect(screen.getByText('4m with no recording')).toBeTruthy();
    expect(screen.getByText('25:00')).toBeTruthy();
  });

  it('draws one plain list when only one call was recorded', () => {
    const { container } = render(
      <MeetingTranscript
        meeting={MEETING}
        lines={[lineOf('a', 0, 'Ship it')]}
        speakers={[]}
        captures={[{ startedAt: START, endedAt: START + 20 * MINUTE_MS }]}
        invitees={[]}
      />,
    );

    expect(container.querySelector('[data-transcript-run]')).toBeNull();
  });
});
