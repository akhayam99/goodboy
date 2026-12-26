import { hostReasonOf } from './hostReasonOf';
import type { HostEvent, MailItem } from './mailRuleTypes';

type Params = { readonly mail: MailItem };

const CLOSED_STATES = new Set(['merged', 'closed']);

export const gitlabEventOf = ({ mail }: Params): HostEvent | null => {
  const { headers } = mail;
  const path = headers['x-gitlab-project-path'];
  if (path === undefined) {
    return null;
  }
  const repo = `gitlab:${path}`;
  const branch = headers['x-gitlab-pipeline-ref'];
  if (branch !== undefined) {
    const isFailed = headers['x-gitlab-pipeline-status'] === 'failed';
    return { item: `${repo}@${branch}`, repo, kind: isFailed ? 'failed' : 'passed' };
  }
  const reason = hostReasonOf({ reason: headers['x-gitlab-notificationreason'] ?? '' });
  const request = headers['x-gitlab-mergerequest-iid'];
  if (request !== undefined) {
    const isClosed = CLOSED_STATES.has(headers['x-gitlab-mergerequest-state'] ?? '');
    return { item: `${repo}!${request}`, repo, kind: isClosed ? 'closed' : reason };
  }
  const issue = headers['x-gitlab-issue-iid'];
  if (issue !== undefined) {
    const isClosed = CLOSED_STATES.has(headers['x-gitlab-issue-state'] ?? '');
    return { item: `${repo}#${issue}`, repo, kind: isClosed ? 'closed' : reason };
  }
  return { item: repo, repo, kind: 'update' };
};
