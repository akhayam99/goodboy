import { WorkspaceSectionScene } from '../workspace-page/WorkspaceSectionScene';
import { AddedProviderFormScene } from './AddedProviderFormScene';
import { AddedProviderPickerScene } from './AddedProviderPickerScene';
import { seedAddedProviders } from './addedProviderSeed';

const seedModels = (): void => {
  seedAddedProviders();
};

export const ADDED_PROVIDER_SCENES = {
  'added-provider-form': AddedProviderFormScene,
  'added-provider-models': () => <WorkspaceSectionScene section="models" seed={seedModels} />,
  'added-provider-picker': AddedProviderPickerScene,
};
