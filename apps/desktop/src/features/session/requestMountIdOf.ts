import type { MountId, SessionAttentionReason, SessionId } from '@goodboy/types';
import {
  sessionStageRequestOf,
  type SessionStageRequestState,
} from '../../store/slices/session-view/sessionStageRequest';

type Params = {
  readonly state: SessionStageRequestState;
  readonly sessionId: SessionId;
  readonly reason: SessionAttentionReason;
};

const REQUEST_REASONS: ReadonlySet<SessionAttentionReason> = new Set([
  'ci-failed',
  'changes-requested',
  'pr-approved',
]);

export const requestMountIdOf = ({ state, sessionId, reason }: Params): MountId | null =>
  REQUEST_REASONS.has(reason)
    ? (sessionStageRequestOf({ state, sessionId })?.mountId ?? null)
    : null;
