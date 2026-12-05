import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
};

export const childEndSlotOf = ({ events }: Params): number | null => {
  let lastDelivery = -1;
  events.forEach((event, index) => {
    if (event.kind === 'user_text' && event.deliveredBy === 'auto') {
      lastDelivery = index;
    }
  });
  if (lastDelivery < 0) {
    return null;
  }
  const next = events.slice(lastDelivery + 1).find((event) => event.kind === 'user_text');
  if (next === undefined) {
    return null;
  }
  const at = Date.parse(next.at);
  return Number.isNaN(at) ? null : at;
};
