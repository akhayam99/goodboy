import type { CacheEfficiencyEntry, NudgeOutcomeCount } from '@goodboy/db';
import { countNoun } from '../../../shared/utils/countNoun';

type CacheReuseParams = {
  readonly entries: ReadonlyArray<CacheEfficiencyEntry>;
};

type ModelTipsParams = {
  readonly outcomes: ReadonlyArray<NudgeOutcomeCount>;
};

type ModelTips = {
  readonly total: number;
  readonly taken: string;
  readonly hint: string;
};

export const cacheReuseOf = ({ entries }: CacheReuseParams): string | null => {
  const input = entries.reduce((sum, entry) => sum + entry.inputTokens, 0);
  if (input === 0) {
    return null;
  }
  const cached = entries.reduce((sum, entry) => sum + entry.cachedInputTokens, 0);
  return `${Math.round((cached / input) * 100)}%`;
};

export const modelTipsOf = ({ outcomes }: ModelTipsParams): ModelTips => {
  const total = outcomes.reduce((sum, entry) => sum + entry.count, 0);
  const accepted = outcomes.find((entry) => entry.outcome === 'accepted')?.count ?? 0;
  return {
    total,
    taken: total === 0 ? '' : `${Math.round((accepted / total) * 100)}%`,
    hint: countNoun({ count: total, one: 'tip' }),
  };
};
