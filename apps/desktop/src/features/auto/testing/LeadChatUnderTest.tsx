import type { Agent } from '@goodboy/types';
import { useAppStore } from '../../../store';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { DockStopButton } from '../../../shared/components/DockStopButton';
import { useAskDecisions } from '../../chat/askDecisionSurfaces';
import { DecisionDeskContext } from '../../decisions/decisionDeskContext';
import { DecisionListContext } from '../../decisions/decisionListContext';
import { useDecisionDesk, useDecisionRows } from '../../decisions/decisionSurfaces';
import { AutoDockLive } from '../chat/AutoDockLive';
import { autoDockStopOf } from '../chat/autoDockStopOf';
import { useAutoTreeActions } from '../chat/useAutoTreeActions';
import { planInsertionsOf } from '../decisions/planInsertionsOf';
import { useLeadDecisions } from '../decisions/hooks/useLeadDecisions';

type Props = {
  readonly view: AutoTreeView;
  readonly rootAgent: Agent;
  readonly onOpenArtifact: (artifactId: string) => void;
};

export const LeadChatUnderTest = ({ view, rootAgent, onOpenArtifact }: Props) => {
  const sessionId = view.tree.sessionId;
  const actions = useAutoTreeActions({ sessionId });
  const rootTurn = useAppStore((state) => state.agentTurnState[rootAgent.id] ?? null);
  const desk = useDecisionDesk({ scope: sessionId });
  const lead = useLeadDecisions({ sessionId, view, rootAgent, actions });
  const decisions = useAskDecisions({
    sessionId,
    agentId: rootAgent.id,
    isAskInChat: true,
    given: lead,
  });
  const rows = useDecisionRows({ desk, decisions });
  const stop = autoDockStopOf({
    view,
    rootTurn,
    rootAgent,
    isStopping: actions.isStopping,
    stop: () => void actions.stop({ view }),
  });
  return (
    <DecisionDeskContext.Provider value={desk}>
      <DecisionListContext.Provider value={rows.list}>
        <div data-lead-chat="">
          {[...planInsertionsOf({ sessionId, view, onOpenArtifact }), ...rows.insertions].map(
            (insertion) => (
              <div key={insertion.key} data-insertion={insertion.key}>
                {typeof insertion.node === 'function' ? null : insertion.node}
              </div>
            ),
          )}
          <AutoDockLive sessionId={sessionId} view={view} rootAgent={rootAgent} actions={actions} />
        </div>
        {stop === null ? null : (
          <>
            <p data-stop-sentence="">{stop.sentence}</p>
            <DockStopButton stop={stop} />
          </>
        )}
      </DecisionListContext.Provider>
    </DecisionDeskContext.Provider>
  );
};
