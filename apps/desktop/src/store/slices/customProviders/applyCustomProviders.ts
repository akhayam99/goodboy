import { setCustomProviders } from '@goodboy/core/providers';
import type { CustomProvider } from '@goodboy/types';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly providers: ReadonlyArray<CustomProvider>;
};

export const applyCustomProviders = ({ set, providers }: Params): void => {
  setCustomProviders({ providers });
  set({ customProviders: providers, isCustomProvidersLoaded: true });
};
