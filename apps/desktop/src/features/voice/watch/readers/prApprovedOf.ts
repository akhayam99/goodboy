import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import { GONE, type WatchRead } from '../watchRead';
import { pullRequestSnapshotOf } from './pullRequestSnapshotOf';

type Params = {
  readonly state: AppStore;
  readonly ref: VoiceFocusRef;
};

export const prApprovedOf = ({ state, ref }: Params): WatchRead => {
  const snapshot = pullRequestSnapshotOf({ state, ref });
  if (snapshot === null) {
    return GONE;
  }
  return {
    isGone: false,
    isMet: snapshot.read.state === 'approved' || snapshot.read.reviewDecision === 'approved',
    headSha: snapshot.headSha,
  };
};
