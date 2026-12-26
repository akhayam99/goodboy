import type { AgentId, SessionId, TurnState } from '@goodboy/types';
import { NAMES } from '../../shared/utils/names';
import type { ShowToast } from '../../shared/components/Toast';
import type { AppStore } from '../../store/store';

export type ResumeState = Pick<AppStore, 'undoable' | 'continueStoppedAgent' | 'agentTurnState'>;

export type StoppedAgent = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

const WENT_ON_MESSAGE = 'It already went on, so there was nothing to continue.';

type Params = {
  readonly getState: () => ResumeState;
  readonly agents: ReadonlyArray<StoppedAgent>;
  readonly message: string;
  readonly showToast: ShowToast;
};

type StoppedParams = {
  readonly agentId: AgentId;
};

type StopMarkParams = {
  readonly turn: TurnState | undefined;
};

const stopMarkOf = ({ turn }: StopMarkParams): string => {
  if (turn === undefined) {
    return 'none';
  }
  return turn.kind === 'idle' ? `idle:${turn.lastActivityAt}` : turn.kind;
};

export const offerResume = ({ getState, agents, message, showToast }: Params): string | null => {
  if (agents.length === 0) {
    return null;
  }
  const marks = new Map<AgentId, string>(
    agents.map(({ agentId }) => [
      agentId,
      stopMarkOf({ turn: getState().agentTurnState[agentId] }),
    ]),
  );
  const remaining = new Set<AgentId>(agents.map(({ agentId }) => agentId));
  const isStillStopped = ({ agentId }: StoppedParams): boolean => {
    const turn = getState().agentTurnState[agentId];
    return (
      turn?.kind !== 'running' &&
      turn?.kind !== 'starting' &&
      stopMarkOf({ turn }) === marks.get(agentId)
    );
  };
  return getState().undoable({
    message,
    showToast,
    actionLabel: NAMES.continue,
    conflictMessage: WENT_ON_MESSAGE,
    doneMessage: agents.length === 1 ? 'Continued.' : `Continued ${agents.length} agents.`,
    isCurrent: () => [...remaining].some((agentId) => isStillStopped({ agentId })),
    undo: async () => {
      const eligible = agents.filter(
        ({ agentId }) => remaining.has(agentId) && isStillStopped({ agentId }),
      );
      if (eligible.length === 0) {
        return false;
      }
      let failure: { readonly reason: unknown } | null = null;
      for (const { sessionId, agentId } of eligible) {
        try {
          await getState().continueStoppedAgent({ sessionId, agentId });
          remaining.delete(agentId);
        } catch (error) {
          failure ??= { reason: error };
        }
      }
      if (failure !== null) {
        throw failure.reason;
      }
    },
  });
};
