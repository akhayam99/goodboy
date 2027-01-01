import type { FolderGitProbe } from '@goodboy/types';
import { folderGitProbe } from '../../../shared/lib/folderGit';
import { startingPlaceOf, type StartingPlace } from './startingPlaceOf';

type Params = Readonly<{
  path: string;
}>;

export type StartingRead = StartingPlace & Readonly<{ probe: FolderGitProbe }>;

export const readStartingPlace = async ({ path }: Params): Promise<StartingRead> => {
  const probe = await folderGitProbe({ path });
  return { ...startingPlaceOf({ probe }), probe };
};
