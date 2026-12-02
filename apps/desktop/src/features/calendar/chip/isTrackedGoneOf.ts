import type { CallPresenceFamily } from '@goodboy/types';
import type { TrackedFamily } from './leaveOf';

type Params = {
  readonly families: ReadonlyArray<CallPresenceFamily>;
  readonly tracked: TrackedFamily;
  readonly isWatching: boolean;
};

export const isTrackedGoneOf = ({ families, tracked, isWatching }: Params): boolean =>
  isWatching && families.find((family) => family.family === tracked.family)?.phase !== 'present';
