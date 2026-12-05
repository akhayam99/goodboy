import type { CustomModel, CustomProvider } from '@goodboy/types';
import { customModelsOf } from './customModels';

let current: ReadonlyArray<CustomModel> = [];

type Params = {
  readonly providers: ReadonlyArray<CustomProvider>;
};

export const setCustomProviders = ({ providers }: Params): void => {
  current = providers.flatMap((provider) => customModelsOf({ provider }));
};

export const readCustomCatalog = (): ReadonlyArray<CustomModel> => current;
