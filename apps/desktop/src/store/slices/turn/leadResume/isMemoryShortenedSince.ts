import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
};

export const isMemoryShortenedSince = ({ events }: Params): boolean | null => {
  let end: 'none' | 'ok' | 'failed' = 'none';
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (event?.kind === 'decision_note' && event.memory === 'shortened') {
      return true;
    }
    if (end === 'none' && event?.kind === 'error') {
      end = 'failed';
    }
    if (end === 'none' && (event?.kind === 'done' || event?.kind === 'usage')) {
      end = 'ok';
    }
    if (event?.kind !== 'user_text') {
      continue;
    }
    if (end === 'ok' && event.deliveredBy === 'auto') {
      return false;
    }
    end = 'none';
  }
  return null;
};
