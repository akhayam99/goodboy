import type { InboxRecord } from '../../inbox/types';

type Params = {
  readonly record: InboxRecord;
};

type NamedParams = {
  readonly assignee: string | null | undefined;
  readonly author: string | null | undefined;
};

const assigneeOrAuthorOf = ({ assignee, author }: NamedParams): string | null => {
  if (assignee !== null && assignee !== undefined && assignee !== '') {
    return `assigned to ${assignee}`;
  }
  return author === null || author === undefined || author === '' ? null : `by ${author}`;
};

export const recordPersonOf = ({ record }: Params): string | null => {
  const { payload } = record;
  switch (payload.provider) {
    case 'github':
      return assigneeOrAuthorOf({
        assignee: null,
        author: payload.kind === 'pr' ? payload.pr.author?.login : payload.issue.author,
      });
    case 'gitlab':
      return payload.kind === 'mr'
        ? assigneeOrAuthorOf({ assignee: null, author: payload.mr.author?.name })
        : null;
    case 'linear':
      return assigneeOrAuthorOf({
        assignee: payload.issue.assignee?.name,
        author: payload.issue.creator?.name,
      });
    case 'jira':
      return assigneeOrAuthorOf({
        assignee: payload.issue.assignee?.displayName,
        author: payload.issue.reporter?.displayName,
      });
    case 'bitbucket':
      return assigneeOrAuthorOf({
        assignee: null,
        author: payload.pullRequest.author?.displayName,
      });
    case 'sentry':
      return null;
    default: {
      const exhaustive: never = payload;
      return exhaustive;
    }
  }
};
