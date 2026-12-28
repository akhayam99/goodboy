import { useEffect, useState } from 'react';
import type { ProjectId } from '@goodboy/types';

export const DONE_SHOWN_MS = 1_800;

type Params = {
  readonly behindIds: ReadonlyArray<ProjectId>;
  readonly isHeld: boolean;
};

export const useHeldProjects = ({ behindIds, isHeld }: Params): ReadonlyArray<ProjectId> => {
  const [heldIds, setHeldIds] = useState(behindIds);
  const added = behindIds.filter((id) => !heldIds.includes(id));
  const shownIds = added.length === 0 ? heldIds : [...heldIds, ...added];
  if (shownIds !== heldIds) {
    setHeldIds(shownIds);
  }
  const doneKey = shownIds.filter((id) => !behindIds.includes(id)).join(',');

  useEffect(() => {
    if (doneKey === '' || isHeld) {
      return;
    }
    const doneIds = doneKey.split(',');
    const timer = window.setTimeout(
      () => setHeldIds((ids) => ids.filter((id) => !doneIds.includes(id))),
      DONE_SHOWN_MS,
    );
    return () => window.clearTimeout(timer);
  }, [doneKey, isHeld]);

  return shownIds;
};
