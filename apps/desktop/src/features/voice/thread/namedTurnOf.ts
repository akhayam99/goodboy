import type { Plan } from '../../commands/plan';
import { commandNameOf } from '../commandNameOf';
import { stepsEndOf } from '../loop/stepsEndOf';
import { notKeptLineOf } from '../privateReads/notKeptLineOf';
import type { PrivateReadId } from '../privateReads/privateReadTypes';
import { stepNotKeptLineOf } from '../privateReads/stepNotKeptLineOf';
import type { VoiceTurnInput } from './voiceTurnInput';

type Params = {
  readonly turn: VoiceTurnInput;
  readonly plan: Plan | null;
  readonly reads: ReadonlyArray<PrivateReadId>;
};

export const namedTurnOf = ({ turn, plan, reads }: Params): VoiceTurnInput => {
  const { answer: _answer, rows: _rows, asked, ...rest } = turn;
  const line = notKeptLineOf({ reads });
  const stepLine = stepNotKeptLineOf({ reads });
  const steps = (plan?.steps ?? []).map(({ commandId, status }) => ({
    status,
    text: commandNameOf({ commandId }),
  }));
  const ended = stepsEndOf({ steps });
  const retold = ended === '' ? stepLine : ended;
  const isRetold = steps.length > 0 && asked === undefined;
  return {
    ...rest,
    headline: line,
    outcome: isRetold ? retold : rest.outcome,
    refs: [],
    steps: steps.map(({ status, text }) => (status === 'done' ? `Done: ${text}` : stepLine)),
    ...(asked !== undefined && { asked: { ...asked, question: line, options: [] } }),
  };
};
