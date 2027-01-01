import { projectAtFolder } from '../../../terminal/projectAtFolder';
import type { AppStore } from '../../../../store/store';
import type { WriterWait } from '../../../../store/slices/turn/state';

type Params = {
  readonly state: Pick<AppStore, 'projects'>;
  readonly wait: Pick<WriterWait, 'blockedPath'>;
};

export const waitedFolderNameOf = ({ state, wait }: Params): string | null =>
  projectAtFolder({
    projects: state.projects.filter((project) => project.kind === 'folder'),
    folder: wait.blockedPath,
  })?.name ?? null;
