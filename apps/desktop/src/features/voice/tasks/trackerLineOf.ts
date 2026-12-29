import { heldCountTextOf } from './heldCountTextOf';
import type { TaskStateAsk, TrackerRead } from './types';

type Params = {
  readonly tracker: TrackerRead;
  readonly state: TaskStateAsk;
};

const SEARCHES_ISSUES: ReadonlyArray<string> = ['github', 'gitlab'];

export const trackerLineOf = ({ tracker, state }: Params): string => {
  const { provider, heldCount, hostCount } = tracker;
  const search = SEARCHES_ISSUES.includes(provider)
    ? 'its own search of issues, not of pull requests,'
    : 'its own search';
  return [
    `${heldCountTextOf({ provider, count: heldCount, state })} read here`,
    ...(hostCount === null && tracker.isHeldMineOnly ? ['only the ones assigned to them'] : []),
    ...(hostCount === null && tracker.isHeldPartial ? ['the newest only, more exist'] : []),
    ...(hostCount === null ? [] : [`${search} found ${hostCount}`]),
    ...(tracker.isHostPartial ? ['maybe more'] : []),
    ...(tracker.isProjectUnread ? ['from every project, it names none'] : []),
  ].join(', ');
};
