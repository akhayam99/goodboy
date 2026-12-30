import type { WorkspaceId } from '@goodboy/types';
import { rememberContainer } from '../../../../../../features/tracker-create/remembered/rememberContainer';
import { taskBindingOf } from '../../../../../../features/tracker-create/testing/taskBindingOf';
import type { TaskSource } from '../../../../../../features/tracker-create/trackerCreateTypes';
import { useAppStore } from '../../../../../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly source: Pick<TaskSource, 'kind' | 'permalink'>;
  readonly hasManyHosts?: boolean;
};

export const seedReaderTasks = ({ workspaceId, source, hasManyHosts = false }: Params): void => {
  rememberContainer({
    source: { workspaceId, ...source },
    container: { hostId: 'linear', placeId: 'team-ledger' },
  });
  useAppStore.setState((state) => ({
    githubStatus: null,
    githubWorkspaceStatus: { ...state.githubWorkspaceStatus, [workspaceId]: null },
    workspaceIntegrations: {
      ...state.workspaceIntegrations,
      [workspaceId]: [
        ...(state.workspaceIntegrations[workspaceId] ?? []).filter(
          ({ provider }) => provider === 'slack',
        ),
        taskBindingOf({ provider: 'linear', workspaceId }),
        ...(hasManyHosts
          ? [
              taskBindingOf({ provider: 'jira', workspaceId }),
              taskBindingOf({ provider: 'gitlab', workspaceId }),
            ]
          : []),
      ],
    },
  }));
};
