import type { SummarizerResult } from '@goodboy/core/summarizer';
import type { SlotKey } from '@goodboy/core/context';
import type { IsoDateTime, TaskModelPreference } from '@goodboy/types';
import type { SummarizerRound } from '../../summaries/state';

type Params = {
  readonly turnCount: number | null;
  readonly model: TaskModelPreference;
  readonly result: SummarizerResult;
  readonly changedSlots: ReadonlySet<SlotKey>;
  readonly finishedAt: IsoDateTime;
};

export const summarizerRoundOf = ({
  turnCount,
  model,
  result,
  changedSlots,
  finishedAt,
}: Params): SummarizerRound => ({
  finishedAt,
  mode: turnCount === null ? 'consolidate' : 'turn',
  turns: turnCount ?? 0,
  provider: model.providerId,
  model: result.model,
  effort: model.effort ?? null,
  inputTokens: result.usage.inputTokens,
  outputTokens: result.usage.outputTokens,
  costUsd: result.usage.estimatedCostUsd,
  changed: {
    goal: changedSlots.has('goal'),
    decisions: result.delta.decisionOps.length,
    summary: changedSlots.has('last_output_summary'),
  },
});
