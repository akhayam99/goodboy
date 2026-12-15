import type { AppStore } from '../../../../store/store';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const projectEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.projects
    .filter((project) => project.disconnectedAt == null)
    .map((project): IndexEntry => ({
      value: project.id,
      label: project.name,
      secondary: [project.rootPath.split('/').at(-1) ?? '', project.description ?? ''].filter(
        (text) => text.length > 0,
      ),
      detail: project.kind === 'repo' ? 'Repository' : 'Folder',
      sessionId: null,
      projectId: project.id,
      activityAt: activityOf({ iso: project.updatedAt }),
    }));
