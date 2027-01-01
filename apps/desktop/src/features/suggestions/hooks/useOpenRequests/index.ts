import { useShallow } from 'zustand/react/shallow';
import type { MountId, SessionProjectMount } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { isOpenRequest } from '../../../../store/slices/project-mounts/mountRowModel';
import { branchRequestOf } from '../../../../store/slices/project-mounts/workRecord/branchRequestOf';

type Params = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
};

export const useOpenRequests = ({ mounts }: Params): ReadonlyArray<MountId> =>
  useAppStore(
    useShallow((state) =>
      mounts
        .filter(({ mountId, branch }) =>
          isOpenRequest({ request: branchRequestOf({ state, view: { id: mountId, branch } }) }),
        )
        .map((mount) => mount.mountId),
    ),
  );
