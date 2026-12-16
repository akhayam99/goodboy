import type { Session } from '@goodboy/types';
import { recordSessionId } from '../../inbox/recordSessionId';
import type { AppStore } from '../../../store/store';
import { branchNamesOf } from '../resolve/branchNamesOf';
import { prBranchOf } from './prBranchOf';
import { trackerItemsOf, type TrackerItem } from './trackerItemsOf';

type Params = {
  readonly state: AppStore;
};

export type WorkLink = {
  readonly session: Session | null;
  readonly task: TrackerItem | null;
  readonly pullRequest: TrackerItem | null;
};

type TakeParams = {
  readonly found: TrackerItem | undefined;
};

type SameParams = {
  readonly task: TrackerItem;
  readonly pullRequest: TrackerItem;
};

type PlainParams = {
  readonly text: string;
};

const plainTitleOf = ({ text }: PlainParams): string =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const isSameWork = ({ task, pullRequest }: SameParams): boolean => {
  const code = task.record.identifier.toLowerCase();
  const branch = (prBranchOf({ record: pullRequest.record }) ?? '').toLowerCase();
  const title = pullRequest.record.title.toLowerCase();
  const hasCode = /\p{L}/u.test(code) && (branch.includes(code) || title.includes(code));
  return (
    hasCode ||
    plainTitleOf({ text: task.record.title }) === plainTitleOf({ text: pullRequest.record.title })
  );
};

const isPullRequest = ({ record }: TrackerItem): boolean =>
  record.kind === 'pr' || record.kind === 'mr';

export const workLinksOf = ({ state }: Params): ReadonlyArray<WorkLink> => {
  const items = trackerItemsOf({ state });
  const tasks = items.filter(({ record }) => record.kind === 'issue');
  const pullRequests = items.filter((item) => isPullRequest(item));
  const used = new Set<string>();
  const take = ({ found }: TakeParams): TrackerItem | null => {
    if (found === undefined) {
      return null;
    }
    used.add(found.record.key);
    return found;
  };
  const isFree = ({ record }: TrackerItem): boolean => !used.has(record.key);
  const links: Array<WorkLink> = [];
  for (const session of state.sessions) {
    if (session.deletedAt != null) {
      continue;
    }
    const branches = branchNamesOf({ state, sessionId: session.id });
    const task = take({
      found: tasks.find(
        (item) => isFree(item) && recordSessionId({ record: item.record }) === session.id,
      ),
    });
    const pullRequest = take({
      found: pullRequests.find((item) => {
        const branch = prBranchOf({ record: item.record });
        const isLinked = recordSessionId({ record: item.record }) === session.id;
        return isFree(item) && (isLinked || (branch !== null && branches.includes(branch)));
      }),
    });
    if (task !== null || pullRequest !== null) {
      links.push({ session, task, pullRequest });
    }
  }
  for (const task of tasks) {
    if (!isFree(task)) {
      continue;
    }
    used.add(task.record.key);
    const pullRequest = take({
      found: pullRequests.find((item) => isFree(item) && isSameWork({ task, pullRequest: item })),
    });
    links.push({ session: null, task, pullRequest });
  }
  for (const pullRequest of pullRequests) {
    if (isFree(pullRequest)) {
      links.push({ session: null, task: null, pullRequest });
    }
  }
  return links;
};
