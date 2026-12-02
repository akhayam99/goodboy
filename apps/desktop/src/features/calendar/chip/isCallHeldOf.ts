import type { CallPresenceFamily } from '@goodboy/types';

type Params = {
  readonly families: ReadonlyArray<CallPresenceFamily>;
};

export const isCallHeldOf = ({ families }: Params): boolean =>
  families.some((family) => family.canEndByPresence && family.phase === 'present');
