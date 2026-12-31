import type { BrowserStep } from '@goodboy/types';

type Params = {
  readonly steps: ReadonlyArray<BrowserStep>;
};

type Span = Readonly<{
  from: number;
  to: number;
}>;

const SECOND = 1000;
const MINUTE = 60 * SECOND;

export const stepsSpanTextOf = ({ steps }: Params): string => {
  const spans = new Map<string | null, Span>();
  for (const { runId, startedAt, at } of steps) {
    const known = spans.get(runId);
    spans.set(runId, {
      from: Math.min(known?.from ?? startedAt, startedAt),
      to: Math.max(known?.to ?? at, at),
    });
  }
  const total = [...spans.values()].reduce((sum, { from, to }) => sum + to - from, 0);
  if (total < MINUTE - SECOND / 2) {
    return `${Math.max(1, Math.round(total / SECOND))} s`;
  }
  const minutes = Math.round(total / MINUTE);
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest === 0 ? '' : ` ${rest} min`}`;
};
