import type { BitbucketPullRequest } from '../../../integrations/bitbucket/client';

type Params = Partial<BitbucketPullRequest> & Pick<BitbucketPullRequest, 'id' | 'title'>;

export const aBitbucketPr = ({ id, title, ...rest }: Params): BitbucketPullRequest => ({
  id,
  title,
  description: '',
  state: 'OPEN',
  createdOn: '2026-12-10T09:00:00.000Z',
  updatedOn: '2026-12-15T09:00:00.000Z',
  sourceBranch: 'nw/card',
  sourceCommit: null,
  destinationBranch: 'main',
  destinationCommit: null,
  author: null,
  reviewers: [],
  participants: [],
  closeSourceBranch: false,
  mergeCommit: null,
  commentCount: 0,
  taskCount: 0,
  webUrl: `https://example.com/acme/ledger-core/pull-requests/${id}`,
  ...rest,
});
