import type { GithubIssue } from '@goodboy/types';
import { adaptBitbucketPrs } from '../../../inbox/adapters/bitbucket';
import { adaptGithubIssues } from '../../../inbox/adapters/github';
import { adaptGitlab } from '../../../inbox/adapters/gitlab';
import { adaptJiraIssues } from '../../../inbox/adapters/jira';
import { adaptSentryIssues } from '../../../inbox/adapters/sentry';
import type { InboxRecord } from '../../../inbox/types';
import type { BitbucketPullRequest } from '../../../integrations/bitbucket/client';
import type { GitlabIssue } from '../../../integrations/gitlab/client';
import type { JiraIssue } from '../../../integrations/jira/client';
import type { SentryIssue } from '../../../integrations/sentry/client';

type Params =
  | { readonly sentry: SentryIssue }
  | { readonly jira: JiraIssue }
  | { readonly gitlab: GitlabIssue }
  | { readonly github: GithubIssue }
  | { readonly bitbucket: BitbucketPullRequest };

const GROUP = { key: 'open', label: 'northwind/notify-relay' };

const recordsOf = (params: Params): ReadonlyArray<InboxRecord> => {
  if ('sentry' in params) {
    return adaptSentryIssues({ rows: [{ issue: params.sentry, sessionId: null }] });
  }
  if ('jira' in params) {
    return adaptJiraIssues({
      groups: [{ key: 'new', label: 'To do', rows: [{ issue: params.jira, sessionId: null }] }],
    });
  }
  if ('gitlab' in params) {
    return adaptGitlab({
      issueGroups: [{ ...GROUP, rows: [{ issue: params.gitlab, sessionId: null }] }],
      mrGroups: [],
      host: 'https://gitlab.example.com',
    });
  }
  if ('github' in params) {
    return adaptGithubIssues({
      groups: [{ ...GROUP, rows: [{ issue: params.github, sessionId: null }] }],
    });
  }
  return adaptBitbucketPrs({
    groups: [{ key: 'open', label: 'Open', rows: [params.bitbucket] }],
    repo: null,
    accountId: 'robin-account',
  });
};

export const trackerRecordOf = (params: Params): InboxRecord => {
  const [record] = recordsOf(params);
  if (record === undefined) {
    throw new Error('trackerRecordOf built no record');
  }
  return record;
};
