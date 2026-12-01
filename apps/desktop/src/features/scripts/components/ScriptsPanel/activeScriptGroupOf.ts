import type { ProjectId } from '@goodboy/types';
import type { SessionScriptGroup } from '../../buildSessionScripts';

type Params = {
  readonly groups: ReadonlyArray<SessionScriptGroup>;
  readonly scopedProjectId: ProjectId | null;
  readonly activeProjectId: ProjectId | null;
};

export const activeScriptGroupOf = ({
  groups,
  scopedProjectId,
  activeProjectId,
}: Params): SessionScriptGroup | null =>
  groups.find((group) => group.projectId === scopedProjectId) ??
  groups.find((group) => group.projectId === activeProjectId) ??
  groups[0] ??
  null;
