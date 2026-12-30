import type { IntegrationBinding } from '@goodboy/types';
import type { TaskHost } from './trackerCreateTypes';

type Params = {
  readonly integrations: ReadonlyArray<IntegrationBinding>;
  readonly isGithubConnected: boolean;
};

type BindingParams = { readonly binding: IntegrationBinding };

const ORDER = ['linear', 'jira', 'gitlab', 'github'] as const;

const GITHUB: TaskHost = {
  id: 'github',
  projectId: null,
  webUrl: 'https://github.com',
  usualPlaceId: null,
};

const taskHostOf = ({ binding }: BindingParams): TaskHost | null => {
  const { projectId } = binding;
  switch (binding.provider) {
    case 'linear':
      return { id: 'linear', projectId, webUrl: 'https://linear.app', usualPlaceId: null };
    case 'jira':
      return {
        id: 'jira',
        projectId,
        webUrl: binding.config.siteUrl.replace(/\/$/, ''),
        usualPlaceId: binding.config.projectKey === '' ? null : binding.config.projectKey,
      };
    case 'gitlab':
      return {
        id: 'gitlab',
        projectId,
        webUrl: binding.config.host.replace(/\/$/, ''),
        usualPlaceId: null,
      };
    case 'github':
    case 'bitbucket':
    case 'sentry':
    case 'slack':
      return null;
    default: {
      const unreachable: never = binding;
      return unreachable;
    }
  }
};

export const taskHostsOf = ({
  integrations,
  isGithubConnected,
}: Params): ReadonlyArray<TaskHost> => {
  const bound = [...integrations]
    .sort((left, right) => Number(left.projectId !== null) - Number(right.projectId !== null))
    .map((binding) => taskHostOf({ binding }))
    .filter((host) => host !== null);
  const all = isGithubConnected ? [...bound, GITHUB] : bound;
  return ORDER.map((id) => all.find((host) => host.id === id)).filter((host) => host !== undefined);
};
