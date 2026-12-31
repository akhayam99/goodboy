import { isFolderPlace } from './isFolderPlace';
import type { AutoDelegationRole } from './roles';

const HOST_ROLES: ReadonlyArray<AutoDelegationRole> = ['git', 'scribe'];

type Params = Readonly<{
  role: AutoDelegationRole;
  mount: Readonly<{ id: string; mountName: string | null; diskState: string }>;
}>;

export const folderPlaceRefusalOf = ({ role, mount }: Params): string | null => {
  if (!isFolderPlace({ mount })) {
    return null;
  }
  const name = mount.mountName ?? 'This project';
  if (HOST_ROLES.includes(role)) {
    return `${name} is not online, so there is no pull request or branch to change.`;
  }
  return mount.diskState === 'missing'
    ? `The folder of ${name} is gone. The user has to choose it again.`
    : null;
};
