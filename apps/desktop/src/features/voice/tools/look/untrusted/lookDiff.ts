import type { SessionId } from '@goodboy/types';
import { selectDisplayedMount } from '../../../../../store/slices/project-mounts/selectors';
import type { AppStore } from '../../../../../store/store';
import { diffKeyOf } from './diffKeyOf';
import { notAvailableOf } from './notAvailableOf';
import { untrustedCache } from './untrustedCache';
import type { UntrustedRead } from './untrustedRead';
import { warmDiff } from './warmDiff';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly file?: string;
  readonly now: number;
};

const SOURCE = 'diff';

export const lookDiff = ({ state, sessionId, file, now }: Params): UntrustedRead => {
  if (sessionId === null) {
    return notAvailableOf({ source: SOURCE, reason: 'No session is in front.' });
  }
  const mount = selectDisplayedMount({ state, sessionId });
  if (mount === null) {
    return notAvailableOf({ source: SOURCE, reason: 'That session has no folder with changes.' });
  }
  const wanted = file?.trim() ?? '';
  const key = diffKeyOf({ sessionId, file });
  const cached = untrustedCache.get({ key, stamp: mount.worktreePath, now });
  if (cached !== null) {
    return cached;
  }
  if (!untrustedCache.isLoading({ key })) {
    void warmDiff({
      key,
      worktreePath: mount.worktreePath,
      baseBranch: mount.baseBranch ?? null,
      file: wanted === '' ? null : wanted,
      now,
    });
  }
  return notAvailableOf({
    source: SOURCE,
    reason: 'Reading the changes now. Look again in a moment.',
  });
};
