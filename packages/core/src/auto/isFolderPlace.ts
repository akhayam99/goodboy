import { projectIdOfPlace } from './projectIdOfPlace';

type Params = Readonly<{
  mount: Readonly<{ id: string }>;
}>;

export const isFolderPlace = ({ mount }: Params): boolean =>
  projectIdOfPlace({ placeId: mount.id }) !== null;
