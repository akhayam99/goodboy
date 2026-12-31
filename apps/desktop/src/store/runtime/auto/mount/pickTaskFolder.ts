import {
  isAutoWriterRole,
  mountRefusalOf,
  pickAutoMount,
  type AutoDelegationRole,
  type MountPickOutcome,
  type PickableMount,
} from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import type { AutoPorts } from '../ports';
import { isPlaceMount } from './isPlaceMount';

type Params = Readonly<{
  ports: Pick<AutoPorts, 'readTaskPlaces'>;
  sessionId: SessionId;
  role: AutoDelegationRole;
  task: string;
  mounts: ReadonlyArray<PickableMount>;
}>;

export const pickTaskFolder = ({
  ports,
  sessionId,
  role,
  task,
  mounts,
}: Params): MountPickOutcome | null => {
  const places = mounts.filter((mount) => isPlaceMount({ mount }));
  if (places.length === 0) {
    return null;
  }
  const found = ports.readTaskPlaces({ sessionId, text: task });
  if (found.isRepositoryNamed) {
    return null;
  }
  const named = places.filter((place) => found.namedPlaceIds.includes(place.id));
  const all = found.hasRepositories ? [] : places;
  const candidates = named.length > 0 ? named : all;
  const present = candidates.filter((place) => place.diskState !== 'missing');
  const [first] = present.length > 0 ? present : candidates;
  if (first === undefined) {
    return null;
  }
  if (candidates.length > 1 && isAutoWriterRole({ role })) {
    return mountRefusalOf({
      code: 'mount_ambiguous',
      message: `A ${role} works in one folder and more than one folder fits, so name the one it works in. If the request does not say which, ask the user.`,
      mounts,
    });
  }
  return pickAutoMount({ role, requested: first.id, mounts, primaryMountId: null });
};
