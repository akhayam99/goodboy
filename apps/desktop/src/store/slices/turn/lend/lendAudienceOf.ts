import { isLendActingRole, isLendReadingRole, parseAutoDelegationRole } from '@goodboy/core/auto';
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
  if (role === null || !isLendReadingRole({ role })) {
    return null;
  }
  return isLendActingRole({ role }) ? 'scout' : 'reader';
};
