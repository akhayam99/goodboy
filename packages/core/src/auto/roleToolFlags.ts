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
    ...['log', 'diff', 'show', 'status', 'ls-remote'].map((verb) => `git ${verb}:*`),
    ...['git branch', 'git branch -a', 'git branch -r', 'git branch -v', 'git branch -vv'],
    'git branch --show-current',
    ...['--list', '--contains', '--merged'].map((flag) => `git branch ${flag}:*`),
    'gh pr view:*',
    'gh pr diff:*',
    'gh api:*',
  ],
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
    ...(isGrantOnly && held.has('readCommands') ? READ_COMMAND_GRANTS : []),
    ...(isHistoryRole ? HISTORY_GRANTS : []),
  ];
  const denied = hasShell
    ? [
        ...RAW_PUSH_DENIES,
        ...HOST_SHELL_DENIES,
        ...(held.has('commit') ? [] : COMMIT_DENIES),
        ...(isGrantOnly ? READ_ONLY_DENIES : []),
        ...(isHistoryRole ? INTERACTIVE_DENIES : []),
      ]
    : [];
  return { tools, allowed, denied, isGrantOnly };
};
