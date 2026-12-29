import type { IntegrationDraft } from '@goodboy/types';
import { isSlackDraftUnsure } from './isSlackDraftUnsure';

type Params = {
  readonly draft: Pick<IntegrationDraft, 'status' | 'target' | 'decidedAt'>;
};

export const isSlackDraftWaiting = ({ draft }: Params): boolean =>
  draft.status === 'pending' || isSlackDraftUnsure({ draft });
