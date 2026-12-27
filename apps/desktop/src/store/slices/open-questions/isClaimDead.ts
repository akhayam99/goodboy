import type { AnswerClaim } from '@goodboy/types';
import { currentWindowLabel } from '../../../features/workspace/window';
import { windowHolder } from '../../runtime/windowHolder';
import type { AppState } from '../../types';

type Params = {
  readonly claim: AnswerClaim;
  readonly state: Partial<Pick<AppState, 'windowPresence' | 'isPresenceKnown'>>;
  readonly now: number;
};

const CLAIM_STALE_MS = 5 * 60_000;

export const isClaimDead = ({ claim, state, now }: Params): boolean => {
  const [label = ''] = claim.by.split(':');
  if (label === currentWindowLabel()) {
    return !claim.by.startsWith(`${windowHolder()}:`);
  }
  if (state.isPresenceKnown !== true) {
    return false;
  }
  return !(label in (state.windowPresence ?? {})) || now - claim.atMs > CLAIM_STALE_MS;
};
