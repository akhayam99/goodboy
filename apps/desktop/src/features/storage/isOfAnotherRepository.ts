import type { StorageFolder } from '../../store/slices/storage/types';

type Params = {
  readonly folder: StorageFolder;
};

export const isOfAnotherRepository = ({ folder }: Params): boolean =>
  folder.facts?.reasons.includes('different-repository') === true;
