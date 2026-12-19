import { isLendReadingRole, parseAutoDelegationRole } from '@goodboy/core/auto';
import { AUTO_CONFINED_ROLE } from '../confinedRoleOf';
import type { LendAudience } from './lendGuard';

type Params = Readonly<{
  confinedRole: string | undefined;
  isAutoChild: boolean;
}>;

export const lendAudienceOf = ({ confinedRole, isAutoChild }: Params): LendAudience | null => {
  if (confinedRole === AUTO_CONFINED_ROLE) {
    return 'lead';
  }
  if (!isAutoChild || confinedRole === undefined) {
    return null;
  }
  const role = parseAutoDelegationRole({ role: confinedRole });
  return role !== null && isLendReadingRole({ role }) ? 'reader' : null;
};
