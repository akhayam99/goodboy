import type { InboxProvider } from '../../inbox/types';
import {
  lookupIssueByCode,
  type LookupResult,
} from '../../integrations/issueCode/lookupIssueByCode';
import { parseIssueCode } from '../../integrations/issueCode/parseIssueCode';
import { routeIssueCode, type LookupProvider } from '../../integrations/issueCode/routeIssueCode';
import { repoPathsOf } from './hosts/repoPathsOf';
import type { TaskScope, TrackerRead } from './types';
import { withDeadline } from './withDeadline';

type Params = {
  readonly scope: TaskScope;
  readonly code: string;
  readonly wanted: ReadonlyArray<InboxProvider>;
};

type CodeRead = {
  readonly records: LookupResult['hits'][number]['record'][];
  readonly trackers: ReadonlyArray<TrackerRead>;
};

type HostParams = {
  readonly host: 'github' | 'gitlab';
};

type TargetParams = {
  readonly target: LookupResult['hits'][number]['target'];
};

const LOOKUPS: ReadonlyArray<LookupProvider> = ['linear', 'jira', 'github', 'gitlab', 'sentry'];
const CODE_LIMIT_MS = 3000;
const NOTHING: CodeRead = { records: [], trackers: [] };

const readCode = async ({ scope, code, wanted }: Params): Promise<CodeRead> => {
  const parsed = parseIssueCode(code);
  const isNumber = parsed.kind === 'number';
  const pathsOf = ({ host }: HostParams): Promise<ReadonlyArray<string>> =>
    isNumber
      ? repoPathsOf({ projects: scope.projects, host, gitlabHost: scope.gitlabHost }).catch(
          () => [],
        )
      : Promise.resolve([]);
  const [githubRepos, gitlabProjects] = await Promise.all([
    pathsOf({ host: 'github' }),
    pathsOf({ host: 'gitlab' }),
  ]);
  const route = routeIssueCode(parsed, {
    connected: new Set(LOOKUPS.filter((provider) => wanted.includes(provider))),
    jiraProjectKey: scope.jira?.projectKey ?? null,
    sentryProjects: scope.sentryProjects,
    githubRepos,
    gitlabProjects,
  });
  const targets = route.kind === 'lookup' ? route.targets : [];
  const { hits, misses } = await lookupIssueByCode({
    targets,
    workspaceId: scope.workspaceId,
    gitlabHost: scope.gitlabHost,
    jiraConfig: scope.jira,
  });
  const providerOf = ({ target }: TargetParams): InboxProvider =>
    target.provider === 'sentry-id' ? 'sentry' : target.provider;
  const asked = [...new Set(targets.map((target) => providerOf({ target })))];
  return {
    records: hits.map(({ record }) => record),
    trackers: asked.map((provider) => {
      const own = hits.filter(({ target }) => providerOf({ target }) === provider);
      const failed = misses.find(
        ({ target, failure }) => providerOf({ target }) === provider && failure !== 'not-found',
      );
      return {
        provider,
        heldCount: 0,
        isHeldPartial: false,
        isHeldMineOnly: false,
        isProjectUnread: false,
        hostCount: failed !== undefined ? null : own.length,
        isHostPartial: false,
        failure: failed?.failure ?? null,
      };
    }),
  };
};

export const codeTasksOf = ({ scope, code, wanted }: Params): Promise<CodeRead> =>
  withDeadline({ limitMs: CODE_LIMIT_MS, read: readCode({ scope, code, wanted }) }).catch(
    () => NOTHING,
  );
