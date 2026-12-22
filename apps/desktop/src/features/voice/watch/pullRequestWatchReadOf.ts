import type { PullRequestSnapshot } from './readers/pullRequestSnapshotOf';
import type { PullRequestWatchKind } from './pullRequestWatchKind';
import { GONE, type WatchRead } from './watchRead';

type Params = {
  readonly kind: PullRequestWatchKind;
  readonly snapshot: PullRequestSnapshot | null;
};

type MetParams = {
  readonly kind: PullRequestWatchKind;
  readonly read: PullRequestSnapshot['read'];
};

const isMetOf = ({ kind, read }: MetParams): boolean => {
  switch (kind) {
    case 'checksPassed':
      return read.checksState === 'passed';
    case 'checksFailed':
      return read.checksState === 'failing';
    case 'prApproved':
      return read.state === 'approved' || read.reviewDecision === 'approved';
    case 'prMerged':
      return read.state === 'merged';
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
};

export const pullRequestWatchReadOf = ({ kind, snapshot }: Params): WatchRead =>
  snapshot === null
    ? GONE
    : { isGone: false, isMet: isMetOf({ kind, read: snapshot.read }), headSha: snapshot.headSha };
