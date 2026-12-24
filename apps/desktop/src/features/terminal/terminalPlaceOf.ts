import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { frontTerminalOf, type FrontTerminal } from './frontTerminalOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | undefined;
};

export type TerminalPlace =
  | { readonly kind: 'front'; readonly front: FrontTerminal }
  | { readonly kind: 'session'; readonly sessionId: SessionId }
  | { readonly kind: 'workspace'; readonly workspaceId: WorkspaceId }
  | { readonly kind: 'none' };

export const terminalPlaceOf = ({ state, sessionId }: Params): TerminalPlace => {
  const front = frontTerminalOf({ state, workspaceId: state.currentWorkspaceId });
  const isFrontMeant =
    front !== null &&
    front.isOnScreen &&
    (sessionId === undefined ||
      sessionId === state.currentSessionId ||
      sessionId === front.worktree.sessionId);
  if (front !== null && isFrontMeant) {
    return { kind: 'front', front };
  }
  const named = sessionId ?? state.currentSessionId;
  if (named !== null) {
    return { kind: 'session', sessionId: named };
  }
  return state.currentWorkspaceId === null
    ? { kind: 'none' }
    : { kind: 'workspace', workspaceId: state.currentWorkspaceId };
};
