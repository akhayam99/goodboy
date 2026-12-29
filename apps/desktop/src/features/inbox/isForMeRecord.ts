import { recordSessionId } from './recordSessionId';
import type { InboxRecord } from './types';

type AssignedParams = {
  readonly record: InboxRecord;
};

const isOwnBitbucketRecord = ({ record }: AssignedParams): boolean => {
  if (record.payload.provider !== 'bitbucket' || record.payload.accountId === null) {
    return false;
  }
  const { accountId, pullRequest } = record.payload;
  return [pullRequest.author, ...pullRequest.reviewers].some(
    (user) => user?.accountId === accountId,
  );
};

export const isAssignedRecord = ({ record }: AssignedParams): boolean => {
  switch (record.provider) {
    case 'github':
    case 'gitlab':
      return true;
    case 'linear':
      return (
        record.payload.provider === 'linear' &&
        record.payload.issue.assignee !== null &&
        record.payload.issue.assignee !== undefined
      );
    case 'jira':
      return record.payload.provider === 'jira' && record.payload.issue.assignee !== null;
    case 'bitbucket':
      return isOwnBitbucketRecord({ record });
    case 'sentry':
      return false;
    default: {
      const exhaustive: never = record.provider;
      return exhaustive;
    }
  }
};

type ForMeParams = AssignedParams & {
  readonly isStarred: boolean;
};

export const isForMeRecord = ({ record, isStarred }: ForMeParams): boolean =>
  isStarred || recordSessionId({ record }) !== null || isAssignedRecord({ record });
