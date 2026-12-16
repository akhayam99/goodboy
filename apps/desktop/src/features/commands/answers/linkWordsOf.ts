import { prBranchOf } from './prBranchOf';
import type { WorkLink } from './workLinksOf';

type Params = {
  readonly link: WorkLink;
};

export const linkWordsOf = ({ link }: Params): ReadonlyArray<string> => {
  const { task, pullRequest } = link;
  return [
    task?.record.title ?? '',
    task?.record.identifier ?? '',
    pullRequest?.record.title ?? '',
    pullRequest === null ? '' : (prBranchOf({ record: pullRequest.record }) ?? ''),
    pullRequest?.record.identifier ?? '',
  ].filter((text) => text.length > 0);
};
