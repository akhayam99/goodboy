import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import { GONE, type WatchRead } from '../watchRead';
import { pullRequestSnapshotOf } from './pullRequestSnapshotOf';

type Params = {
  readonly state: AppStore;
  readonly ref: VoiceFocusRef;
};

export const checksPassedOf = ({ state, ref }: Params): WatchRead => {
  const snapshot = pullRequestSnapshotOf({ state, ref });
  if (snapshot === null) {
    return GONE;
  }
  return {
    isGone: false,
    isMet: snapshot.read.checksState === 'passed',
    headSha: snapshot.headSha,
  };
};
