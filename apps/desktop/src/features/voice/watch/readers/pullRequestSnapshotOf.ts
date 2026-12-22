import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import type { PullRequestRead } from '../../../commands/answers/prReadOf';
import { pullRequestAtOf } from '../../../commands/answers/pullRequestAtOf';
import { pullRequestRefOfId } from '../pullRequestRefOfId';

type Params = {
  readonly state: AppStore;
  readonly ref: VoiceFocusRef;
};

export type PullRequestSnapshot = {
  readonly read: PullRequestRead;
  readonly headSha: string | null;
};

export const pullRequestSnapshotOf = ({ state, ref }: Params): PullRequestSnapshot | null => {
  const pullRequest = pullRequestRefOfId({ id: ref.id });
  if (pullRequest === null) {
    return null;
  }
  const found = pullRequestAtOf({ state, pullRequest });
  return found === null ? null : { read: found.read, headSha: found.pr.headSha ?? null };
};
