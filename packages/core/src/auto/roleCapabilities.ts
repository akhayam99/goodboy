import { AUTO_DELEGATION_ROLES, isAutoRoleStartable, type AutoDelegationRole } from './roles';

export const AUTO_CAPABILITIES = [
  'readFiles',
  'search',
  'readCommands',
  'editFiles',
  'runChecks',
  'commit',
  'pushBranch',
  'writeToHost',
  'merge',
] as const;

export type AutoCapability = (typeof AUTO_CAPABILITIES)[number];

const READ: ReadonlyArray<AutoCapability> = ['readFiles', 'search'];
const READ_WITH_COMMANDS: ReadonlyArray<AutoCapability> = [...READ, 'readCommands'];
const WRITER: ReadonlyArray<AutoCapability> = [
  ...READ_WITH_COMMANDS,
  'editFiles',
  'runChecks',
  'commit',
  'pushBranch',
];

export const AUTO_ROLE_CAPABILITIES = {
  scout: READ_WITH_COMMANDS,
  planner: READ,
  investigator: READ,
  reviewer: READ_WITH_COMMANDS,
  implementer: WRITER,
  tester: WRITER,
  docs: WRITER,
  scribe: [...READ_WITH_COMMANDS, 'writeToHost'],
  'ci-fixer': WRITER,
  rewriter: WRITER,
} as const satisfies Readonly<Record<AutoDelegationRole, ReadonlyArray<AutoCapability>>>;

export const AUTO_CAPABILITY_SUMMARY = {
  readFiles: 'read files',
  search: 'search the code',
  readCommands:
    'read git and gh (log, diff, show, status, branch, ls-remote, pr view, pr diff, api GET)',
  editFiles: 'edit files',
  runChecks: 'run tests, lint, typecheck and build',
  commit: 'stage and commit',
  pushBranch: 'push the branch, only through your push block, never git push',
  writeToHost: 'write to the host (gh pr edit and comment, thread replies, resolve)',
  merge: 'merge a pull request',
} as const satisfies Readonly<Record<AutoCapability, string>>;

type RoleParams = {
  readonly role: AutoDelegationRole;
};

type CapabilityParams = {
  readonly capability: AutoCapability;
};

type RoleCapabilityParams = RoleParams & CapabilityParams;

export const roleHasCapability = ({ role, capability }: RoleCapabilityParams): boolean =>
  AUTO_ROLE_CAPABILITIES[role].some((granted) => granted === capability);

export const rolesWithCapabilityOf = ({
  capability,
}: CapabilityParams): ReadonlyArray<AutoDelegationRole> =>
  AUTO_DELEGATION_ROLES.filter(
    (role) => isAutoRoleStartable({ role }) && roleHasCapability({ role, capability }),
  );

export const AUTO_READ_GIT_VERBS: ReadonlyArray<string> = [
  'log',
  'diff',
  'show',
  'status',
  'branch',
  'ls-remote',
];

const READ_COMMAND_GRANTS: ReadonlyArray<string> = [
  ...AUTO_READ_GIT_VERBS.map((verb) => `Bash(git ${verb}:*)`),
  'Bash(gh pr view:*)',
  'Bash(gh pr diff:*)',
  'Bash(gh api:*)',
];

const HOST_WRITE_GRANTS: ReadonlyArray<string> = [
  'Bash(gh pr edit:*)',
  'Bash(gh pr comment:*)',
  'Bash(gh api -X POST:*)',
  'Bash(gh api --method POST:*)',
  'Bash(gh api graphql:*)',
];

const FILE_TOOLS: Readonly<Record<'readFiles' | 'search' | 'editFiles', ReadonlyArray<string>>> = {
  readFiles: ['Read'],
  search: ['Grep', 'Glob'],
  editFiles: ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'],
};

const COMMIT_DENIES: ReadonlyArray<string> = [
  'git commit',
  'git add',
  'git rm',
  'git mv',
  'git reset',
  'git checkout',
  'git switch',
  'git restore',
  'git rebase',
  'git merge',
  'git cherry-pick',
  'git stash',
  'git apply',
  'git am',
  'git tag',
  'git branch -d',
  'git branch -D',
  'git branch -m',
  'git branch -M',
  'git branch -c',
  'git branch -C',
  'git branch --delete',
  'git branch --move',
  'git branch --copy',
  'git branch --force',
].map((command) => `Bash(${command}:*)`);

const RAW_PUSH_DENIES: ReadonlyArray<string> = [
  'Bash(git push:*)',
  'Bash(git push *)',
  'Bash(*--no-verify*)',
];

