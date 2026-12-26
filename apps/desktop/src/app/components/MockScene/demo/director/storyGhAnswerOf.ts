import type { StoryComments } from './createStoryComments';

type Params = {
  readonly payload: unknown;
  readonly comments: StoryComments;
  readonly onAutoMerge: () => void;
};

const OK = { stderr: '', exitCode: 0 } as const;

const BODY = 'body=';
const COMMENTS = '/issues/318/comments';

export const storyGhAnswerOf = ({ payload, comments, onAutoMerge }: Params): unknown => {
  const args =
    typeof payload === 'object' && payload !== null && 'args' in payload ? payload.args : null;
  if (!Array.isArray(args)) {
    return undefined;
  }
  if (args[0] === 'api' && args.some((arg) => typeof arg === 'string' && arg.endsWith(COMMENTS))) {
    const body = args.find((arg) => typeof arg === 'string' && arg.startsWith(BODY));
    const answer =
      typeof body === 'string' ? comments.add({ body: body.slice(BODY.length) }) : comments.list();
    return { ...OK, stdout: JSON.stringify(answer) };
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
