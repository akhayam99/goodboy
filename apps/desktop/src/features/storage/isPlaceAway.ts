import type { StorageFolder } from '../../store/slices/storage/types';

type Params = {
  readonly folder: StorageFolder;
};

export const isPlaceAway = ({ folder }: Params): boolean =>
  folder.facts?.reasons.includes('place-away') === true;
