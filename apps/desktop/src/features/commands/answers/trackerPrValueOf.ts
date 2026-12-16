import type { InboxRecord } from '../../inbox/types';
import type { PullRequestRef } from '../resolvedArgs';

type Params = {
  readonly record: InboxRecord;
};

export const trackerPrValueOf = ({ record }: Params): PullRequestRef | null => {
  const { payload } = record;
  if (payload.provider !== 'github' || payload.kind !== 'pr') {
    return null;
  }
  const parts = payload.pr.url.split('/');
  const at = parts.lastIndexOf('pull');
  const repo = at > 0 ? (parts[at - 1] ?? '') : '';
  return { repo: repo === '' ? 'repo' : repo, number: payload.pr.number };
};
