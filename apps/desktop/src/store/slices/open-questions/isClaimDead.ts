import type { OpenQuestion } from '@goodboy/types';
import { currentWindowLabel } from '../../../features/workspace/window';
import { windowHolder } from '../../runtime/windowHolder';
import type { AppState } from '../../types';
import { CLAIM_STALE_MS } from './claimStaleMs';

type Params = {
  readonly question: Pick<OpenQuestion, 'answerClaim'>;
  readonly state: Partial<Pick<AppState, 'windowPresence'>>;
  readonly now: number;
};

const PRESENCE_GRACE_MS = 3_000;

export const isClaimDead = ({ question, state, now }: Params): boolean => {
  const claim = question.answerClaim;
  if (claim === undefined) {
    return true;
  }
  const [label = ''] = claim.by.split(':');
  const age = now - claim.atMs;
  if (label === currentWindowLabel()) {
    return claim.by !== windowHolder();
  }
  return (
    age > CLAIM_STALE_MS || (age > PRESENCE_GRACE_MS && !(label in (state.windowPresence ?? {})))
  );
};
