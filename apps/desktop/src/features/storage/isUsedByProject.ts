import type { StorageFolder } from '../../store/slices/storage/types';

type Params = {
  readonly folder: StorageFolder;
};

export const isUsedByProject = ({ folder }: Params): boolean =>
  folder.facts?.reasons.includes('used-by-project') === true;
