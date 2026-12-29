import { placeKeyOf } from '@goodboy/types/helpers';

type Params = {
  readonly path: string;
  readonly other: string;
};

export const isSamePlace = ({ path, other }: Params): boolean =>
  placeKeyOf({ path }) === placeKeyOf({ path: other });
