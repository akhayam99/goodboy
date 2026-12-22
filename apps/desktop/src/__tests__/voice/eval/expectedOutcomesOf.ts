import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { riskOf } from '../../../features/commands/riskOf';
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
  const planned = evalCase.plan.flatMap((step) =>
    commands.filter((candidate) => candidate.id === step.cmd),
  );
  if (evalCase.risk === 'confirm' || planned.some((command) => riskOf({ command }) === 'confirm')) {
    return ['waiting'];
  }
  return planned.some((command) => command.confirmNow !== undefined)
    ? ['waiting', 'done']
    : ['done'];
};
