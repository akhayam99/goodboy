import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../../store/types';
import type { AskHandle } from '../../../features/session/ask/askHandles';

type State = Pick<AppState, 'sessionPhaseRuns' | 'sessionArtifacts' | 'sessionProjectMounts'>;

type WorktreeParams = {
  readonly state: State;
  readonly sessionId: SessionId;
};

type Params = WorktreeParams & {
  readonly handle: AskHandle;
};

export const worktreeOf = ({ state, sessionId }: WorktreeParams): string | null =>
  state.sessionProjectMounts[sessionId]?.[0]?.worktreePath ?? null;

export const isReferenceResolved = ({ state, sessionId, handle }: Params): boolean => {
  const { target } = handle;
  switch (target.kind) {
    case 'agent':
      return (state.sessionPhaseRuns[sessionId] ?? []).some((agent) => agent.id === target.agentId);
    case 'artifact':
      return (state.sessionArtifacts[sessionId] ?? []).some(
        (artifact) => artifact.id === target.artifactId,
      );
    case 'file':
      return worktreeOf({ state, sessionId }) !== null;
    case 'question':
    case 'comment':
    case 'pr':
      return true;
    default: {
      const exhaustive: never = target;
      return exhaustive;
    }
  }
};
