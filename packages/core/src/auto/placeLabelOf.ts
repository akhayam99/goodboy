import { isFolderPlace } from './isFolderPlace';

type Params = Readonly<{
  mount: Readonly<{ id: string; mountName: string | null; branch: string }>;
  suffix?: string;
}>;

export const placeLabelOf = ({ mount, suffix = '' }: Params): string => {
  const where = isFolderPlace({ mount }) ? 'in its folder' : `branch ${mount.branch}`;
  return `${mount.id} (${mount.mountName ?? 'unnamed'}, ${where}${suffix})`;
};
