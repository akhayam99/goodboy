import { patchConversation } from './patchConversation';
import type { SetConversationDraftParams, SetFn } from './types';

type Params = {
  readonly set: SetFn;
};

export const setConversationDraft =
  ({ set }: Params) =>
  ({ draft, sessionId, mountId, prNumber }: SetConversationDraftParams): void =>
    patchConversation({
      ...{ set, sessionId, mountId, prNumber },
      patch: ({ send }) => (send.kind === 'sending' ? {} : { draft }),
    });
