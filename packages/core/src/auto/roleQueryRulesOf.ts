import { queryProgramOf } from '../query-call/queryProgramOf';
import { LEND_ACT_BROWSER_VERBS, LEND_BROWSER_VERBS } from './lendReaders';

type Params = {
  readonly isWindows: boolean;
};

type RoleQueryRules = {
  readonly reads: ReadonlyArray<string>;
  readonly writes: ReadonlyArray<string>;
  readonly browserReads: ReadonlyArray<string>;
  readonly browserActs: ReadonlyArray<string>;
  readonly everyBrowserCall: ReadonlyArray<string>;
};

type VerbsByProvider = Readonly<Record<string, ReadonlyArray<string>>>;

const QUERY_READ_VERBS: VerbsByProvider = {
  mount: ['list', 'inspect', 'operation'],
  series: ['list'],
  linear: ['issue', 'issues-assigned', 'comments'],
  sentry: ['issues', 'issue', 'issue-detail'],
  github: [
    'prs',
    'pr',
    'pr-for-branch',
    'pr-diff',
    'pr-checks',
    'pr-comments',
    'issues-assigned',
    'issue',
    'issue-comments',
  ],
  gitlab: [
    'issues-assigned',
    'issue',
    'issue-notes',
    'issue-discussions',
    'mrs-assigned',
    'mrs',
    'mr-for-branch',
    'mr-diff',
    'mr-discussions',
    'mr-approval-state',
  ],
  jira: ['issues', 'issue', 'comments', 'transitions'],
  bitbucket: ['prs', 'pr', 'pr-diff', 'pr-comments', 'pr-statuses', 'pr-for-branch'],
  slack: ['channels', 'thread-heads', 'thread', 'permalink', 'users'],
};

const QUERY_WRITE_VERBS: VerbsByProvider = {
  project: ['materialize'],
  mount: ['fork', 'switch', 'attach', 'unmount', 'activate', 'resolve'],
  series: ['create', 'set-member'],
  linear: ['comment-create', 'issue-update'],
  github: [
    'pr-comment-create',
    'pr-thread-reply',
    'pr-thread-resolve',
    'pr-ready',
    'pr-merge',
    'issue-comment-create',
    'push',
    'pr-create',
  ],
  gitlab: [
    'issue-update',
    'issue-note-create',
    'issue-discussion-reply',
    'mr-note-create',
    'mr-discussion-reply',
    'mr-discussion-resolve',
    'mr-approve',
    'mr-unapprove',
    'mr-merge',
    'mr-create',
  ],
  jira: ['comment-create', 'issue-update', 'transition'],
  bitbucket: [
    'pr-comment-create',
    'pr-comment-reply',
    'pr-approve',
    'pr-unapprove',
    'pr-request-changes',
    'pr-unrequest-changes',
    'pr-merge',
    'pr-decline',
  ],
  slack: ['reply', 'reaction-add'],
};

const PROVIDERS: ReadonlyArray<string> = Object.keys({ ...QUERY_READ_VERBS, ...QUERY_WRITE_VERBS });

type CommandsParams = {
  readonly calls: ReadonlyArray<string>;
  readonly verbs: VerbsByProvider;
};

const commandsOf = ({ calls, verbs }: CommandsParams): ReadonlyArray<string> =>
  calls.flatMap((call) =>
    Object.entries(verbs).flatMap(([provider, names]) =>
      names.map((verb) => `${call} ${provider} ${verb}:*`),
    ),
  );

export const roleQueryRulesOf = ({ isWindows }: Params): RoleQueryRules => {
  const { typed, bare } = queryProgramOf({ isWindows });
  const calls = [...new Set([typed, bare])].map((program) => `${program} query`);
  const browserReads = commandsOf({ calls, verbs: { browser: LEND_BROWSER_VERBS } });
  return {
    reads: [
      ...commandsOf({ calls, verbs: QUERY_READ_VERBS }),
      ...calls.flatMap((call) => [
        `${call} --help`,
        ...PROVIDERS.map((provider) => `${call} ${provider} --help`),
      ]),
    ],
    writes: commandsOf({ calls, verbs: QUERY_WRITE_VERBS }),
    browserReads: [...browserReads, ...calls.map((call) => `${call} browser --help`)],
    browserActs: commandsOf({ calls, verbs: { browser: LEND_ACT_BROWSER_VERBS } }),
    everyBrowserCall: [...browserReads, ...calls.map((call) => `${call} browser:*`)],
  };
};
