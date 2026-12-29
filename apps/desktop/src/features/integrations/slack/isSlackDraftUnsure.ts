import type { IntegrationDraft } from '@goodboy/types';

type Params = {
  readonly draft: Pick<IntegrationDraft, 'status' | 'target' | 'decidedAt'>;
};

export const isSlackDraftUnsure = ({ draft }: Params): boolean =>
  draft.status === 'sent' && draft.decidedAt !== null && draft.target.sinceTs !== undefined;
