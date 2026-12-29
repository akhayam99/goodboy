import type { InboxProvider } from '../../../inbox/types';
import { timeLimitOf } from '../timeLimitOf';
import { trackerFailureOf } from '../trackerFailureOf';
import type { HostParams, HostRead, TrackerFailure } from '../types';
import { withDeadline } from '../withDeadline';
import { bitbucketTasksOf } from './bitbucketTasksOf';
import { githubTasksOf } from './githubTasksOf';
import { gitlabTasksOf } from './gitlabTasksOf';
import { jiraTasksOf } from './jiraTasksOf';
import { linearTasksOf } from './linearTasksOf';
import { sentryTasksOf } from './sentryTasksOf';

type ReadParams = HostParams & {
  readonly provider: InboxProvider;
};

type Params = Omit<ReadParams, 'timeUp'>;

type HostAnswer =
  | { readonly isOk: true; readonly read: HostRead }
  | { readonly isOk: false; readonly failure: TrackerFailure };

const PLACES_LIMIT_MS = 5500;

const hostReadOf = ({ provider, ...params }: ReadParams): Promise<HostRead> => {
  switch (provider) {
    case 'github':
      return githubTasksOf(params);
    case 'gitlab':
      return gitlabTasksOf(params);
    case 'linear':
      return linearTasksOf(params);
    case 'jira':
      return jiraTasksOf(params);
    case 'sentry':
      return sentryTasksOf(params);
    case 'bitbucket':
      return bitbucketTasksOf(params);
    default: {
      const exhaustive: never = provider;
      return exhaustive;
    }
  }
};

export const askHost = async ({ provider, ...host }: Params): Promise<HostAnswer> => {
  const { timeUp, clear } = timeLimitOf({ limitMs: PLACES_LIMIT_MS });
  try {
    const read = await withDeadline({ read: hostReadOf({ provider, ...host, timeUp }) });
    return { isOk: true, read };
  } catch (error) {
    return {
      isOk: false,
      failure: trackerFailureOf({ error }),
    };
  } finally {
    clear();
  }
};
