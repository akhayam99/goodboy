import {
  modelsOffByOldRule,
  setCustomModelsKeptOff,
  setCustomProviders,
} from '@goodboy/core/providers';
import type { CustomProvider, CustomProviderId } from '@goodboy/types';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly providers: ReadonlyArray<CustomProvider>;
  readonly olderIds: ReadonlyArray<CustomProviderId>;
};

export const applyCustomProviders = ({ set, providers, olderIds }: Params): void => {
  const older = providers.filter((provider) => olderIds.includes(provider.id));
  setCustomModelsKeptOff({ keys: modelsOffByOldRule({ providers: older }) });
  setCustomProviders({ providers });
  set({
    customProviders: providers,
    olderCustomProviderIds: olderIds,
    isCustomProvidersLoaded: true,
  });
};
