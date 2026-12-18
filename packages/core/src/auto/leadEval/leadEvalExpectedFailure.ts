export type LeadEvalTag = `v3-u${number}` | `v4-${string}`;

export type LeadEvalStatus = 'pass' | 'expected-fail' | 'unexpected-pass' | 'fail';

type LeadEvalStatusParams = {
  readonly tag: LeadEvalTag | undefined;
  readonly failures: ReadonlyArray<string>;
};

export const leadEvalStatusOf = ({ tag, failures }: LeadEvalStatusParams): LeadEvalStatus => {
  if (tag === undefined) {
    return failures.length === 0 ? 'pass' : 'fail';
  }
  return failures.length === 0 ? 'unexpected-pass' : 'expected-fail';
};
