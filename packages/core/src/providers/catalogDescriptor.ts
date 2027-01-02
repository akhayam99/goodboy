import type { CatalogModel, ModelDescriptor } from '@goodboy/types';
import { workflowModelProfile } from './workflowModelProfiles';

type Params = {
  readonly model: CatalogModel;
};

const THINKER_ONLY_KEYS: ReadonlySet<string> = new Set(['fable-5', 'fable-5.1', 'fable-5.2']);

export const WEIGHT_BY_KEY: Readonly<Record<string, number>> = {
  'opus-5.6': 89,
  'opus-5.5': 88,
  'opus-5': 85,
  'fable-5.2': 96,
  'fable-5.1': 95,
  'fable-5': 90,
  'opus-4.8': 80,
  'opus-4.7': 75,
  'opus-4.6': 60,
  'sonnet-5.6': 18,
  'sonnet-5.5': 17,
  'sonnet-5': 16,
  'sonnet-4.6': 15,
  'sonnet-4.5': 14,
  'haiku-5.5': 8,
  'haiku-4.5': 5,
  'gpt-6': 29,
  'gpt-6.2-astra': 28,
  'gpt-6.2-sol': 28,
  'gpt-6.3-astra': 28,
  'gpt-6.1-terra': 28,
  'gpt-6.1-sol': 28,
  'gpt-6-sol': 28,
  'gpt-6-luna': 19,
  'gpt-5.6': 28,
  'gpt-5.6-sol': 28,
  'gpt-5.6-terra': 24,
  'gpt-5.6-luna': 18,
  'gpt-5.5': 25,
  'gpt-5.4': 22,
  'composer-2.5': 12,
  auto: 4,
  'gemini-4-neon': 27,
  'gemini-4-carbon': 24,
  'gemini-4-argon': 21,
  'gemini-helium': 9,
  'gemini-4-hydrogen': 9,
  'gemini-3.1-pro': 20,
  'gemini-3.8-flash': 5,
  'gemini-3.7-flash': 5,
  'gemini-3.6-flash': 5,
  'gemini-3.5-flash': 5,
  'gemini-3.5-flash-lite': 4,
  'gemini-3-flash': 5,
  'kimi-k3.1-pro': 13,
  'kimi-k3.1-pro-highspeed': 13,
  'kimi-k3': 12,
  'kimi-k2.7-code': 11,
  'grok-4.7': 14,
  'grok-4.6': 13,
  'glm-5.2': 11,
  'gpt-6-astra': 29,
  'gpt-5.3-codex': 19,
  'muse-spark-1.3': 7,
  'big-pickle': 12,
  'mimo-v2.6-flash': 8,
  'nemotron-3.5-lightning': 6,
  'flint-v1.1': 6,
  'muse-ember-1.1': 7,
  'subq-savant-1.4': 6,
  'hy4-flash': 6,
  iceman: 6,
  'nemotron-3.5-super-vl': 6,
  'deepseek-v4-pro': 9,
  'deepseek-v4.1-flash': 6,
  'deepseek-v4-flash': 5,
  'kimi-k2.7-code-highspeed': 11,
  'kimi-k2.6': 10,
  'kimi-k2.5': 9,
  'kimi-k2': 8,
  'glm-5.4': 12,
  'glm-5.3': 12,
  'glm-5.1': 10,
  'glm-5': 8,
  'grok-4.5': 12,
  'grok-4.3': 11,
};

const effortFor = ({ model }: Params) => {
  switch (model.provider) {
    case 'anthropic':
    case 'codex':
    case 'gemini':
    case 'copilot':
    case 'opencode':
    case 'openrouter':
    case 'moonshot':
    case 'custom':
    case 'acp':
      return model.efforts.length > 0 ? model.efforts : null;
    case 'cursor': {
      const efforts = model.combos.map((combo) => combo.effort).filter((effort) => effort != null);
      return efforts.length > 0 ? Array.from(new Set(efforts)) : null;
    }
    default: {
      const exhaustive: never = model;
      throw new Error(`unknown catalog model: ${String(exhaustive)}`);
    }
  }
};

const variantLabelFor = ({ model }: Params): string => {
  const { version, checkpoint } = model.presentation;
  return checkpoint == null ? version : `${version} ${checkpoint}`;
};

export const catalogDescriptor = ({ model }: Params): ModelDescriptor => {
  const family = model.presentation.family;
  return {
    id: model.key,
    tier: model.tier,
    contextWindow: model.contextWindow,
    ...(model.autoCompactWindow !== undefined && { autoCompactWindow: model.autoCompactWindow }),
    family,
    subfamily: model.presentation.group,
    label: model.label,
    variantLabel: variantLabelFor({ model }),
    costTier: model.presentation.costTier,
    weight: WEIGHT_BY_KEY[model.key] ?? 10,
    effort: effortFor({ model }),
    thinkerOnly: THINKER_ONLY_KEYS.has(model.key),
    routingProfile: workflowModelProfile({ provider: model.provider, model: model.key }),
  };
};
