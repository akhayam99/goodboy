import type { SessionId } from '@goodboy/types';
import { fixRunTranscript } from '../../../store/slices/navigation/place';
import { threadMountIdOf } from '../../../store/slices/review-source/threadMountIdOf';
import { FOLLOW_LABEL, followDedupeKey } from '../../../shared/lib/followToast';
import {
  fixStartKeyOf,
  fixStartedMessageOf,
  fixStartedTitleOf,
} from '../../resolve/fixStartedToast';
import { startFixes } from '../../resolve/startFixes';
import type { ActionEnv } from '../types';

type Params = {
  readonly facts: { readonly sessionId: SessionId; readonly threadId: string };
  readonly env: ActionEnv;
};

export const startCommentFix = async ({ facts, env }: Params): Promise<void> => {
  const { sessionId, threadId } = facts;
  const started = await startFixes({
    getState: env.getState,
    sessionId,
    mountId: threadMountIdOf({ state: env.getState(), sessionId, threadId }),
    threadIds: [threadId],
  });
  if (env.origin === 'button') {
    return;
  }
  const attempt = (env.getState().sessionResolveAttempts[sessionId] ?? []).find(
    (candidate) => candidate.agentId === started.agentId,
  );
  const transcript = fixRunTranscript({ sessionId, agentId: started.agentId });
  env.showToast({
    kind: 'info',
    title: fixStartedTitleOf({ isQueued: attempt?.phase === 'queued' }),
    message: fixStartedMessageOf({ count: 1, where: null }),
    dedupeKey: followDedupeKey({ startKey: fixStartKeyOf({ batchId: started.batchId }) }),
    action: {
      label: FOLLOW_LABEL,
      onClick: () => env.getState().navigate(transcript),
    },
  });
};
