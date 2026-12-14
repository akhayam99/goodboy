import { parseAutoDelegationRole, roleToolFlagsOf, type RoleToolFlags } from '@goodboy/core/auto';

type Params = Readonly<{
  confinedRole: string | undefined;
  isAutoChild: boolean;
}>;

export const roleToolsOf = ({ confinedRole, isAutoChild }: Params): RoleToolFlags | null => {
  if (!isAutoChild || confinedRole === undefined) {
    return null;
  }
  const role = parseAutoDelegationRole({ role: confinedRole });
  return role === null ? null : roleToolFlagsOf({ role });
};
