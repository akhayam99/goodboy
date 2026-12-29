import { isChatProvider, type WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { autoRoutableProviders } from '../../providers/autoRoutableProviders';

type Params = { readonly workspaceId: WorkspaceId };

export const mailCheckProjectsOf = ({ workspaceId }: Params): ReadonlyArray<string> => {
  const { providers, projects } = useAppStore.getState();
  if (!autoRoutableProviders({ providers }).some((id) => isChatProvider(id))) {
    return [];
  }
  return projects
    .filter(
      (project) => project.workspaceId === workspaceId && project.disconnectedAt === undefined,
    )
    .map(({ name }) => name);
};
