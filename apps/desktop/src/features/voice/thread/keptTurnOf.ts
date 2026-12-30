import type { Plan } from '../../commands/plan';
import { hasConsentRead } from '../privateReads/hasConsentRead';
import { notKeptLineOf } from '../privateReads/notKeptLineOf';
import type { PrivateReadId } from '../privateReads/privateReadTypes';
import { stepNotKeptLineOf } from '../privateReads/stepNotKeptLineOf';
import { namedTurnOf } from './namedTurnOf';
import type { VoiceTurnInput } from './voiceTurnInput';

type Params = {
  readonly turn: VoiceTurnInput;
  readonly plan: Plan | null;
  readonly reads: ReadonlyArray<PrivateReadId>;
};

export const keptTurnOf = ({ turn, plan, reads }: Params): VoiceTurnInput => {
  if (reads.length === 0) {
    return turn;
  }
  if (hasConsentRead({ reads })) {
    return namedTurnOf({ turn, plan, reads });
  }
  const { answer: _answer, asked, steps, ...rest } = turn;
  const line = notKeptLineOf({ reads });
  const stepLine = stepNotKeptLineOf({ reads });
  return {
    ...rest,
    headline: line,
    outcome:
      plan?.steps.some(({ status }) => status === 'failed') === true ? stepLine : rest.outcome,
    refs: [],
    ...(steps !== undefined && {
      steps: steps.map((text, index) => (plan?.steps[index]?.status === 'done' ? text : stepLine)),
    }),
    ...(asked !== undefined && { asked: { ...asked, question: line, options: [] } }),
  };
};
