import type { AppState } from '../../../types';
import { selectedReviewEntryOf } from '../../review-source/activeReviewSource';
import { viewerIdentityOf } from '../../thread-reads/viewerIdentityOf';
import type { ConversationTargetParams } from './types';

type Params = Pick<ConversationTargetParams, 'sessionId' | 'mountId'> & {
  readonly state: AppState;
};

export const viewerLoginOf = ({ state, sessionId, mountId }: Params): string | null => {
  const entry = selectedReviewEntryOf({ state, sessionId, mountId });
  const [login] = viewerIdentityOf({ state, sessionId, entry }) ?? [];
  return login ?? null;
};
