import { listCustomProviders } from '@goodboy/db/custom-provider';
import { tauriDatabase } from '../../../shared/lib/db';
import { applyCustomProviders } from './applyCustomProviders';
import type { SetFn } from './types';

type Deps = {
  readonly set: SetFn;
};

export const loadCustomProviders =
  ({ set }: Deps) =>
  async (): Promise<void> => {
    const providers = await listCustomProviders({ db: tauriDatabase });
    applyCustomProviders({ set, providers });
  };
