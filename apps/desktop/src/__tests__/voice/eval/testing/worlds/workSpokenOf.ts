import type { EvalCase } from '../../voiceEvalTypes';

type Params = {
  readonly evalCase: EvalCase;
  readonly name: string;
};

export const workSpokenOf = ({ evalCase, name }: Params): string | null => {
  const value: unknown = evalCase.plan[0]?.args?.[name];
  if (typeof value !== 'object' || value === null || !('spoken' in value)) {
    return null;
  }
  return typeof value.spoken === 'string' ? value.spoken : null;
};
