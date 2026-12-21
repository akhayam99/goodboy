import type { HiddenModels } from '@goodboy/core/providers';
import type { AppStore } from '../../store';
import { withUnavailableModels } from '../../runtime/models/withUnavailableModels';
import { selectHiddenModels } from '../settings/selectHiddenModels';
import { selectRefusedModels, type RefusedModelsState } from './selectRefusedModels';

type Params = {
  readonly state: Pick<AppStore, 'settings'> & RefusedModelsState;
};

export const selectBlockedModels = ({ state }: Params): HiddenModels =>
  withUnavailableModels({
    hidden: selectHiddenModels({ state }),
    unavailable: selectRefusedModels({ state }),
  });
