import type { AutoJobName } from './jobs';
import { autoJobOf, type AutoDelegationRole } from './roles';

type RoleParams = {
  readonly role: AutoDelegationRole;
};

export const LEND_READING_JOBS = [
  'scout',
  'reviewer',
] as const satisfies ReadonlyArray<AutoJobName>;

export const LEND_BROWSER_VERBS = ['tabs', 'page', 'console', 'controls'] as const;

export const LEND_ACT_BROWSER_VERBS = [
  'click',
  'type',
  'choose',
  'enter',
  'attach',
  'scroll',
  'wait',
] as const;

export const isLendReadingRole = ({ role }: RoleParams): boolean =>
  LEND_READING_JOBS.some((job) => job === autoJobOf({ role }));

export const isLendActingRole = ({ role }: RoleParams): boolean => autoJobOf({ role }) === 'scout';