const MERGE_DENIES: ReadonlyArray<string> = [
  'Bash(gh pr merge:*)',
  'Bash(gh pr merge *)',
  'Bash(gh api*merge*)',
  'Bash(gh api*/git/*)',
  'Bash(gh api*/contents/*)',
];

const HOST_WRITE_DENIES: ReadonlyArray<string> = [
  'Bash(gh pr create:*)',
  'Bash(gh pr edit:*)',
  'Bash(gh pr comment:*)',
  'Bash(gh pr review:*)',
  'Bash(gh pr close:*)',
  'Bash(gh pr reopen:*)',
  'Bash(gh pr ready:*)',
  'Bash(gh issue create:*)',
  'Bash(gh issue comment:*)',
  'Bash(gh api graphql*)',
  'Bash(gh api* graphql*)',
  'Bash(gh api* -X*)',
  'Bash(gh api* --method*)',
  'Bash(gh api* -f*)',
  'Bash(gh api* -F*)',
  'Bash(gh api* --field*)',
  'Bash(gh api* --raw-field*)',
  'Bash(gh api* --input*)',
];

const HOST_UNSAFE_METHOD_DENIES: ReadonlyArray<string> = [
  'Bash(gh pr create:*)',
  'Bash(gh pr review:*)',
  'Bash(gh pr close:*)',
  'Bash(gh pr reopen:*)',
  'Bash(gh pr ready:*)',
  'Bash(gh api* -X PUT*)',
  'Bash(gh api* -X PATCH*)',
  'Bash(gh api* -X DELETE*)',
  'Bash(gh api* --method PUT*)',
  'Bash(gh api* --method PATCH*)',
  'Bash(gh api* --method DELETE*)',
];

export type RoleToolFlags = {
  readonly tools: ReadonlyArray<string>;
  readonly allowed: ReadonlyArray<string>;
  readonly denied: ReadonlyArray<string>;
  readonly isGrantOnly: boolean;
};

export const roleToolFlagsOf = ({ role }: RoleParams): RoleToolFlags => {
  const held = new Set<AutoCapability>(AUTO_ROLE_CAPABILITIES[role]);
  const hasShell =
    held.has('readCommands') ||
    held.has('writeToHost') ||
    held.has('runChecks') ||
    held.has('commit');
  const isGrantOnly = !held.has('editFiles');
  const tools = isGrantOnly
    ? [
        ...(held.has('readFiles') ? FILE_TOOLS.readFiles : []),
        ...(held.has('search') ? FILE_TOOLS.search : []),
        ...(hasShell ? ['Bash'] : []),
      ]
    : [];
  const allowed = isGrantOnly
    ? [
        ...(held.has('readCommands') ? READ_COMMAND_GRANTS : []),
        ...(held.has('writeToHost') ? HOST_WRITE_GRANTS : []),
      ]
    : [];
  const denied = hasShell
    ? [
        ...RAW_PUSH_DENIES,
        ...(held.has('merge') ? [] : MERGE_DENIES),
        ...(held.has('commit') ? [] : COMMIT_DENIES),
        ...(held.has('writeToHost') ? HOST_UNSAFE_METHOD_DENIES : HOST_WRITE_DENIES),
      ]
    : [];
  return { tools, allowed: [...new Set(allowed)], denied: [...new Set(denied)], isGrantOnly };
};

const PROMPT_SKIPPED: ReadonlyArray<AutoCapability> = ['readFiles', 'search', 'merge'];

const PROMPT_GLOSS: Readonly<Partial<Record<AutoCapability, string>>> = {
  readCommands: ' (git log/diff/show/status/branch/ls-remote, gh pr view/diff, gh api GET)',
  writeToHost: ' (gh pr edit/comment, thread replies)',
};

export const roleCapabilityLinesOf = (): ReadonlyArray<string> => {
  const groups = new Map<string, AutoCapability[]>();
  for (const capability of AUTO_CAPABILITIES) {
    if (PROMPT_SKIPPED.includes(capability)) {
      continue;
    }
    const roles = rolesWithCapabilityOf({ capability }).join(', ');
    groups.set(roles, [...(groups.get(roles) ?? []), capability]);
  }
  return [
    'ROLE CAPABILITIES (all read and search, none merges):',
    ...[...groups.entries()].map(
      ([roles, capabilities]) =>
        `- ${capabilities.map((capability) => `${capability}${PROMPT_GLOSS[capability] ?? ''}`).join(', ')}: ${roles}`,
    ),
  ];
};
