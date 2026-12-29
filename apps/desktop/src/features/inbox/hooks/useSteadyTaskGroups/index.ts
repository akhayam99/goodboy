import { useRef } from 'react';
import { heldTaskGroupsOf } from '../../heldTaskGroupsOf';
import type { TaskGroup } from '../../taskGroups';

type Params = {
  readonly groups: ReadonlyArray<TaskGroup>;
  readonly viewKey: string;
  readonly isHeld: boolean;
};

type Places = {
  readonly viewKey: string;
  readonly groups: ReadonlyArray<TaskGroup>;
};

export const useSteadyTaskGroups = ({
  groups,
  viewKey,
  isHeld,
}: Params): ReadonlyArray<TaskGroup> => {
  const placesRef = useRef<Places>({ viewKey, groups });
  if (!isHeld || placesRef.current.viewKey !== viewKey) {
    placesRef.current = { viewKey, groups };
    return groups;
  }
  const { shown, held } = heldTaskGroupsOf({ groups, held: placesRef.current.groups });
  placesRef.current = { viewKey, groups: held };
  return shown;
};
