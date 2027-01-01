import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
};

export const isMemoryShortenedSince = ({ events }: Params): boolean | null => {
  let hasEnded = false;
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (event?.kind === 'decision_note' && event.memory === 'shortened') {
      return true;
    }
    if (event?.kind === 'done') {
      hasEnded = true;
      continue;
    }
    if (event?.kind !== 'user_text') {
      continue;
    }
    if (hasEnded && event.deliveredBy === 'auto') {
      return false;
    }
    hasEnded = false;
  }
  return null;
};
