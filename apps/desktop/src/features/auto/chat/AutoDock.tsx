import { useState } from 'react';
import type { Agent, SessionId } from '@goodboy/types';
import { useEndedRunIds } from '../../../shared/hooks/useEndedRunIds';
import { EMPTY_ARRAY, useAppStore } from '../../../store';
import { useConversationAsks } from '../../../store/hooks/useConversationAsks';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { autoTreeWordOf } from '../autoTreeWordOf';
import { dockPlanOf } from '../dockPlanOf';
import { planDiscardAskOf } from '../planDiscardAskOf';
import { askBarsOf } from './askBarOf';
import { AutoBrowserStart } from './AutoBrowserStart';
import { AutoDockBreaker } from './AutoDockBreaker';
import { AutoDockAttachments } from './AutoDockAttachments';
import { AutoDockAsk } from './AutoDockAsk';
import { AutoDockHold } from './AutoDockHold';
import { AutoDockLive } from './AutoDockLive';
import { LeadBudgetNotice } from './LeadBudgetNotice';
import { leadBudgetNoticeOf } from './leadBudgetNoticeOf';
import { AutoDockMerged } from './AutoDockMerged';
import { AutoDockNotes } from './AutoDockNotes';
import { levelGateOf } from '@goodboy/core/auto';
import { AutoDockPlan } from './AutoDockPlan';
import { AutoNextAction } from './AutoNextAction';
import { AutoProjectAsk } from './AutoProjectAsk';
import { dockNextStepOf } from './dockNextStepOf';
import { projectAskOf } from './projectAskOf';
import type { AutoTreeActions } from './useAutoTreeActions';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly rootAgent: Agent;
  readonly onOpenArtifact: (artifactId: string) => void;
  readonly actions: AutoTreeActions;
  readonly isInStrip?: boolean;
};

const AT_REST: ReadonlySet<AutoTreeView['tree']['phase']> = new Set([
  'answering',
  'done',
  'finished',
]);

export const AutoDock = ({
  sessionId,
  view,
  rootAgent,
  onOpenArtifact,
  actions,
  isInStrip = false,
}: Props) => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY);
  const { permissions, questions } = useConversationAsks({ sessionId, agentId: rootAgent.id });
  const [untold, setUntold] = useState<Readonly<Record<string, string>>>({});
  const rootTurn = useAppStore((state) => state.agentTurnState[rootAgent.id] ?? null);
  const endedAgentIds = useEndedRunIds({ sessionId });
  const hasAskAbove = permissions.length > 0 || questions.length > 0;
  const isHoldShown =
    !hasAskAbove &&
    view.hold != null &&
    autoTreeWordOf({ view, rootTurn, isEnded: endedAgentIds.has(rootAgent.id) }).lead.stop ===
      'waitsForYou';
  const plan = dockPlanOf({ view });
  const isPlanWaiting = plan?.kind === 'waiting';
  const nextStep = dockNextStepOf({ view, agents, untold });
  const isRevisionAsked = nextStep !== null && nextStep.reviseOf === plan?.row.artifact.artifactId;
  const isPlanApproveShown =
    plan !== null && !isHoldShown && (plan.kind === 'waiting' || plan.kind === 'updating');
  const isNextShown =
    !hasAskAbove && !isHoldShown && nextStep !== null && (!isPlanWaiting || isRevisionAsked);
  const projectAsk =
    hasAskAbove || isHoldShown || isPlanWaiting || isNextShown ? null : projectAskOf({ view });
  const asks = askBarsOf({ view });
  const budgetNotice = leadBudgetNoticeOf({
    view,
    isRootLive: rootTurn?.kind === 'running' || rootTurn?.kind === 'starting',
  });
  const askBar =
    hasAskAbove || isHoldShown || isPlanWaiting || isNextShown || projectAsk !== null
      ? null
      : asks.first;
  return (
    <div data-auto-dock="" data-dock-row="" className="flex min-w-0 flex-col gap-2 empty:hidden">
      <AutoDockMerged sessionId={sessionId} view={view} actions={actions} />
      <AutoDockBreaker view={view} actions={actions} />
      {!isHoldShown ? null : (
        <AutoDockHold sessionId={sessionId} view={view} rootAgent={rootAgent} actions={actions} />
      )}
      {plan === null || isHoldShown ? null : (
        <AutoDockPlan
          sessionId={sessionId}
          dockPlan={plan}
          onOpen={onOpenArtifact}
          isSettledHidden={
            AT_REST.has(view.tree.phase) ||
            isInStrip ||
            (view.level !== undefined &&
              levelGateOf({
                level: view.level,
                decision: { kind: 'permission', action: 'approvePlan' },
              }) === 'free')
          }
          discardAsk={planDiscardAskOf({ view, row: plan.row })}
        />
      )}
      {!isNextShown ? null : nextStep.action.browser !== null ? (
        <AutoBrowserStart
          key={nextStep.action.delegationId}
          sessionId={sessionId}
          action={nextStep.action}
          ask={nextStep.action.browser}
          isSecondary={isPlanApproveShown}
        />
      ) : (
        <AutoNextAction
          key={nextStep.action.delegationId}
          sessionId={sessionId}
          rootAgentId={view.tree.rootAgentId}
          action={nextStep.action}
          untold={untold[nextStep.action.delegationId] ?? null}
          isSecondary={isPlanApproveShown}
          onUntold={(content) =>
            setUntold((current) => {
              const rest = Object.fromEntries(
                Object.entries(current).filter(([id]) => id !== nextStep.action.delegationId),
              );
              return content === null ? rest : { ...rest, [nextStep.action.delegationId]: content };
            })
          }
        />
      )}
      {projectAsk === null ? null : (
        <AutoProjectAsk sessionId={sessionId} rootAgentId={rootAgent.id} ask={projectAsk} />
      )}
      {askBar === null ? null : (
        <AutoDockAsk
          sessionId={sessionId}
          view={view}
          rootAgent={rootAgent}
          bar={askBar}
          moreCount={asks.moreCount}
        />
      )}
      <AutoDockNotes sessionId={sessionId} isUpdatedHidden={isInStrip} />
      <AutoDockAttachments sessionId={sessionId} view={view} />
      <AutoDockLive
        sessionId={sessionId}
        view={view}
        rootAgent={rootAgent}
        actions={actions}
        isLimitShown={budgetNotice?.kind === 'limit'}
      />
      {budgetNotice === null ? null : (
        <LeadBudgetNotice key={budgetNotice.treeId} notice={budgetNotice} sessionId={sessionId} />
      )}
    </div>
  );
};
