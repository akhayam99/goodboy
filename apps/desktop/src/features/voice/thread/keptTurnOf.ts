import type { Plan } from '../../commands/plan';
import { MAIL_NOT_KEPT } from './MAIL_NOT_KEPT';
import { MAIL_STEP_NOT_KEPT } from './MAIL_STEP_NOT_KEPT';
import type { VoiceTurnInput } from './voiceTurnInput';

type Params = {
  readonly turn: VoiceTurnInput;
  readonly plan: Plan | null;
  readonly isMailRead: boolean;
};

export const keptTurnOf = ({ turn, plan, isMailRead }: Params): VoiceTurnInput => {
  if (!isMailRead) {
    return turn;
  }
  const { answer: _answer, asked, steps, ...rest } = turn;
  return {
    ...rest,
    headline: MAIL_NOT_KEPT,
    outcome:
      plan?.steps.some(({ status }) => status === 'failed') === true
        ? MAIL_STEP_NOT_KEPT
        : rest.outcome,
    refs: [],
    ...(steps !== undefined && {
      steps: steps.map((line, index) =>
        plan?.steps[index]?.status === 'done' ? line : MAIL_STEP_NOT_KEPT,
      ),
    }),
    ...(asked !== undefined && { asked: { ...asked, question: MAIL_NOT_KEPT, options: [] } }),
  };
};
