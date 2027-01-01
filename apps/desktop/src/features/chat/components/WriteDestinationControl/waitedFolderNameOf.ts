import { isSamePlace } from '../../../../shared/utils/nativePath/isSamePlace';
import type { AppStore } from '../../../../store/store';
import type { WriterWait } from '../../../../store/slices/turn/state';

type Params = {
  readonly state: Pick<AppStore, 'projects'>;
  readonly wait: Pick<WriterWait, 'blockedPath'>;
};

export const waitedFolderNameOf = ({ state, wait }: Params): string | null =>
  state.projects.find(
    (project) =>
      project.kind === 'folder' && isSamePlace({ path: project.rootPath, other: wait.blockedPath }),
  )?.name ?? null;
