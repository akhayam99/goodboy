import type { SliceDeps } from '../../slice-types';
import { readMailAccounts } from './readMailAccounts';
import { readMailHides } from './readMailHides';
import { readMailMarks } from './readMailMarks';

export const loadMailAccounts = ({ set, get }: SliceDeps) => {
  return async (): Promise<void> => {
    await readMailAccounts({ set, get });
    await readMailMarks({ set, get });
    await readMailHides({ set, get });
  };
};
