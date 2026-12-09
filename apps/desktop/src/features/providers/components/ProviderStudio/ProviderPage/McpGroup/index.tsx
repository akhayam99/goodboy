import type { WorkspaceId } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../../../store';
import type { McpProviderId } from './McpProviderId';
import { McpRepoBand } from './McpRepoBand';

type Props = {
  readonly providerId: McpProviderId;
  readonly workspaceId: WorkspaceId | null;
};

export const McpGroup = ({ providerId, workspaceId }: Props) => {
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
  if (providerId === 'codex') {
    return <McpRepoBand providerId="codex" label="MCP servers in Codex" repoPath="" />;
  }
  if (repos.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-section">
      {repos.map((repo) => (
        <McpRepoBand
          key={repo.id}
          providerId={providerId}
          label={`MCP servers in ${repo.name}`}
          repoPath={repo.rootPath}
        />
      ))}
    </div>
  );
};
