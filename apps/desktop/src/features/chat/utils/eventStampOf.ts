import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly event: TurnEvent;
  readonly counts: Map<string, number>;
};

export const eventStampOf = ({ event, counts }: Params): string => {
  const base = `${event.runId}:${event.at}`;
  const identity = `${event.kind}:${base}`;
  const seen = counts.get(identity) ?? 0;
  counts.set(identity, seen + 1);
  return seen === 0 ? base : `${base}:${seen}`;
};
