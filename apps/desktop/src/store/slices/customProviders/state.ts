import type { CustomProvider } from '@goodboy/types';

export type CustomProvidersState = {
  readonly customProviders: ReadonlyArray<CustomProvider>;
};

export const customProvidersInitialState: CustomProvidersState = {
  customProviders: [],
};
