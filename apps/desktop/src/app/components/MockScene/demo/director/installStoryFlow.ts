import type { DirectorStore } from './directorTypes';
import { installStoryRun } from './installStoryRun';
import { installStoryStart } from './installStoryStart';

type Params = {
  readonly store: DirectorStore;
};

export const installStoryFlow = ({ store }: Params): void => {
  installStoryStart({ store });
  installStoryRun({ store });
};
