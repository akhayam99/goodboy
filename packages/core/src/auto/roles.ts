import type { AgentRole } from '@goodboy/types';

export const AUTO_DELEGATION_ROLES = [
  'scout',
  'planner',
  'investigator',
  'reviewer',
  'implementer',
  'tester',
  'docs',
  'scribe',
  'ci-fixer',
  'rewriter',
  'git',
] as const satisfies ReadonlyArray<AgentRole>;

export type AutoDelegationRole = (typeof AUTO_DELEGATION_ROLES)[number];

export const AUTO_WRITER_ROLES = [
  'implementer',
  'tester',
  'docs',
  'scribe',
  'ci-fixer',
  'rewriter',
  'git',
] as const satisfies ReadonlyArray<AutoDelegationRole>;

export type AutoWriterRole = (typeof AUTO_WRITER_ROLES)[number];

export type AutoArtifactKind = 'plan' | 'report';

export const AUTO_ROLE_ARTIFACT = {
  scout: 'report',
  planner: 'plan',
  investigator: 'report',
  reviewer: 'report',
  implementer: null,
  tester: null,
  docs: null,
  scribe: null,
  'ci-fixer': null,
  rewriter: null,
  git: null,
} as const satisfies Readonly<Record<AutoDelegationRole, AutoArtifactKind | null>>;

export const AUTO_REVIEW_FLOOR_LINES = 200;

export const AUTO_ROLE_WHEN = {
  scout: 'find where something is or how it works',
  planner: 'plan the steps, risks and checks before anything changes',
  investigator: 'diagnose a failure and find its cause',
  reviewer: `judge diffs past ${AUTO_REVIEW_FLOOR_LINES} lines or protected files`,
  implementer: 'change source code and commit it when no narrower role fits',
  tester: 'write or fix tests for a named behavior',
  docs: 'write documentation, a README or a changelog',
  scribe:
    'write pull request text, comments and replies, which the app publishes; `"merge":true` if goal or guidance asks to merge',
  'ci-fixer': 'fix a failing check and commit it, never push',
  rewriter: 'rewrite or tidy the commit history of the branch: squash, reword, reorder or split',
  git: 'rebase, squash, reword, retarget, close a pull request, delete remote branches, force push',
} as const satisfies Readonly<Record<AutoDelegationRole, string>>;

type ParseAutoDelegationRoleParams = {
  readonly role: unknown;
};

export const parseAutoDelegationRole = ({
  role,
}: ParseAutoDelegationRoleParams): AutoDelegationRole | null =>
  AUTO_DELEGATION_ROLES.find((candidate) => candidate === role) ?? null;

type AutoRoleParams = {
  readonly role: AutoDelegationRole;
};

export const isAutoWriterRole = ({ role }: AutoRoleParams): boolean =>
  AUTO_WRITER_ROLES.some((candidate) => candidate === role);

export const AUTO_CLOSED_ROLES = ['rewriter'] as const satisfies ReadonlyArray<AutoDelegationRole>;

export const isAutoRoleStartable = ({ role }: AutoRoleParams): boolean =>
  !AUTO_CLOSED_ROLES.some((candidate) => candidate === role);
