import { JOBS } from './jobs';
import { isLendActingRole, isLendReadingRole } from './lendReaders';
import { roleQueryRulesOf } from './roleQueryRulesOf';
import { autoJobOf, type AutoDelegationRole } from './roles';

type RoleParams = {
  readonly role: AutoDelegationRole;
  readonly isWindows: boolean;
  readonly mountRoots?: ReadonlyArray<string>;
  readonly isReadOnly?: boolean;
};

type MountGrantsParams = {
  readonly grants: ReadonlyArray<string>;
  readonly mountRoots: ReadonlyArray<string>;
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
    ...['--get', '--get-all', '--get-regexp'].map((flag) => `git config ${flag}:*`),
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

const FETCH_GRANT = 'Bash(git fetch:*)';

const GRANT_ONLY_TOOLS: ReadonlyArray<string> = ['Read', 'Grep', 'Glob', 'Bash'];

const CHECK_GRANTS: ReadonlyArray<string> = withBash({
  commands: [
    ...['test', 'lint', 'typecheck', 'build', 'check'].flatMap((script) => [
      `pnpm ${script}:*`,
      `pnpm run ${script}:*`,
      `npm run ${script}:*`,
      `yarn ${script}:*`,
    ]),
    'npm test:*',
    'pnpm vitest:*',
    'pnpm exec vitest:*',
    'pnpm exec eslint:*',
    'pnpm exec tsc:*',
    ...['test', 'check', 'clippy', 'build', 'fmt --check'].map((verb) => `cargo ${verb}:*`),
    'go test:*',
    'go vet:*',
    'pytest:*',
    'make test:*',
  ],
});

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
    'branch',
    'revert',
    'stash',
    'merge',
    'tag',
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

const OTHER_BROWSER_DENIES: ReadonlyArray<string> = withBash({
  commands: [
    'osascript:*',
    'open:*',
    '/usr/bin/open:*',
    'xdg-open:*',
    'pbcopy:*',
    'pbpaste:*',
    'cliclick:*',
    ...['open', 'codegen'].flatMap((verb) => [
      `*playwright ${verb}`,
      `*playwright ${verb} *`,
      `*playwright@* ${verb}`,
      `*playwright@* ${verb} *`,
    ]),
    ...['headed', 'ui', 'debug'].flatMap((flag) => [
      `*playwright test --${flag}*`,
      `*playwright test * --${flag}*`,
      `*playwright@* test --${flag}*`,
      `*playwright@* test * --${flag}*`,
    ]),
  ],
});

const READ_ONLY_DENIES: ReadonlyArray<string> = withBash({ commands: ['git*--output*'] });

export type RoleToolFlags = {
  readonly tools: ReadonlyArray<string>;
  readonly allowed: ReadonlyArray<string>;
  readonly denied: ReadonlyArray<string>;
  readonly isGrantOnly: boolean;
};

const GIT_GRANT_OPEN = 'Bash(git ';

const mountGrantsOf = ({ grants, mountRoots }: MountGrantsParams): ReadonlyArray<string> => [
  ...grants,
  ...grants.flatMap((grant) =>
    grant.startsWith(GIT_GRANT_OPEN)
      ? mountRoots.map((root) => `Bash(git -C ${root} ${grant.slice(GIT_GRANT_OPEN.length)}`)
      : [],
  ),
];

export const roleToolFlagsOf = ({
  role,
  isWindows,
  mountRoots = [],
  isReadOnly = false,
}: RoleParams): RoleToolFlags => {
  const set = JOBS[autoJobOf({ role })].set;
  const isGrantOnly = set !== 'write';
  const isHistory = set === 'history' && !isReadOnly;
  const isLendReader = isLendReadingRole({ role });
  const isLendActor = isLendActingRole({ role });
  const query = roleQueryRulesOf({ isWindows });
  return {
    tools: isGrantOnly ? GRANT_ONLY_TOOLS : [],
    allowed: isGrantOnly
      ? mountGrantsOf({
          grants: [
            ...READ_COMMAND_GRANTS.filter((grant) => !isReadOnly || grant !== FETCH_GRANT),
            ...withBash({ commands: query.reads }),
            ...(isReadOnly ? [] : CHECK_GRANTS),
            ...(isLendReader ? withBash({ commands: query.browserReads }) : []),
            ...(isLendActor ? withBash({ commands: query.browserActs }) : []),
            ...(isHistory ? HISTORY_GRANTS : []),
          ],
          mountRoots,
        })
      : [],
    denied: mountGrantsOf({
      grants: [
        ...RAW_PUSH_DENIES,
        ...HOST_SHELL_DENIES,
        ...OTHER_BROWSER_DENIES,
        ...(isLendReader ? [] : withBash({ commands: query.everyBrowserCall })),
        ...(isLendReader && !isLendActor ? withBash({ commands: query.browserActs }) : []),
        ...(isGrantOnly && !isHistory ? COMMIT_DENIES : []),
        ...(isGrantOnly ? [...READ_ONLY_DENIES, ...withBash({ commands: query.writes })] : []),
        ...(isHistory ? INTERACTIVE_DENIES : []),
      ],
      mountRoots,
    }),
    isGrantOnly,
  };
};
