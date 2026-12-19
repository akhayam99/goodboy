import type { AgentRole } from '@goodboy/types';
import { AUTO_JOBS, JOBS, autoJobOfName, type AutoJobName } from './jobs';

export { AUTO_REVIEW_FLOOR_LINES } from './jobs';

export const AUTO_DELEGATION_ROLES = [
  ...AUTO_JOBS,
  'rewriter',
] as const satisfies ReadonlyArray<AgentRole>;

export type AutoDelegationRole = (typeof AUTO_DELEGATION_ROLES)[number];

type AutoRoleParams = {
  readonly role: AutoDelegationRole;
};

export const autoJobOf = ({ role }: AutoRoleParams): AutoJobName =>
  role === 'rewriter' ? 'git' : role;

export type AutoArtifactKind = 'plan' | 'report';

export const AUTO_WRITER_ROLES = AUTO_DELEGATION_ROLES.filter(
  (role) => JOBS[autoJobOf({ role })].set !== 'read',
);

export type AutoWriterRole = (typeof AUTO_WRITER_ROLES)[number];

export const autoRoleArtifactOf = ({ role }: AutoRoleParams): AutoArtifactKind | null =>
  JOBS[autoJobOf({ role })].artifact;

export const autoRoleWhenOf = ({ role }: AutoRoleParams): string => JOBS[autoJobOf({ role })].when;

type ParseAutoDelegationRoleParams = {
  readonly role: unknown;
};

export const parseAutoDelegationRole = ({
  role,
}: ParseAutoDelegationRoleParams): AutoJobName | null => autoJobOfName({ name: role });

export const isAutoWriterRole = ({ role }: AutoRoleParams): boolean =>
  JOBS[autoJobOf({ role })].set !== 'read';

const ROLE_ALIASES: Readonly<Record<string, AutoJobName>> = {
  developer: 'implementer',
  dev: 'implementer',
  engineer: 'implementer',
  coder: 'implementer',
  programmer: 'implementer',
  writer: 'implementer',
  research: 'scout',
  researcher: 'scout',
  explorer: 'scout',
  searcher: 'scout',
  plan: 'planner',
  architect: 'planner',
  debugger: 'investigator',
  debug: 'investigator',
  diagnoser: 'investigator',
  review: 'reviewer',
  codereviewer: 'reviewer',
  test: 'tester',
  qa: 'tester',
  doc: 'docs',
  documentation: 'docs',
  documenter: 'docs',
  pr: 'scribe',
  pullrequest: 'scribe',
  cifixer: 'ci-fixer',
  ci: 'ci-fixer',
  history: 'git',
  gitagent: 'git',
};

type DistanceParams = {
  readonly left: string;
  readonly right: string;
};

const editDistanceOf = ({ left, right }: DistanceParams): number => {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= right.length; column += 1) {
      const cost = left.charAt(row - 1) === right.charAt(column - 1) ? 0 : 1;
      current.push(
        Math.min(
          (previous[column] ?? 0) + 1,
          (current[column - 1] ?? 0) + 1,
          (previous[column - 1] ?? 0) + cost,
        ),
      );
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
};

const NEAREST_ROLE_MAX_DISTANCE = 2;

type NearestRoleParams = {
  readonly role: unknown;
};

export const nearestAutoDelegationRole = ({ role }: NearestRoleParams): AutoJobName | null => {
  if (typeof role !== 'string') {
    return null;
  }
  const word = role.toLowerCase().replace(/[^a-z]/g, '');
  if (Object.hasOwn(ROLE_ALIASES, word)) {
    return ROLE_ALIASES[word] ?? null;
  }
  let best: AutoJobName | null = null;
  let bestDistance = NEAREST_ROLE_MAX_DISTANCE + 1;
  for (const candidate of AUTO_JOBS) {
    const distance = editDistanceOf({ left: word, right: candidate.replace(/[^a-z]/g, '') });
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
};
