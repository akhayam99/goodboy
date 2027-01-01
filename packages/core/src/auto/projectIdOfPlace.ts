import { brandId, type ProjectId } from '@goodboy/types';

const PREFIX = 'folder:';

type Params = Readonly<{
  placeId: string;
}>;

export const projectIdOfPlace = ({ placeId }: Params): ProjectId | null => {
  if (!placeId.startsWith(PREFIX) || placeId.length === PREFIX.length) {
    return null;
  }
  return brandId<ProjectId>({ value: placeId.slice(PREFIX.length) });
};
