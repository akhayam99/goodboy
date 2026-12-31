import type { BugLook } from './bugLookTypes';

type Params = Pick<BugLook, 'account'> & { readonly isPublic: boolean };

const BOTH = 'Reading the thread, then your code. It can take a few minutes.';
const THREAD = 'Reading the thread. Then it waits for your press.';
const CODE = 'Reading your code. It can take a few minutes.';

export const lookNoteOf = ({ account, isPublic }: Params): string => {
  if (account !== null) {
    return CODE;
  }
  return isPublic ? BOTH : THREAD;
};
