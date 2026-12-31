import type { FolderGitProbe, Project } from '@goodboy/types';
import type { FolderGitChoice } from './state';

type Params = Readonly<{
  probe: FolderGitProbe;
}>;

export type StartingPlace = Readonly<{
  kind: Project['kind'];
  gitChoice: FolderGitChoice | null;
}>;

export const startingPlaceOf = ({ probe }: Params): StartingPlace => {
  switch (probe.state) {
    case 'none':
    case 'above':
      return { kind: 'folder', gitChoice: null };
    case 'empty':
      return { kind: 'folder', gitChoice: 'in-place' };
    case 'tracked':
      return probe.hasRemoteBranch
        ? { kind: 'repo', gitChoice: null }
        : { kind: 'folder', gitChoice: 'in-place' };
    default: {
      const unreachable: never = probe.state;
      return unreachable;
    }
  }
};
