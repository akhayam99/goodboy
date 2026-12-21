import type { HiddenModels } from '@goodboy/core/providers';
import { withUnavailableModels } from '../../runtime/models/withUnavailableModels';
import { selectRefusedModels, type RefusedModelsState } from './selectRefusedModels';

type Params = {
  readonly state: RefusedModelsState;
};

export const selectNoAccessModels = ({ state }: Params): HiddenModels =>
  withUnavailableModels({ hidden: {}, unavailable: selectRefusedModels({ state }) });
