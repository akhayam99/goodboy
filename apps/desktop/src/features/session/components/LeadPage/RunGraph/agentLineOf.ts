import type { AutoDelegation } from '@goodboy/db';
import type { Agent, OpenQuestion } from '@goodboy/types';
import { delegationReasonTextOf } from '../../../../auto/delegationReasonTextOf';
import type { RunGraph, RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { plainSentenceOf } from '../../../work/plainSentenceOf';
import { stoppedPhraseOf } from '../../../../live-state/stoppedPhraseOf';
import { withFullStopOf } from '../../../../auto/chat/withFullStopOf';
import { sentenceCase } from '../../../../../shared/utils/sentenceCase';
import { rowConditionOf } from '../../../work/rowConditionOf';

type Params = {
  readonly row: RunGraphRow;
  readonly graph: Pick<RunGraph, 'rowByKey'>;
  readonly delegation: Pick<AutoDelegation, 'reason'> | null;
  readonly question: Pick<OpenQuestion, 'text'> | null;
  readonly stoppedBy: Agent['stoppedBy'] | null;
  readonly isRepaired: boolean;
};

export type AgentLine = Readonly<{
  text: string | null;
}>;

type StoppedParams = Pick<Params, 'stoppedBy'> & {
  readonly reason: string | null;
};

const stoppedTextOf = ({ stoppedBy, reason }: StoppedParams): string | null => {
  if (stoppedBy === 'you') {
    return 'You stopped it.';
  }
  return stoppedBy == null ? reason : stoppedPhraseOf({ by: stoppedBy, isLong: true });
};

type SaidParams = Pick<Params, 'row'>;

const plainReasonOf = ({ row }: SaidParams): string | null =>
  row.kind === 'refusal' || row.replacedByKey !== null || row.story.firstLine === null
    ? null
    : plainSentenceOf({ text: row.story.firstLine });

type RepairParams = Pick<Params, 'row' | 'graph' | 'isRepaired'>;

const repairTextOf = ({ row, graph, isRepaired }: RepairParams): string | null => {
  const later = row.replacedByKey === null ? undefined : graph.rowByKey.get(row.replacedByKey);
  if (later !== undefined) {
    return `The Lead tried again with ${later.noun} ${later.number}.`;
  }
  return isRepaired ? 'It was put right later.' : null;
};

export const agentLineOf = ({
  row,
  graph,
  delegation,
  question,
  stoppedBy,
  isRepaired,
}: Params): AgentLine | null => {
  const reason = delegationReasonTextOf({ reason: delegation?.reason ?? null });
  const condition = rowConditionOf({ row });
  switch (condition) {
    case 'needsYou':
      return { text: question?.text ?? reason };
    case 'notOk': {
      const why =
        row.refusal === null
          ? (reason ?? plainReasonOf({ row }))
          : withFullStopOf({ text: sentenceCase({ text: row.refusal.reason }) });
      const repair = repairTextOf({ row, graph, isRepaired });
      const text = [why, repair].filter((part) => part !== null).join(' ');
      return { text: text === '' ? null : text };
    }
    case 'stopped':
      return { text: stoppedTextOf({ stoppedBy, reason }) };
    case 'running':
    case 'skipped':
      return { text: null };
    case 'waiting':
    case 'done':
      return null;
    default: {
      const exhaustive: never = condition;
      return exhaustive;
    }
  }
};
