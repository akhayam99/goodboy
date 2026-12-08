import type { ProjectId } from '@goodboy/types';
import type { SavedProjectModelsState } from './state';

export type { SetFn, GetFn } from '../../slice-types';

type DiscardSavedProjectModelsParams = {
  readonly projectId: ProjectId;
};

export type SavedProjectModelsSlice = SavedProjectModelsState & {
  loadSavedProjectModels(): Promise<void>;
  discardSavedProjectModels(params: DiscardSavedProjectModelsParams): Promise<void>;
};
