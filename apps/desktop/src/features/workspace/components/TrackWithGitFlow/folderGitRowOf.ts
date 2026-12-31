import type { FolderGitProbe, FolderPurpose, Project } from '@goodboy/types';
import type {
  FolderGitChoice,
  FolderGitNotice,
} from '../../../../store/slices/folder-purpose/state';

export type FolderGitRow = 'hidden' | 'no-git' | 'no-commits' | 'in-place' | 'inside' | 'local';

type Params = {
  readonly project: Project;
  readonly purpose: FolderPurpose | null;
  readonly probe: FolderGitProbe | null;
  readonly choice: FolderGitChoice | null;
  readonly notice: FolderGitNotice | null;
  readonly isFirstLap: boolean;
};

export const folderGitRowOf = ({
  project,
  purpose,
  probe,
  choice,
  notice,
  isFirstLap,
}: Params): FolderGitRow => {
  if (project.disconnectedAt != null || probe === null) {
    return 'hidden';
  }
  if (project.kind === 'repo') {
    return isFirstLap || probe.state !== 'tracked' || probe.hasRemoteBranch ? 'hidden' : 'local';
  }
  if (probe.state === 'above') {
    const isQuiet = purpose === 'documents' && notice === null;
    return !isQuiet && (choice === 'in-place' || notice !== null) ? 'inside' : 'hidden';
  }
  if (purpose === 'documents') {
    return 'hidden';
  }
  if (probe.state === 'tracked') {
    return 'in-place';
  }
  return probe.state === 'empty' ? 'no-commits' : 'no-git';
};
