import type { VoiceTurnItem } from '@goodboy/types';
import type { Plan } from '../../commands/plan';
import { lookLabelOf } from '../loop/lookLabelOf';
import { stepResultOf } from '../loop/stepResultOf';
import type { VoiceTurnInput } from './voiceTurnInput';

type Params = {
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly plan: Plan | null;
};

type TurnMemory = Pick<VoiceTurnInput, 'reads' | 'steps' | 'answer'>;

export const turnMemoryOf = ({ items, plan }: Params): TurnMemory => {
  const reads = items.flatMap((item) =>
    item.kind === 'read' ? [`${lookLabelOf({ tool: item.tool })}: ${item.concluded}`] : [],
  );
  const steps = (plan?.steps ?? []).map((step) => stepResultOf({ step }).text);
  const answers = items.flatMap((item) => (item.kind === 'answer' ? [item.markdown] : []));
  const answer = answers[answers.length - 1];
  return { reads, steps, ...(answer === undefined ? {} : { answer }) };
};
