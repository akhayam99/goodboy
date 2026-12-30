import { parseAutoDelegationRole, type RoleToolFlags } from '@goodboy/core/auto';
import { roleToolFlagsOf } from '@goodboy/core/auto/role-tool-flags';
import { isWindows } from '../../../../shared/platform/isWindows';

type Params = Readonly<{
  confinedRole: string | undefined;
  isAutoChild: boolean;
  mountRoots?: ReadonlyArray<string>;
  isReadOnly?: boolean;
}>;

export const roleToolsOf = ({
  confinedRole,
  isAutoChild,
  mountRoots = [],
  isReadOnly = false,
}: Params): RoleToolFlags | null => {
  if (!isAutoChild || confinedRole === undefined) {
    return null;
  }
  const role = parseAutoDelegationRole({ role: confinedRole });
  if (role === null) {
    return null;
  }
  return roleToolFlagsOf({ role, mountRoots, isReadOnly, isWindows: isWindows() });
};
