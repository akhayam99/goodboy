import { useMemo } from 'react';
import type { IntegrationBinding, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { isGithubConnected } from '../../../integrations/github/isGithubConnected';
import { useGithubConnection } from '../../../integrations/github/useGithubConnection';
import { taskHostsOf } from '../../taskHostsOf';
import type { TaskHost } from '../../trackerCreateTypes';
import { useKeyedRead } from '../../../../shared/hooks/useKeyedRead';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type Hosts = {
  readonly hosts: ReadonlyArray<TaskHost>;
  readonly isRead: boolean;
  readonly isFailed: boolean;
  readonly retry: () => void;
};

const NO_BINDINGS: ReadonlyArray<IntegrationBinding> = [];

export const useTaskHosts = ({ workspaceId }: Params): Hosts => {
  const integrations = useAppStore((state) => state.workspaceIntegrations[workspaceId]);
  const globalGithub = useAppStore((state) => state.githubStatus);
  const github = useGithubConnection({ workspaceId });
  const hasBindings = integrations !== undefined;
  const loadIntegrations = useAppStore((state) => state.loadIntegrations);
  const hasGithub = isGithubConnected({ statuses: [github.status, globalGithub] });

  const bindings = useKeyedRead({
    key: hasBindings ? null : workspaceId,
    run: () => loadIntegrations(workspaceId),
  });

  const hosts = useMemo(
    () => taskHostsOf({ integrations: integrations ?? NO_BINDINGS, isGithubConnected: hasGithub }),
    [integrations, hasGithub],
  );
  return {
    hosts,
    isRead: hasBindings && github.isResolved,
    isFailed: bindings.status === 'failed',
    retry: bindings.retry,
  };
};
