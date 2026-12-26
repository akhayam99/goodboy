import type { PullRequestPresentationState } from '../../../../shared/utils/pullRequestPresentation';
import type { BranchRequestFacts } from '../../central/branches/branchFactsOf';

type Params = {
  readonly request: Pick<BranchRequestFacts, 'state' | 'isDraft' | 'reviewDecision'>;
};

export const requestStateOf = ({ request }: Params): PullRequestPresentationState => {
  if (request.state !== 'open') {
    return request.state;
  }
  if (request.isDraft) {
    return 'draft';
  }
  return request.reviewDecision === 'approved' ? 'approved' : 'open';
};
