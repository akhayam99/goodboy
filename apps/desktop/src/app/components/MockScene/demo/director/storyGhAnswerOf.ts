type Params = {
  readonly payload: unknown;
  readonly onAutoMerge: () => void;
};

const OK = { stderr: '', exitCode: 0 } as const;

const COMMENTS = '/issues/318/comments';

export const storyGhAnswerOf = ({ payload, onAutoMerge }: Params): unknown => {
  const args =
    typeof payload === 'object' && payload !== null && 'args' in payload ? payload.args : null;
  if (!Array.isArray(args)) {
    return undefined;
  }
  if (
    args[0] === 'api' &&
    !args.includes('POST') &&
    args.some((arg) => typeof arg === 'string' && arg.endsWith(COMMENTS))
  ) {
    return { ...OK, stdout: '[]' };
  }
  if (args[0] !== 'pr') {
    return undefined;
  }
  if (args.includes('mergeStateStatus')) {
    return { ...OK, stdout: JSON.stringify({ mergeStateStatus: 'BLOCKED' }) };
  }
  if (args[1] === 'merge' && args.includes('--auto')) {
    onAutoMerge();
    return { ...OK, stdout: '' };
  }
  return undefined;
};
