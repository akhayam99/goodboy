import type { GithubRepoVisibility } from '@goodboy/core/github';

export type GithubGap = {
  readonly kind: 'github';
  readonly isSignedIn: boolean;
  readonly hasName: boolean;
  readonly isNameValid: boolean;
  readonly visibility: GithubRepoVisibility | null;
};

export type AddressGap = {
  readonly kind: 'address';
  readonly hasAddress: boolean;
};

type Params = {
  readonly target: GithubGap | AddressGap;
  readonly unseenCount: number;
  readonly hasAuthor: boolean;
};

type TargetParams = Pick<Params, 'target'>;

const targetGapOf = ({ target }: TargetParams): string | null => {
  if (target.kind === 'address') {
    return target.hasAddress ? null : 'Type the address of the repository.';
  }
  if (!target.isSignedIn) {
    return 'Sign in to GitHub first.';
  }
  if (!target.isNameValid) {
    return target.hasName ? 'Change the name of the repository.' : 'Name the repository.';
  }
  return target.visibility === null ? 'Pick who can see the repository.' : null;
};

export const publishGapOf = ({ target, unseenCount, hasAuthor }: Params): string | null => {
  const gap = targetGapOf({ target });
  if (gap !== null) {
    return gap;
  }
  if (unseenCount > 0) {
    return `${unseenCount} ${unseenCount === 1 ? 'file' : 'files'} to look at.`;
  }
  return hasAuthor ? null : 'Type your name and email.';
};
