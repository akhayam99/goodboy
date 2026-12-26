import { isAutoWriterRole, parseAutoDelegationRole, type AutoJobName } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';

export type AutoCardHead = Readonly<{
  name: string;
  past: string;
}>;

type Params = {
  readonly delegations: ReadonlyArray<Pick<AutoDelegation, 'role'>>;
};

type WithinParams = {
  readonly roles: ReadonlyArray<AutoJobName>;
  readonly kinds: ReadonlyArray<AutoJobName>;
};

const LOOKERS: ReadonlyArray<AutoJobName> = ['scout', 'investigator'];
const TEXT_WRITERS: ReadonlyArray<AutoJobName> = ['docs', 'scribe'];
const CHECKERS: ReadonlyArray<AutoJobName> = ['tester', 'reviewer'];

const areWithin = ({ roles, kinds }: WithinParams): boolean =>
  roles.length > 0 && roles.every((role) => kinds.includes(role));

export const autoCardHeadOf = ({ delegations }: Params): AutoCardHead => {
  const roles = delegations.flatMap(({ role }) => parseAutoDelegationRole({ role }) ?? []);
  if (areWithin({ roles, kinds: ['planner'] })) {
    return { name: 'Plan', past: 'Planned it' };
  }
  if (areWithin({ roles, kinds: LOOKERS })) {
    return { name: 'Look', past: 'Looked into it' };
  }
  if (areWithin({ roles, kinds: ['tester'] })) {
    return { name: 'Test', past: 'Tested it' };
  }
  if (areWithin({ roles, kinds: ['git'] })) {
    return { name: 'Git', past: 'Worked on the branch' };
  }
  const makers = roles.filter((role) => isAutoWriterRole({ role }) && !CHECKERS.includes(role));
  if (makers.length === 0) {
    return { name: 'Review', past: 'Reviewed it' };
  }
  if (areWithin({ roles, kinds: TEXT_WRITERS })) {
    return { name: 'Build', past: 'Wrote it' };
  }
  const verb = areWithin({ roles: makers, kinds: ['ci-fixer'] }) ? 'Fixed' : 'Built';
  const isChecked = roles.some((role) => CHECKERS.includes(role));
  return { name: 'Build', past: isChecked ? `${verb} and checked it` : `${verb} it` };
};
