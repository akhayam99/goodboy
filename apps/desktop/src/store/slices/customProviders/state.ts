import type { CustomProvider, CustomProviderId } from '@goodboy/types';

export type CustomProvidersState = {
  readonly customProviders: ReadonlyArray<CustomProvider>;
  readonly olderCustomProviderIds: ReadonlyArray<CustomProviderId>;
  readonly isCustomProvidersLoaded: boolean;
};

export const customProvidersInitialState: CustomProvidersState = {
  customProviders: [],
  olderCustomProviderIds: [],
  isCustomProvidersLoaded: false,
};
