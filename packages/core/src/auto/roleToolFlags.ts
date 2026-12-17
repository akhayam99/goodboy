import { AUTO_ROLE_CAPABILITIES, type AutoCapability } from './roleCapabilities';
import type { AutoDelegationRole } from './roles';

type RoleParams = {
  readonly role: AutoDelegationRole;
};

type CommandsParams = {
  readonly commands: ReadonlyArray<string>;
};

const withBash = ({ commands }: CommandsParams): ReadonlyArray<string> =>
  commands.map((command) => `Bash(${command})`);

const READ_COMMAND_GRANTS: ReadonlyArray<string> = withBash({
  commands: [
    ...['log', 'diff', 'show', 'status', 'merge-base', 'ls-remote'].map((verb) => `git ${verb}:*`),
    ...['git branch', 'git branch -a', 'git branch -r', 'git branch -v', 'git branch -vv'],
    'git branch --show-current',
    ...['--list', '--contains', '--merged'].map((flag) => `git branch ${flag}:*`),
    ...[
      'fetch',
      'rev-parse',
      'rev-list',
      'ls-files',
      'ls-tree',
      'blame',
      'grep',
      'describe',
      'cat-file',
      'shortlog',
    ].map((verb) => `git ${verb}:*`),
    'git reflog',
    'git reflog show:*',
    'git remote',
    'git remote -v',
    'git remote show:*',
    'git config --get:*',
    'git config --list',
    ...['--list', '-l'].map((flag) => `git tag ${flag}:*`),
    'git worktree list:*',
    ...['view', 'diff', 'list', 'status', 'checks'].map((verb) => `gh pr ${verb}:*`),
    ...['view', 'list', 'status'].map((verb) => `gh issue ${verb}:*`),
    ...['view', 'list', 'watch'].map((verb) => `gh run ${verb}:*`),
    'gh repo view:*',
    'gh api:*',
  ],
});

type VerbsByProvider = Readonly<Record<string, ReadonlyArray<string>>>;

const QUERY_BINS: ReadonlyArray<string> = ['"$GOODBOY_BIN"', '$GOODBOY_BIN'];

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

type QueryCommandsParams = {
  readonly verbs: VerbsByProvider;
};

const queryCommandsOf = ({ verbs }: QueryCommandsParams): ReadonlyArray<string> =>
  QUERY_BINS.flatMap((bin) =>
    Object.entries(verbs).flatMap(([provider, names]) =>
      names.map((verb) => `${bin} query ${provider} ${verb}:*`),
    ),
  );

const QUERY_HELP_GRANTS: ReadonlyArray<string> = withBash({
  commands: QUERY_BINS.flatMap((bin) => [
    `${bin} query --help`,
    ...Object.keys({ ...QUERY_READ_VERBS, ...QUERY_WRITE_VERBS }).map(
      (provider) => `${bin} query ${provider} --help`,
    ),
  ]),
});

const QUERY_READ_GRANTS: ReadonlyArray<string> = [
  ...withBash({ commands: queryCommandsOf({ verbs: QUERY_READ_VERBS }) }),
  ...QUERY_HELP_GRANTS,
];

const QUERY_WRITE_DENIES: ReadonlyArray<string> = withBash({
  commands: queryCommandsOf({ verbs: QUERY_WRITE_VERBS }),
});

const FILE_TOOLS: Readonly<Record<'readFiles' | 'search' | 'editFiles', ReadonlyArray<string>>> = {
  readFiles: ['Read'],
  search: ['Grep', 'Glob'],
  editFiles: ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'],
};

const HISTORY_GRANTS: ReadonlyArray<string> = withBash({
  commands: [
    'add',
    'commit',
    'rebase',
    'reset',
    'cherry-pick',
    'restore',
    'switch',
    'checkout',
  ].map((verb) => `git ${verb}:*`),
});

const INTERACTIVE_DENIES: ReadonlyArray<string> = withBash({
  commands: ['git rebase -i*', 'git rebase --interactive*', 'git rebase*--edit-todo*'],
});

const COMMIT_DENIES: ReadonlyArray<string> = withBash({
  commands: [
    ...[
      'commit',
      'add',
      'rm',
      'mv',
      'reset',
      'checkout',
      'switch',
      'restore',
      'rebase',
      'merge',
      'cherry-pick',
      'stash',
      'apply',
      'am',
      'tag',
    ].map((verb) => `git ${verb}:*`),
    ...['d', 'D', 'm', 'M', 'c', 'C', 'f', 'u'].map((flag) => `git branch* -${flag}*`),
    ...[
      'delete',
      'move',
      'copy',
      'force',
      'set-upstream',
      'unset-upstream',
      'edit-description',
      'track',
    ].map((flag) => `git branch* --${flag}*`),
  ],
});

const RAW_PUSH_DENIES: ReadonlyArray<string> = withBash({
  commands: ['git push:*', 'git push *', '*--no-verify*'],
});

const HOST_SHELL_DENIES: ReadonlyArray<string> = withBash({
  commands: [
    'gh pr merge:*',
    'gh pr merge *',
    ...['create', 'edit', 'comment', 'review', 'close', 'reopen', 'ready'].map(
      (verb) => `gh pr ${verb}:*`,
    ),
    ...['create', 'comment'].map((verb) => `gh issue ${verb}:*`),
    'gh api graphql*',
    ...['-X', '--method', '-f', '-F', '--field', '--raw-field', '--input'].map(
      (flag) => `gh api* ${flag}*`,
    ),
  ],
});

const READ_ONLY_DENIES: ReadonlyArray<string> = withBash({ commands: ['git*--output*'] });

export type RoleToolFlags = {
  readonly tools: ReadonlyArray<string>;
  readonly allowed: ReadonlyArray<string>;
  readonly denied: ReadonlyArray<string>;
  readonly isGrantOnly: boolean;
};

export const roleToolFlagsOf = ({ role }: RoleParams): RoleToolFlags => {
  const held = new Set<AutoCapability>(AUTO_ROLE_CAPABILITIES[role]);
  const hasShell = held.has('readCommands') || held.has('runChecks') || held.has('commit');
  const isGrantOnly = !held.has('editFiles');
  const tools = isGrantOnly
    ? [
        ...(held.has('readFiles') ? FILE_TOOLS.readFiles : []),
        ...(held.has('search') ? FILE_TOOLS.search : []),
        ...(hasShell ? ['Bash'] : []),
      ]
    : [];
  const isHistoryRole = isGrantOnly && held.has('commit');
  const allowed = [
    ...(isGrantOnly && held.has('readCommands')
      ? [...READ_COMMAND_GRANTS, ...QUERY_READ_GRANTS]
      : []),
    ...(isHistoryRole ? HISTORY_GRANTS : []),
  ];
  const denied = hasShell
    ? [
        ...RAW_PUSH_DENIES,
        ...HOST_SHELL_DENIES,
        ...(held.has('commit') ? [] : COMMIT_DENIES),
        ...(isGrantOnly ? [...READ_ONLY_DENIES, ...QUERY_WRITE_DENIES] : []),
        ...(isHistoryRole ? INTERACTIVE_DENIES : []),
      ]
    : [];
  return { tools, allowed, denied, isGrantOnly };
};
