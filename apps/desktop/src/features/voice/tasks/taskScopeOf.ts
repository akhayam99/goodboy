import type { IntegrationBinding, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { wordsOf } from '../../commands/resolve/wordsOf';
import { indexLinkedSessions } from '../../inbox/attachLinkedSession';
import { INBOX_PROVIDERS } from '../../inbox/types';
import { connectedToolsOf } from '../../integrations/connectedToolsOf';
import { isStemIn } from './isStemIn';
import type { TaskScope } from './types';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
  readonly project: ReadonlyArray<string>;
};

type BindingParams<Provider extends IntegrationBinding['provider']> = {
  readonly bindings: ReadonlyArray<IntegrationBinding>;
  readonly provider: Provider;
};

const bindingOf = <Provider extends IntegrationBinding['provider']>({
  bindings,
  provider,
}: BindingParams<Provider>) =>
  bindings.find(
    (binding): binding is Extract<IntegrationBinding, { readonly provider: Provider }> =>
      binding.provider === provider,
  ) ?? null;

export const taskScopeOf = ({ state, workspaceId, project }: Params): TaskScope => {
  const bindings = state.workspaceIntegrations[workspaceId] ?? [];
  const githubStatuses = [state.githubWorkspaceStatus[workspaceId], state.githubStatus];
  const tools = connectedToolsOf({ integrations: bindings, githubStatuses });
  const isGithubUnread = githubStatuses.every((status) => status === null || status === undefined);
  const allProjects = state.projects.filter(
    (candidate) => candidate.workspaceId === workspaceId && candidate.disconnectedAt == null,
  );
  const named = allProjects.filter(({ name }) => {
    const words = wordsOf({ text: name });
    return project.length > 0 && project.every((stem) => isStemIn({ stem, words }));
  });
  const projects = named.length > 0 ? named : allProjects;
  const links = state.projectSentryLinks[workspaceId] ?? [];
  const sentry = bindingOf({ bindings, provider: 'sentry' });
  const linkedSlugs = links
    .filter((link) => projects.some(({ id }) => id === link.projectId))
    .map((link) => link.sentryProject);
  const isNarrowed = named.length > 0 && linkedSlugs.length > 0;
  return {
    workspaceId,
    connected: INBOX_PROVIDERS.filter(
      (provider) => tools[provider] || (provider === 'github' && isGithubUnread),
    ),
    projects,
    allProjects,
    links,
    gitlabHost: bindingOf({ bindings, provider: 'gitlab' })?.config.host ?? null,
    jira: bindingOf({ bindings, provider: 'jira' })?.config ?? null,
    bitbucket: bindingOf({ bindings, provider: 'bitbucket' })?.config ?? null,
    hasNamedProject: named.length > 0,
    hasUnreadLinks: state.projectSentryLinks[workspaceId] === undefined,
    sentryProjects: [
      ...new Set([
        ...(sentry === null || isNarrowed ? [] : [sentry.config.project]),
        ...linkedSlugs,
      ]),
    ],
    linked: indexLinkedSessions({
      sessionIds: state.sessions
        .filter((session) => session.workspaceId === workspaceId)
        .map((session) => session.id),
      sessionExternalTasks: Object.fromEntries(
        Object.entries(state.sessionExternalTasks).map(([id, tasks]) => [id, tasks ?? []]),
      ),
    }),
  };
};
