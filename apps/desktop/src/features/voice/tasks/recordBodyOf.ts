import type { InboxRecord } from '../../inbox/types';

type Params = {
  readonly record: InboxRecord;
};

export const recordBodyOf = ({ record }: Params): string => {
  const { payload } = record;
  switch (payload.provider) {
    case 'github':
      return payload.kind === 'pr' ? payload.pr.body : payload.issue.body;
    case 'gitlab':
      return (payload.kind === 'mr' ? payload.mr.description : payload.issue.description) ?? '';
    case 'linear':
      return payload.issue.description ?? '';
    case 'jira':
      return payload.issue.description;
    case 'sentry':
      return [payload.issue.metadata?.type, payload.issue.metadata?.value]
        .filter((part) => part !== null && part !== undefined)
        .join(': ');
    case 'bitbucket':
      return payload.pullRequest.description;
    default: {
      const exhaustive: never = payload;
      return exhaustive;
    }
  }
};
