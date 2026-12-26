import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
};

export const turnsBeforeRequest = ({ events }: Params): ReadonlyArray<TurnEvent> => {
  let request: string | null = null;
  let end = events.length;
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    const isReply = event?.kind === 'assistant_text' && event.delta.trim() !== '';
    if (isReply && request !== null) {
      break;
    }
    if (event?.kind !== 'user_text') {
      continue;
    }
    if (request !== null && event.text !== request) {
      break;
    }
    request = event.text;
    end = index;
  }
  const sentRunIds = new Set(events.slice(end).map((event) => event.runId));
  return events
    .slice(0, end)
    .filter((event) => event.kind !== 'step_transition' || !sentRunIds.has(event.runId));
};
