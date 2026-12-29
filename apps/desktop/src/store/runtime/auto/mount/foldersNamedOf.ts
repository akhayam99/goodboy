import type { ProjectId, SessionMountView } from '@goodboy/types';
import { isOnNamedBranch } from './isOnNamedBranch';

type Params = {
  readonly views: ReadonlyArray<SessionMountView>;
  readonly projectId: ProjectId;
  readonly branch: string;
  readonly isNameExact: boolean;
};

export const foldersNamedOf = ({
  views,
  projectId,
  branch,
  isNameExact,
}: Params): ReadonlyArray<SessionMountView> => {
  const ofProject = views.filter((view) => view.projectId === projectId);
  const exact = ofProject.filter((view) => view.branch === branch);
  if (isNameExact) {
    return exact;
  }
  const alike = ofProject.filter(
    (view) => view.branch !== branch && isOnNamedBranch({ current: view.branch, named: branch }),
  );
  return [...exact, ...alike];
};
