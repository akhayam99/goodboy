import type { CallPresenceSnapshot } from '@goodboy/types';

type Params = {
  readonly held: CallPresenceSnapshot | null;
  readonly incoming: CallPresenceSnapshot;
};

export const keepNewerPresence = ({ held, incoming }: Params): CallPresenceSnapshot => {
  if (held === null || incoming.revision > held.revision) {
    return incoming;
  }
  return held;
};
