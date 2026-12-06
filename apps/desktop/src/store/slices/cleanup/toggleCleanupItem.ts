import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly id: string;
};

export const toggleCleanupItem = ({ set, get }: SliceDeps) => {
  return ({ id }: Params): void => {
    const unticked = get().cleanupUnticked;
    if (unticked[id] === true) {
      set({
        cleanupUnticked: Object.fromEntries(
          Object.entries(unticked).filter(([candidate]) => candidate !== id),
        ),
      });
      return;
    }
    set({ cleanupUnticked: { ...unticked, [id]: true } });
  };
};
