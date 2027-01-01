import { providerFlags } from '@goodboy/core/providers';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../../../store';
import { isGitProject } from '../../../../../../shared/lib/isGitProject';
import { McpRepoBand } from './McpRepoBand';

type Props = {
  readonly providerId: ProviderId;
  readonly workspaceId: WorkspaceId | null;
};

export const McpGroup = ({ providerId, workspaceId }: Props) => {
  const repos = useAppStore(
    useShallow((state) =>
      state.projects.filter(
        (project) =>
          project.workspaceId === workspaceId &&
          isGitProject({ project, probe: state.folderGit[project.id] }) &&
          project.disconnectedAt === undefined,
      ),
    ),
  );
  const { isMcpPerRepo, mcpCliName } = providerFlags({ id: providerId });
  if (!isMcpPerRepo) {
    return (
      <McpRepoBand
        providerId={providerId}
        label={`MCP servers in ${mcpCliName ?? 'this provider'}`}
        repoPath=""
      />
    );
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
