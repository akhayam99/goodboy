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
  'retargetPullRequest',
  'closePullRequest',
  'deleteRemoteBranch',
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
  planner: READ_WITH_COMMANDS,
  investigator: READ_WITH_COMMANDS,
  reviewer: READ_WITH_COMMANDS,
  implementer: WRITER,
  tester: WRITER,
  docs: WRITER,
  scribe: [...READ_WITH_COMMANDS, 'writeToHost'],
  'ci-fixer': WRITER,
  rewriter: WRITER,
  git: [
    ...READ_WITH_COMMANDS,
    'commit',
    'pushBranch',
    'retargetPullRequest',
    'closePullRequest',
    'deleteRemoteBranch',
  ],
} as const satisfies Readonly<Record<AutoDelegationRole, ReadonlyArray<AutoCapability>>>;

export const AUTO_CAPABILITY_SUMMARY = {
  readFiles: 'read files',
  search: 'search the code',
  readCommands:
    'read git and gh (log, diff, show, status, merge-base, branch, ls-remote, pr view, pr diff, api GET)',
  editFiles: 'edit files',
  runChecks: 'run tests, lint, typecheck and build',
  commit: 'stage and commit',
  pushBranch: 'push the branch, only through your push block, never git push',
  writeToHost: 'write pull request text, comments and thread replies, which the app publishes',
  merge: 'merge a pull request',
  retargetPullRequest: 'change the base of the open pull request, through your marked action',
  closePullRequest: 'close the open pull request and keep its branch, through your marked action',
  deleteRemoteBranch:
    'delete a remote branch, through your marked action, after the user allows it',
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
  'merge-base',
  'branch',
  'ls-remote',
];

const PROMPT_SKIPPED: ReadonlyArray<AutoCapability> = [
  'readFiles',
  'search',
  'merge',
  'retargetPullRequest',
  'closePullRequest',
  'deleteRemoteBranch',
];

const PROMPT_GLOSS: Readonly<Partial<Record<AutoCapability, string>>> = {
  readCommands: ' (git reads, gh pr view, gh api GET)',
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
    'ROLE CAPABILITIES (none merges):',
    ...[...groups.entries()].map(
      ([roles, capabilities]) =>
        `- ${capabilities.map((capability) => `${capability}${PROMPT_GLOSS[capability] ?? ''}`).join(', ')}: ${roles}`,
    ),
  ];
};
