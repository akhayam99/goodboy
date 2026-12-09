import {
  MODEL_CATALOGS,
  resolveStoredModelSelection,
  weightClassOf,
  type ModelWeightOverrides,
} from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';

type Params = {
  readonly provider: ProviderId | '' | null | undefined;
  readonly model: string | null | undefined;
  readonly overrides?: ModelWeightOverrides | null;
};

export const weightOfPin = ({ provider, model, overrides = null }: Params): WeightClass | null => {
  if (provider == null || provider === '' || model == null || model === '') {
    return null;
  }
  const { selection, report } = resolveStoredModelSelection({ provider, id: model });
  if (report?.kind === 'unknown') {
    return null;
  }
  const entry = MODEL_CATALOGS[provider].find((candidate) => candidate.key === selection.key);
  return entry === undefined ? null : weightClassOf({ model: entry, overrides });
};
