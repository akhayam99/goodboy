import { brandId, type MountId } from '@goodboy/types';

type Params = {
  readonly name: string;
};

export const storyMountIdOf = ({ name }: Params): MountId =>
  brandId<MountId>({ value: `demo-story-mount-${name}` });
