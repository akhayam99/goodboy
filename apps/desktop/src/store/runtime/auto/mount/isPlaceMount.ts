import { projectIdOfPlace } from '@goodboy/core/auto';

type Params = Readonly<{
  mount: Readonly<{ id: string }>;
}>;

export const isPlaceMount = ({ mount }: Params): boolean =>
  projectIdOfPlace({ placeId: mount.id }) !== null;
