import type { CallPresenceFamily } from '@goodboy/types';
import type { TrackedFamily } from './leaveOf';

type Params = {
  readonly families: ReadonlyArray<CallPresenceFamily>;
  readonly isLeft: boolean;
};

export const trackedFamilyOf = ({ families, isLeft }: Params): TrackedFamily | null => {
  const measured = families.filter((family) => family.isMeasured);
  const [latest] = isLeft
    ? measured
        .filter((family) => family.phase === 'gone')
        .sort((left, right) => (right.goneAtMs ?? 0) - (left.goneAtMs ?? 0))
    : measured
        .filter((family) => family.phase === 'present')
        .sort((left, right) => right.startedAtMs - left.startedAtMs);
  if (latest === undefined) {
    return null;
  }
  return { family: latest.family, canEnd: latest.canEndByPresence };
};
