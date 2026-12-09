import type { WorkspaceId } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../../../store';
import { McpRepoBand } from './McpRepoBand';

type Props = {
  readonly workspaceId: WorkspaceId | null;
};

export const McpGroup = ({ workspaceId }: Props) => {
  const repos = useAppStore(
    useShallow((state) =>
      state.projects.filter(
        (project) =>
          project.workspaceId === workspaceId &&
          project.kind === 'repo' &&
          project.disconnectedAt === undefined,
      ),
    ),
  );
  if (repos.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-section">
      {repos.map((repo) => (
        <McpRepoBand key={repo.id} name={repo.name} repoPath={repo.rootPath} />
      ))}
    </div>
  );
};
