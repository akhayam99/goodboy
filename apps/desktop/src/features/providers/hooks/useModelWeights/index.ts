import { useState } from 'react';
import { weightClassOf, withModelsVisible, MODEL_CATALOGS } from '@goodboy/core/providers';
import { formatError } from '@goodboy/ui';
import type { ModelKey, ProviderId, WorkspaceId } from '@goodboy/types';
import type { ModelWeights, WeightClass } from '@goodboy/types/weights';
import { useAppStore } from '../../../../store';
import { useHiddenModels, useSaveHiddenModels } from '../useHiddenModels';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type MoveParams = {
  readonly provider: ProviderId;
  readonly key: ModelKey;
  readonly weight: WeightClass;
};

type SwitchParams = {
  readonly provider: ProviderId;
  readonly key: ModelKey;
  readonly isOn: boolean;
};

type ModelParams = Pick<MoveParams, 'provider' | 'key'>;

type WriteWeightsParams = {
  readonly next: ModelWeights | null;
};

type WriteParams = ModelParams & {
  readonly weight: WeightClass | null;
};

const weightIdOf = ({ provider, key }: ModelParams): string => `${provider}:${key}`;

const shippedWeightOf = ({ provider, key }: ModelParams): WeightClass | null => {
  const model = MODEL_CATALOGS[provider].find((entry) => entry.key === key);
  return model === undefined ? null : weightClassOf({ model });
};

export const useModelWeights = ({ workspaceId }: Params) => {
  const weights = useAppStore(
    (state) => state.workspaceOverrides[workspaceId]?.modelWeights ?? null,
  );
  const patchWorkspaceOverrides = useAppStore((state) => state.patchWorkspaceOverrides);
  const hidden = useHiddenModels();
  const saveHidden = useSaveHiddenModels();
  const [error, setError] = useState<string | null>(null);

  const writeWeights = async ({ next }: WriteWeightsParams) => {
    setError(null);
    try {
      await patchWorkspaceOverrides({ workspaceId, patch: { modelWeights: next } });
    } catch (caught) {
      setError(formatError(caught));
    }
  };

  const write = ({ provider, key, weight }: WriteParams) => {
    const current = useAppStore.getState().workspaceOverrides[workspaceId]?.modelWeights ?? {};
    const id = weightIdOf({ provider, key });
    const rest = Object.fromEntries(Object.entries(current).filter(([held]) => held !== id));
    const next = weight === null ? rest : { ...rest, [id]: weight };
    return writeWeights({ next: Object.keys(next).length > 0 ? next : null });
  };

  const move = ({ provider, key, weight }: MoveParams) =>
    write({
      provider,
      key,
      weight: weight === shippedWeightOf({ provider, key }) ? null : weight,
    });

  const restore = ({ provider, key }: ModelParams) => write({ provider, key, weight: null });

  const reset = () => writeWeights({ next: null });

  const setOn = async ({ provider, key, isOn }: SwitchParams) => {
    setError(null);
    try {
      await saveHidden(withModelsVisible({ provider, hidden, keys: [key], visible: isOn }));
    } catch (caught) {
      setError(formatError(caught));
    }
  };

  return { weights, hidden, error, move, restore, reset, setOn };
};
