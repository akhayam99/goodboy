import type { FolderGitProbe, Project } from '@goodboy/types';
import type { FolderGitChoice } from './state';

type Params = Readonly<{
  probe: FolderGitProbe;
}>;

type StartingPlace = Readonly<{
  kind: Project['kind'];
  gitChoice: FolderGitChoice | null;
}>;

export const startingPlaceOf = ({ probe }: Params): StartingPlace => {
  throw new Error('not built yet', { cause: { probe } });
};
