import type { MountId } from '@goodboy/types';
import type { SetFn } from '../../slice-types';
import type { RestoredFile } from './state';

type Params = {
  readonly set: SetFn;
  readonly mountId: MountId;
  readonly path: string;
  readonly restored: RestoredFile | null;
};

export const noteRestored = ({ set, mountId, path, restored }: Params): void =>
  set((state) => ({
    mountRestoredFiles: {
      ...state.mountRestoredFiles,
      [mountId]: [
        ...(state.mountRestoredFiles[mountId] ?? []).filter((file) => file.path !== path),
        ...(restored === null ? [] : [restored]),
      ],
    },
  }));
