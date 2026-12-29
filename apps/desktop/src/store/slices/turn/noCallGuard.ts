import { queryCallOf } from '@goodboy/core/query-call';

type Params = {
  readonly canCall: boolean;
  readonly isWindows: boolean;
};

export const buildNoCallGuard = ({ canCall, isWindows }: Params): string => {
  if (canCall) {
    return '';
  }
  return [
    '[goodboy]',
    `\`${queryCallOf({ isWindows })}\` gets no answer from the sandbox you run in, so don't run it, not even when another instruction names it.`,
    "Work with git and the files you have, and say in your answer what you couldn't read.",
    '[/goodboy]',
  ].join('\n');
};
