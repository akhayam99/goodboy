import type { ModelSelection, ProviderId } from '@goodboy/types';
import { MODEL_CATALOGS } from './catalogs';
import { defaultTurnModel } from './defaultTurnModel';

type Params = {
  readonly provider: ProviderId;
  readonly tier?: 'turn' | 'cheap';
};

export const defaultModelSelection = ({ provider, tier = 'turn' }: Params): ModelSelection => {
  const catalog = MODEL_CATALOGS[provider];
  const model =
    tier === 'turn'
      ? defaultTurnModel({ provider })
      : (catalog.find((candidate) => candidate.tier === tier) ?? defaultTurnModel({ provider }));
  switch (model.provider) {
    case 'anthropic':
    case 'gemini':
    case 'copilot':
    case 'opencode':
    case 'openrouter':
    case 'moonshot':
    case 'custom':
    case 'acp':
      return { key: model.key, effort: model.defaultEffort };
    case 'codex':
      return {
        key: model.key,
        effort: model.defaultEffort,
        variant: model.variants[0]?.id,
      };
    case 'cursor': {
      const combo = model.combos[0];
      return {
        key: model.key,
        ...(combo?.effort != null && { effort: combo.effort }),
        toggles: {
          thinking: combo?.thinking ?? false,
          fast: combo?.fast ?? false,
        },
      };
    }
    default: {
      const exhaustive: never = model;
      throw new Error(`unknown catalog model: ${String(exhaustive)}`);
    }
  }
};
