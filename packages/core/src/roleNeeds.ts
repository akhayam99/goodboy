import type { AgentRole } from '@goodboy/types';

export type RoleNeed = {
  readonly role: AgentRole;
  readonly reason: string;
  readonly doNot: string;
};

export const ROLE_NEEDS: ReadonlyArray<RoleNeed> = [
  {
    role: 'scout',
    reason:
      'The goal names no files, or names more than one branch or area. The task would start with "find".',
    doNot: 'The goal names the file. Your own reads answer it.',
  },
  {
    role: 'planner',
    reason: 'Two or more writers would get the same task on different branches or areas.',
    doNot: 'The writers have different files and different goals.',
  },
  {
    role: 'reviewer',
    reason:
      'The goal says push, force push, open a PR or regroup history, or a result reports a change to a shared file.',
    doNot:
      'Checks are green and the change is docs or tests only, or it would be a second review of the same work.',
  },
  {
    role: 'investigator',
    reason: 'A result names a red check or an error whose cause it does not state.',
    doNot: 'The error text states the cause. Then an implementer fixes it.',
  },
  {
    role: 'tester',
    reason:
      'The goal or a result names a behavior with no test, or a fix that needs a regression test.',
    doNot: 'A result reports the covering tests green.',
  },
  {
    role: 'docs',
    reason: 'The goal asks for docs, a README or a changelog.',
    doNot: 'The goal asks for a report or a plan: those are artifacts of other roles.',
  },
];

const ROLE_NEED_DEFAULT =
  'The default is the fewest steps that finish the goal. Add a role only for a row below whose reason you can see in the goal or in a finished step.';

const ROLE_NEED_PRECEDENCE = 'When a row reason and its do-not both hold, the do-not wins.';

type RoleNeedLineParams = {
  readonly row: RoleNeed;
};

const roleNeedLine = ({ row }: RoleNeedLineParams): string =>
  `- ${row.role}. Add it when: ${row.reason} Do not add it when: ${row.doNot}`;

export const roleNeedsSection = (): string =>
  [
    'WHEN TO ADD A ROLE',
    ROLE_NEED_DEFAULT,
    ROLE_NEED_PRECEDENCE,
    ...ROLE_NEEDS.map((row) => roleNeedLine({ row })),
  ].join('\n');
