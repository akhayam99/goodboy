import type { CustomModel, CustomProvider } from '@goodboy/types';
import { customModelsOf } from './customModels';

let currentProviders: ReadonlyArray<CustomProvider> = [];
let currentModels: ReadonlyArray<CustomModel> = [];

type Params = {
  readonly providers: ReadonlyArray<CustomProvider>;
};

export const setCustomProviders = ({ providers }: Params): void => {
  currentProviders = providers;
  currentModels = providers.flatMap((provider) => customModelsOf({ provider }));
};

export const readCustomCatalog = (): ReadonlyArray<CustomModel> => currentModels;

export const readCustomProviders = (): ReadonlyArray<CustomProvider> => currentProviders;
