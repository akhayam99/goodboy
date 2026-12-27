import {
  importToolLabelOf,
  importToolOfRunId,
  isImportedRunId,
} from '@goodboy/core/session-import';
import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { TurnEvent } from '@goodboy/types';
import { estimateTokens } from '../../../../shared/utils/estimate-tokens';
import { pickPriorTurns } from '../preamble';

type Params = {
  readonly transcripts: ReadonlyArray<TurnEvent>;
  readonly maxTokens: number;
};

const INTRO =
  'The user imported this earlier conversation and continues from it. Use it as background. The files may have changed since.';
const MAX_FITTING_PASSES = 4;
const LONG_BACKTICK_RUN = /`{9,}/g;
const SHORT_BACKTICK_RUN = '`'.repeat(8);

export const importedHistoryBlock = ({ transcripts, maxTokens }: Params): string => {
  const imported = transcripts.filter((event) => isImportedRunId({ runId: event.runId }));
  const tool = importToolOfRunId({ runId: imported[0]?.runId });
  if (tool === null) {
    return '';
  }
  const label = importToolLabelOf({ tool });
  let room = maxTokens;
  for (let pass = 0; pass < MAX_FITTING_PASSES; pass += 1) {
    const { body } = pickPriorTurns({ transcripts: imported, maxTokens: room });
    if (body === '') {
      return '';
    }
    const block = [
      `## imported conversation (from ${label}, most recent last)`,
      INTRO,
      untrustedBlock({
        source: `a ${label} session file`,
        text: body.replace(LONG_BACKTICK_RUN, SHORT_BACKTICK_RUN),
      }),
    ].join('\n');
    const over = estimateTokens(block) - maxTokens;
    if (over <= 0) {
      return block;
    }
    room -= over;
  }
  return '';
};
