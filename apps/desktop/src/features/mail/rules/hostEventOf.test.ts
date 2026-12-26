import { describe, expect, it } from 'vitest';
import { hostEventOf } from './hostEventOf';
import { githubMailOf } from './testing/githubMailOf';
import { mailOf } from './testing/mailOf';

const GITLAB = { 'x-gitlab-project-path': 'harborline/notify-relay' };
const REPO = 'gitlab:harborline/notify-relay';

describe('hostEventOf', () => {
  it.each([
    [
      { 'x-gitlab-pipeline-ref': 'main', 'x-gitlab-pipeline-status': 'failed' },
      `${REPO}@main`,
      'failed',
    ],
    [
      { 'x-gitlab-pipeline-ref': 'main', 'x-gitlab-pipeline-status': 'success' },
      `${REPO}@main`,
      'passed',
    ],
    [
      { 'x-gitlab-mergerequest-iid': '57', 'x-gitlab-notificationreason': 'review_requested' },
      `${REPO}!57`,
      'review',
    ],
    [
      { 'x-gitlab-mergerequest-iid': '57', 'x-gitlab-mergerequest-state': 'merged' },
      `${REPO}!57`,
      'closed',
    ],
    [
      { 'x-gitlab-issue-iid': '9', 'x-gitlab-notificationreason': 'mentioned' },
      `${REPO}#9`,
      'mention',
    ],
  ])('reads the GitLab headers %o', (headers, item, kind) => {
    const mail = mailOf({ from: 'gitlab@mg.gitlab.com', headers: { ...GITLAB, ...headers } });
    expect(hostEventOf({ mail })).toEqual({ item, repo: REPO, kind });
  });

  it('reads a merged GitHub pull request as closed', () => {
    const mail = githubMailOf({
      reason: 'state_change',
      subject: 'Re: Round once (PR #90)',
      text: 'Merged #90 into main.',
    });
    expect(hostEventOf({ mail })).toMatchObject({ kind: 'closed' });
  });

  it('puts the security alerts of a repository together', () => {
    const mail = githubMailOf({ reason: 'security_alert', subject: 'alert one' });
    expect(hostEventOf({ mail })).toMatchObject({
      item: 'github:harborline/ledger-core:security',
      kind: 'security',
    });
  });

  it('does not take a reason named after an object key', () => {
    const mail = githubMailOf({ reason: 'constructor', subject: 'T (Issue #1)' });
    expect(hostEventOf({ mail })).toMatchObject({ kind: 'update' });
  });
});
