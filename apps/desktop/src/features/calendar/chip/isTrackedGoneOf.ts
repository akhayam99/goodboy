import type { CallPresenceFamily } from '@goodboy/types';
import type { TrackedFamily } from './leaveOf';

type Params = {
  readonly families: ReadonlyArray<CallPresenceFamily>;
  readonly tracked: TrackedFamily;
};

export const isTrackedGoneOf = ({ families, tracked }: Params): boolean =>
  families.find((family) => family.family === tracked.family)?.phase !== 'present';
