import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
};

export const turnAskedAtMsOf = ({ events }: Params): number | undefined => {
  let latest: number | undefined;
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (event?.kind !== 'user_text' && event?.kind !== 'operator_text') {
      continue;
    }
    const at = Date.parse(event.at);
    if (Number.isFinite(at) && (latest === undefined || at > latest)) {
      latest = at;
    }
    if (event.kind === 'user_text') {
      return latest;
    }
  }
  return latest;
};
