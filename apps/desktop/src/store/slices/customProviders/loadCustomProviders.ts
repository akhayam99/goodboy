import { setCustomModelsKeptOff } from '@goodboy/core/providers';
import { listCustomProviders } from '@goodboy/db/custom-provider';
import { tauriDatabase } from '../../../shared/lib/db';
import { applyCustomProviders } from './applyCustomProviders';
import { readModelsKeptOff } from './readModelsKeptOff';
import type { SetFn } from './types';

type Deps = {
  readonly set: SetFn;
};

export const loadCustomProviders =
  ({ set }: Deps) =>
  async (): Promise<void> => {
    const providers = await listCustomProviders({ db: tauriDatabase });
    setCustomModelsKeptOff({ keys: await readModelsKeptOff({ providers }) });
    applyCustomProviders({ set, providers });
  };
