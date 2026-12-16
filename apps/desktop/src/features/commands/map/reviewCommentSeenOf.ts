import { REVIEW_COMMENT_KIND } from '../../actions/kinds/reviewComment';
import type { AppStore } from '../../../store/store';
import type { ReviewThreadArg } from './reviewThreadArg';

type Params = {
  readonly state: AppStore;
  readonly args: ReviewThreadArg;
};

export const reviewCommentSeenOf = ({ state, args }: Params): string | null => {
  const facts = REVIEW_COMMENT_KIND.facts({
    state,
    target: { kind: 'reviewComment', sessionId: args.session, threadId: args.thread },
  });
  if (facts === null) {
    return null;
  }
  return [facts.state, facts.revision, facts.reply, facts.remoteReply ?? '', facts.runReply].join(
    '\u0000',
  );
};
