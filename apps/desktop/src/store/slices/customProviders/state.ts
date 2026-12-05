import type { CustomProvider } from '@goodboy/types';

export type CustomProvidersState = {
  readonly customProviders: ReadonlyArray<CustomProvider>;
  readonly isCustomProvidersLoaded: boolean;
};

export const customProvidersInitialState: CustomProvidersState = {
  customProviders: [],
  isCustomProvidersLoaded: false,
};
