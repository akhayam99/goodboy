import type { CatalogModel } from '@goodboy/types';
import { readCustomProviders } from './customCatalog';

export type CustomService = {
  readonly id: string;
  readonly name: string;
  readonly title: string;
};

type Params = {
  readonly model: CatalogModel;
};

export const customServiceOf = ({ model }: Params): CustomService | null => {
  if (!('customProviderId' in model)) {
    return null;
  }
  const { customProviderId: id, customProviderTitle: title } = model;
  const name = readCustomProviders().find((provider) => provider.id === id)?.name ?? title;
  return { id, name, title };
};
