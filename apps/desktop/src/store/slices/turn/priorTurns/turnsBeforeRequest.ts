import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
};

export const turnsBeforeRequest = ({ events }: Params): ReadonlyArray<TurnEvent> => {
  const requestIndex = events.map((event) => event.kind).lastIndexOf('user_text');
  const end = requestIndex === -1 ? events.length : requestIndex;
  const earlier = events.slice(0, end);
  const sentRunIds = new Set(events.slice(end).map((event) => event.runId));
  const hasReplied = earlier.some((event) => event.kind === 'assistant_text');
  return earlier.filter(
    (event) => event.kind !== 'step_transition' || (hasReplied && !sentRunIds.has(event.runId)),
  );
};
