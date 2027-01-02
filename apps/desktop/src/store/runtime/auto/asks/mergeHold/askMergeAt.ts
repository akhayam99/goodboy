import type { SessionId } from '@goodboy/types';
import type { AgentVerbContext } from '../../verbContext';
import { runAutoMergeNoteOf } from '../runAutoMergeNoteOf';
import { AUTO_MERGE_REFUSED } from '../runMergeOf';
import { mergeChoiceNowOf } from './mergeChoiceNowOf';
import type { MergeHold } from './mergeHoldsOf';
import { writeMerge } from './writeMerge';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly hold: MergeHold;
  readonly sha: string;
  readonly via: Readonly<{ sessionId: SessionId; mountId: string }>;
};

export const askMergeAt = async ({ ctx, hold, sha, via }: Params): Promise<void> => {
  const { delegation, merge, number } = hold;
  const { method } = merge;
  const choice = await mergeChoiceNowOf({ ctx, delegation });
  if (choice === 'off') {
    await writeMerge({
      ctx,
      hold,
      next: { state: 'off', method, sha: merge.sha },
      message: AUTO_MERGE_REFUSED,
    });
    return;
  }
  if (choice === 'on') {
    const message = await runAutoMergeNoteOf({ ctx, method, ...via, number, sha });
    await writeMerge({ ctx, hold, next: null, message });
    return;
  }
  if (merge.sha !== sha) {
    await writeMerge({
      ctx,
      hold,
      next: { state: 'asked', method, sha, ...(merge.rule !== undefined && { rule: merge.rule }) },
    });
  }
};
