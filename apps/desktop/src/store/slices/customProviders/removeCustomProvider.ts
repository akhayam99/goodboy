import { deleteCustomProvider } from '@goodboy/db/custom-provider';
import type { CustomProviderId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { tauriDatabase } from '../../../shared/lib/db';
import { customSecretKey } from './customSecretKey';
import { applyCustomProviders } from './applyCustomProviders';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type Params = {
  readonly id: CustomProviderId;
};

export const removeCustomProvider =
  ({ set, get }: Deps) =>
  async ({ id }: Params): Promise<void> => {
    await invokeCommand('secret_delete', { key: customSecretKey({ id }) });
    await deleteCustomProvider({ db: tauriDatabase, id });
    applyCustomProviders({
      set,
      providers: get().customProviders.filter((provider) => provider.id !== id),
      olderIds: get().olderCustomProviderIds,
    });
    void get().refreshProviders();
  };
