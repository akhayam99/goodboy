import type { ProviderName } from '@goodboy/types';
import { claudePriceOf } from './claude/cost';
import { CODEX_PRICES } from './codex/cost';
import { MODEL_CATALOGS } from './catalogs';
import { GEMINI_PRICES } from './gemini/cost';

export type CostCoverage = 'measured' | 'approximate' | 'unpriced';

type Params = {
  readonly provider: ProviderName;
  readonly model: string;
};

export const costCoverage = ({ provider, model }: Params): CostCoverage => {
  switch (provider) {
    case 'anthropic': {
      const price = claudePriceOf({ model });
      if (price == null) {
        return 'approximate';
      }
      return price.assumed === true ? 'approximate' : 'measured';
    }
    case 'codex':
      return CODEX_PRICES[model] != null ? 'measured' : 'unpriced';
    case 'gemini': {
      const price = GEMINI_PRICES[model];
      if (price == null) {
        return 'unpriced';
      }
      return price.assumed === true ? 'approximate' : 'measured';
    }
    case 'cursor':
      return 'approximate';
    case 'custom':
      return MODEL_CATALOGS.custom.some(
        (entry) => (entry.cliId === model || entry.key === model) && entry.price != null,
      )
        ? 'measured'
        : 'unpriced';
    case 'copilot':
    case 'acp':
    case 'opencode':
    case 'openrouter':
    case 'moonshot':
    case 'openai':
      return 'unpriced';
    default: {
      const exhaustive: never = provider;
      return exhaustive;
    }
  }
};
