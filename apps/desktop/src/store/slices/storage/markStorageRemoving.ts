import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly path: string;
};

export const markStorageRemoving = ({ set, path }: Params): void => {
  set((state) => ({ storageRemovingPaths: { ...state.storageRemovingPaths, [path]: true } }));
};
