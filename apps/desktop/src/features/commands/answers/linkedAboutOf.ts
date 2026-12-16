import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { sessionPullRequestsOf } from '../resolve/sessionPullRequestsOf';
import type { TouchedId } from '../stepOutcome';
import { trackerPrValueOf } from './trackerPrValueOf';
import type { TrackerItem } from './trackerItemsOf';

type Params = {
  readonly state: AppStore;
  readonly task: TrackerItem | null;
  readonly pullRequest: TrackerItem | null;
  readonly sessionId: SessionId | null;
  readonly prNumber: number | null;
};

type SessionPrParams = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly prNumber: number | null;
};

const sessionPrOf = ({ state, sessionId, prNumber }: SessionPrParams): TouchedId | null => {
  if (sessionId === null || prNumber === null) {
    return null;
  }
  const pr = sessionPullRequestsOf({ state, sessionId }).find(
    (candidate) => candidate.number === prNumber,
  );
  return pr === undefined ? null : { kind: 'pullRequest', id: `${pr.repo}#${pr.number}` };
};

export const linkedAboutOf = ({
  state,
  task,
  pullRequest,
  sessionId,
  prNumber,
}: Params): ReadonlyArray<TouchedId> => {
  const trackerPr = pullRequest === null ? null : trackerPrValueOf({ record: pullRequest.record });
  const pr =
    sessionPrOf({ state, sessionId, prNumber }) ??
    (trackerPr === null
      ? null
      : ({ kind: 'pullRequest', id: `${trackerPr.repo}#${trackerPr.number}` } satisfies TouchedId));
  return [
    ...(task === null ? [] : [{ kind: 'task', id: task.record.key } satisfies TouchedId]),
    ...(pr === null ? [] : [pr]),
    ...(sessionId === null ? [] : [{ kind: 'session', id: sessionId } satisfies TouchedId]),
  ];
};
