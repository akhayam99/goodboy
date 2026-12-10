import type { MeetingTranscriptLine } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { transcriptRunsOf } from './transcriptRunsOf';

const MINUTE_MS = 60_000;

const lineOf = (id: string, startMs: number): MeetingTranscriptLine => ({
  id,
  channel: 'call',
  startMs,
  endMs: startMs + 1_000,
  text: id,
  speakerKey: null,
});

describe('transcriptRunsOf', () => {
  it('is empty with no capture', () => {
    expect(transcriptRunsOf({ captures: [], lines: [lineOf('a', 0)] })).toEqual([]);
  });

  it('puts each line in the call that was running and counts the gap between calls', () => {
    const runs = transcriptRunsOf({
      captures: [
        { startedAt: 1_000_000, endedAt: 1_000_000 + 20 * MINUTE_MS },
        { startedAt: 1_000_000 + 24 * MINUTE_MS, endedAt: 1_000_000 + 40 * MINUTE_MS },
      ],
      lines: [lineOf('a', 0), lineOf('b', 19 * MINUTE_MS), lineOf('c', 25 * MINUTE_MS)],
    });

    expect(runs.map((run) => run.lines.map((line) => line.id))).toEqual([['a', 'b'], ['c']]);
    expect(runs.map((run) => run.gapBeforeMs)).toEqual([null, 4 * MINUTE_MS]);
  });

  it('shows no gap while the earlier call has no end yet', () => {
    const runs = transcriptRunsOf({
      captures: [
        { startedAt: 0, endedAt: null },
        { startedAt: 10 * MINUTE_MS, endedAt: null },
      ],
      lines: [],
    });

    expect(runs.map((run) => run.gapBeforeMs)).toEqual([null, null]);
  });
});
