import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { HandlerResult } from '../../companion/actions/handlerTypes';
import type { StepOutcome, TouchedId } from '../stepOutcome';

type BaseParams = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly kind: string;
};

type DecideBase = {
  readonly actionId: string;
  readonly workspaceId: string;
  readonly sessionId: string;
};

type OutcomeParams = {
  readonly result: HandlerResult;
  readonly touched: ReadonlyArray<TouchedId>;
};

export const decideBaseOf = ({ state, sessionId, kind }: BaseParams): DecideBase | null => {
  const session = sessionById(state.sessions, sessionId);
  return session === undefined
    ? null
    : { actionId: `voice:${kind}:${sessionId}`, workspaceId: session.workspaceId, sessionId };
};

export const outcomeOfHandler = ({ result, touched }: OutcomeParams): StepOutcome => {
  if (result.kind === 'done') {
    return { isOk: true, touched };
  }
  return {
    isOk: false,
    reason: result.kind === 'refused' ? result.refusal.message : result.error,
  };
};
