import type { CustomModel, CustomProvider, ModelKey } from '@goodboy/types';
import { customModelsOf } from './customModels';

let currentProviders: ReadonlyArray<CustomProvider> = [];
let currentModels: ReadonlyArray<CustomModel> = [];
let currentKeptOff: ReadonlyArray<ModelKey> = [];

type Params = {
  readonly providers: ReadonlyArray<CustomProvider>;
};

type KeptOffParams = {
  readonly keys: ReadonlyArray<ModelKey>;
};

export const setCustomProviders = ({ providers }: Params): void => {
  currentProviders = providers;
  currentModels = customModelsOf({ providers });
};

export const setCustomModelsKeptOff = ({ keys }: KeptOffParams): void => {
  currentKeptOff = keys;
};

export const readCustomCatalog = (): ReadonlyArray<CustomModel> => currentModels;

export const readCustomProviders = (): ReadonlyArray<CustomProvider> => currentProviders;

export const readCustomModelsKeptOff = (): ReadonlyArray<ModelKey> => currentKeptOff;
