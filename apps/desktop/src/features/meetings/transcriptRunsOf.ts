import type { MeetingCaptureSpan, MeetingTranscriptLine } from '@goodboy/types';

export type TranscriptRun = Readonly<{
  startedAt: number;
  endedAt: number | null;
  gapBeforeMs: number | null;
  lines: ReadonlyArray<MeetingTranscriptLine>;
}>;

type Params = {
  readonly captures: ReadonlyArray<MeetingCaptureSpan>;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
};

export const transcriptRunsOf = ({ captures, lines }: Params): ReadonlyArray<TranscriptRun> => {
  const [first] = captures;
  if (first === undefined) {
    return [];
  }
  return captures.map((capture, index) => {
    const previous = captures[index - 1];
    const startOffset = capture.startedAt - first.startedAt;
    const next = captures[index + 1];
    const nextOffset =
      next === undefined ? Number.POSITIVE_INFINITY : next.startedAt - first.startedAt;
    return {
      startedAt: capture.startedAt,
      endedAt: capture.endedAt,
      gapBeforeMs:
        previous?.endedAt === null || previous === undefined
          ? null
          : Math.max(0, capture.startedAt - previous.endedAt),
      lines: lines.filter((line) => line.startMs >= startOffset && line.startMs < nextOffset),
    };
  });
};
