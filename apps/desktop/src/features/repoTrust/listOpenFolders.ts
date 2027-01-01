import { listMountPathOwnership } from '@goodboy/db';
import { tauriDatabase } from '../../shared/lib/db';

type OpenFolders = Awaited<ReturnType<typeof listMountPathOwnership>>;

export const listOpenFolders = async (): Promise<OpenFolders> => {
  const mounts = await listMountPathOwnership(tauriDatabase);
  return mounts.filter((mount) => !mount.isSessionDeleted && !mount.isSessionArchived);
};
