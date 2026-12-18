import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import type { PullRequestRead } from '../../../commands/answers/prReadOf';
import { pullRequestReadOf } from '../../../commands/answers/pullRequestReadOf';
import { pullRequestHeadOf } from '../../../commands/map/pullRequestHeadOf';
import { pullRequestOwnerOf } from '../../tools/look/pullRequestOwnerOf';
import { pullRequestRefOfId } from '../pullRequestRefOfId';

type Params = {
  readonly state: AppStore;
  readonly ref: VoiceFocusRef;
};

export type PullRequestSnapshot = {
  readonly read: PullRequestRead;
  readonly headSha: string;
};

export const pullRequestSnapshotOf = ({ state, ref }: Params): PullRequestSnapshot | null => {
  const pullRequest = pullRequestRefOfId({ id: ref.id });
  if (pullRequest === null) {
    return null;
  }
  const sessionId = pullRequestOwnerOf({ state, pullRequest });
  const read = sessionId === null ? null : pullRequestReadOf({ state, sessionId });
  if (read === null || read.number !== pullRequest.number) {
    return null;
  }
  return { read, headSha: pullRequestHeadOf({ state, pr: pullRequest }) };
};
