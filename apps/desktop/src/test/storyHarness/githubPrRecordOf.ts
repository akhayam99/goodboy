import type {
  GithubInboxPrRole,
  PullRequestChecks,
  PullRequestState,
  PullRequestStateKind,
  SessionId,
} from '@goodboy/types';
import { adaptGithubPrs } from '../../features/inbox/adapters/github';
import type { InboxRecord } from '../../features/inbox/types';

type Params = {
  readonly number: number;
  readonly title: string;
  readonly headBranch: string;
  readonly updatedAt: string;
  readonly role?: GithubInboxPrRole;
  readonly state?: PullRequestStateKind;
  readonly checks?: PullRequestChecks;
  readonly reviewDecision?: PullRequestState['reviewDecision'];
  readonly sessionId?: SessionId | null;
};

export const githubPrRecordOf = ({
  number,
  title,
  headBranch,
  updatedAt,
  role = 'author',
  state = 'open',
  checks = 'success',
  reviewDecision = null,
  sessionId = null,
}: Params): InboxRecord => {
  const [record] = adaptGithubPrs({
    groups: [
      {
        key: role,
        label: role,
        rows: [
          {
            pr: {
              number,
              title,
              url: `https://example.com/northwind/payments-api/pull/${number}`,
              state,
              mergeable: true,
              checks,
              baseBranch: 'main',
              headBranch,
              isDraft: state === 'draft',
              reviewDecision,
              body: '',
              updatedAt,
            },
            role,
            sessionId,
          },
        ],
      },
    ],
  });
  if (record === undefined) {
    throw new Error('githubPrRecordOf built no record');
  }
  return record;
};
