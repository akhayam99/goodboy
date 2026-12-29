import { listCustomProviders } from '@goodboy/db/custom-provider';
import { tauriDatabase } from '../../../shared/lib/db';
import { applyCustomProviders } from './applyCustomProviders';
import { readOlderProviderIds } from './readOlderProviderIds';
import type { SetFn } from './types';

type Deps = {
  readonly set: SetFn;
};

export const loadCustomProviders =
  ({ set }: Deps) =>
  async (): Promise<void> => {
    const providers = await listCustomProviders({ db: tauriDatabase });
    const olderIds = await readOlderProviderIds({ providers });
    applyCustomProviders({ set, providers, olderIds });
  };
