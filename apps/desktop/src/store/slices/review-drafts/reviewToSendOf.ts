import type { SessionId } from '@goodboy/types';
import { getSessionRepo } from '../worktrees/getSessionRepo';
import { sessionById } from '../sessions/sessionIndex';
import { isDraftOnTarget } from './resolveReviewTarget';
import type { GetFn, PublishPrReviewOpts, ReviewToSend } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly opts: PublishPrReviewOpts;
};

export const reviewToSendOf = ({ get, sessionId, opts }: Params): ReviewToSend => {
  const { target, mountId } = opts;
  const session = sessionById(get().sessions, sessionId);
  const workspace = get().workspaces.find((candidate) => candidate.id === session?.workspaceId);
  if (workspace == null) {
    throw new Error(`session not found: ${sessionId}`);
  }
  const repo = getSessionRepo({ get, sessionId, ...(mountId === null ? {} : { mountId }) });
  if (repo == null) {
    throw new Error(`session repository not found: ${sessionId}`);
  }
  const openDrafts = (get().reviewDrafts[sessionId] ?? []).filter(
    (draft) => draft.status === 'draft',
  );
  return {
    workspace,
    repo,
    drafts: openDrafts.filter((draft) => isDraftOnTarget({ draft, target })),
    mismatched: openDrafts.filter((draft) => !isDraftOnTarget({ draft, target })),
  };
};
