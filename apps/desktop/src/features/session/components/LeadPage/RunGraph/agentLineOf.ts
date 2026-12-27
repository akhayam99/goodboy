import type { AutoDelegation } from '@goodboy/db';
import type { Agent, OpenQuestion } from '@goodboy/types';
import { NAMES } from '../../../../../shared/utils/names';
import { delegationReasonTextOf } from '../../../../auto/delegationReasonTextOf';
import type { RunGraph, RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import type { AnswerPart } from '../../../work/answerPartsOf';
import { plainSentenceOf } from '../../../work/plainSentenceOf';
import { withFullStopOf } from '../../../../auto/chat/withFullStopOf';
import { sentenceCase } from '../../../../../shared/utils/sentenceCase';
import { rowConditionOf } from '../../../work/rowConditionOf';
import { stoppedTextOf } from '../../../work/stoppedTextOf';

type Params = {
  readonly row: RunGraphRow;
  readonly graph: Pick<RunGraph, 'rowByKey'>;
  readonly delegation: Pick<AutoDelegation, 'reason'> | null;
  readonly question: Pick<OpenQuestion, 'text'> | null;
  readonly stoppedBy: Agent['stoppedBy'] | null;
  readonly repairedByKey: string | null;
};

export type AgentLine = Readonly<{
  parts: ReadonlyArray<AnswerPart>;
}>;

type TextParams = {
  readonly text: string | null;
};

type WhyParams = Pick<Params, 'row'> & {
  readonly reason: string | null;
};

type AgainParams = Pick<Params, 'row' | 'graph' | 'repairedByKey'>;

const wordsLineOf = ({ text }: TextParams): AgentLine => ({
  parts: text === null ? [] : [{ kind: 'text', text }],
});

type WordedParams = {
  readonly text: string;
};

const STOPPED = `${NAMES.stopped} `;

const withoutWordOf = ({ text }: WordedParams): string =>
  text.startsWith(STOPPED) ? text.slice(STOPPED.length) : text;

const whyOf = ({ row, reason }: WhyParams): ReadonlyArray<AnswerPart> => {
  const own =
    row.refusal === null
      ? reason
      : withFullStopOf({ text: sentenceCase({ text: row.refusal.reason }) });
  if (own !== null) {
    return wordsLineOf({ text: own }).parts;
  }
  return row.replacedByKey !== null || row.story.firstLine === null
    ? []
    : (plainSentenceOf({ text: row.story.firstLine }) ?? []);
};

const againTextOf = ({ row, graph, repairedByKey }: AgainParams): string | null => {
  const done = repairedByKey === null ? undefined : graph.rowByKey.get(repairedByKey);
  if (done !== undefined) {
    return `${done.noun} ${done.number} did it again and it is ok.`;
  }
  const later = row.replacedByKey === null ? undefined : graph.rowByKey.get(row.replacedByKey);
  return later === undefined ? null : `The Lead tried again with ${later.noun} ${later.number}.`;
};

export const agentLineOf = ({
  row,
  graph,
  delegation,
  question,
  stoppedBy,
  repairedByKey,
}: Params): AgentLine | null => {
  const reason = delegationReasonTextOf({ reason: delegation?.reason ?? null });
  const condition = rowConditionOf({ row });
  switch (condition) {
    case 'needsYou':
      return wordsLineOf({ text: question?.text ?? reason });
    case 'notOk': {
      const why = whyOf({ row, reason });
      const again = againTextOf({ row, graph, repairedByKey });
      return {
        parts:
          again === null
            ? why
            : [...why, { kind: 'text', text: why.length === 0 ? again : ` ${again}` }],
      };
    }
    case 'stopped':
      return wordsLineOf({
        text:
          stoppedBy == null ? reason : withoutWordOf({ text: stoppedTextOf({ by: stoppedBy }) }),
      });
    case 'running':
    case 'skipped':
      return wordsLineOf({ text: null });
    case 'waiting':
    case 'done':
      return null;
    default: {
      const exhaustive: never = condition;
      return exhaustive;
    }
  }
};
