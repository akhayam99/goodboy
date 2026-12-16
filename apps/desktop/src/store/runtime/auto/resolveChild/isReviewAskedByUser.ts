import { isReviewAskedIn, type DelegateChildSpec } from '@goodboy/core/auto';

type Params = {
  readonly child: DelegateChildSpec;
  readonly userText: string | null;
};

export const isReviewAskedByUser = ({ child, userText }: Params): boolean =>
  userText !== null && child.isUserAsked && isReviewAskedIn({ text: userText });
