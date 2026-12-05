import { addCustomProvider } from './addCustomProvider';
import { loadCustomProviders } from './loadCustomProviders';
import { removeCustomProvider } from './removeCustomProvider';
import { updateCustomProviderModels } from './updateCustomProviderModels';
import type { SliceDeps } from '../../slice-types';

export const createCustomProvidersSlice = ({ set, get }: SliceDeps) => ({
  loadCustomProviders: loadCustomProviders({ set }),
  addCustomProvider: addCustomProvider({ set, get }),
  removeCustomProvider: removeCustomProvider({ set, get }),
  updateCustomProviderModels: updateCustomProviderModels({ set, get }),
});
