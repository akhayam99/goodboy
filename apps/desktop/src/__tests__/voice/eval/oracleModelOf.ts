import type { ArgSpec } from '../../../features/commands/argSpec';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { EvalModel } from './loopEvalTypes';
import type { EvalArg, EvalCase } from './voiceEvalTypes';

type Params = {
  readonly evalCase: EvalCase;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

type FillParams = {
  readonly spec: ArgSpec;
  readonly said: string;
};

const fillOf = ({ spec, said }: FillParams): EvalArg => {
  if (spec.kind === 'text') {
    return said;
  }
  if (spec.kind === 'number' || spec.kind === 'money') {
    return 1;
  }
  return spec.choices?.[0] ?? { spoken: 'this' };
};

export const oracleModelOf = ({ evalCase, commands }: Params): EvalModel => {
  const calls = evalCase.plan.map((step) => {
    const schema = commands.find((command) => command.id === step.cmd)?.args ?? {};
    const filled = Object.entries(schema).flatMap(([name, spec]) =>
      spec.isOptional === true || step.args?.[name] !== undefined
        ? []
        : [[name, fillOf({ spec, said: evalCase.said })]],
    );
    return { tool: step.cmd, args: { ...Object.fromEntries(filled), ...step.args } };
  });
  return async () => JSON.stringify({ calls, final: true });
};
