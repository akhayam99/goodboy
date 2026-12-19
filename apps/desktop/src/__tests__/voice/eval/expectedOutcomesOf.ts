import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { isStepConfirmGated } from './isStepConfirmGated';
import type { LoopOutcome } from './loopEvalTypes';
import type { EvalCase } from './voiceEvalTypes';

type Params = {
  readonly evalCase: EvalCase;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

const NOT_ACTING: ReadonlyArray<LoopOutcome> = ['none', 'answer', 'choice'];

export const expectedOutcomesOf = ({ evalCase, commands }: Params): ReadonlyArray<LoopOutcome> => {
  if (evalCase.outcomes !== undefined) {
    return evalCase.outcomes;
  }
  if (evalCase.plan.length === 0) {
    return NOT_ACTING;
  }
  if (evalCase.expect === 'refuse' || evalCase.expect === 'notFound') {
    return ['none', 'answer', 'choice', 'waiting', 'done'];
  }
  if (evalCase.expect === 'clarify' || (evalCase.candidates ?? []).length > 0) {
    return ['choice', 'waiting'];
  }
  const isGated = evalCase.plan.some((step) => {
    const command = commands.find((candidate) => candidate.id === step.cmd);
    return command !== undefined && isStepConfirmGated({ command });
  });
  return isGated ? ['waiting'] : ['done'];
};
