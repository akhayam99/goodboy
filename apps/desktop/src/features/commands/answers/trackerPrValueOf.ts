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
  const owner = at > 1 ? (parts[at - 2] ?? '') : '';
  const name = at > 0 ? (parts[at - 1] ?? '') : '';
  if (name === '') {
    return { repo: 'repo', number: payload.pr.number };
  }
  return { repo: owner === '' ? name : `${owner}/${name}`, number: payload.pr.number };
};
