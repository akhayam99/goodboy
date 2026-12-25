import type { Agent, SessionId } from '@goodboy/types';
import { Notice } from '@goodboy/ui';
import { DockStateLine } from '../../../shared/components/DockStateLine';
import { useEndedRunIds } from '../../../shared/hooks/useEndedRunIds';
import { useAppStore } from '../../../store';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { autoTreeLive } from '../../live-state/adapters/autoTreeLive';
import { autoGlanceOf } from '../glance/autoGlanceOf';
import type { AutoTreeActions } from './useAutoTreeActions';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly rootAgent: Agent;
  readonly actions: AutoTreeActions;
};

export const AutoDockLive = ({ sessionId, view, rootAgent, actions }: Props) => {
  const rootTurn = useAppStore((state) => state.agentTurnState[rootAgent.id] ?? null);
  const endedAgentIds = useEndedRunIds({ sessionId });
  const isRootLive = rootTurn?.kind === 'running' || rootTurn?.kind === 'starting';
  const facts = isRootLive
    ? null
    : autoTreeLive({ view, rootTurn, rootAgent, lastTool: null, project: null });
  const isStoppedUnannounced = facts?.state === 'stopped' && rootAgent.status !== 'stopped';
  const failure = view.tree.phase === 'blocked' ? null : actions.failure;
  if (!isStoppedUnannounced && failure === null) {
    return null;
  }
  const glance = autoGlanceOf({
    view,
    rootTurn,
    isEnded: endedAgentIds.has(rootAgent.id),
    isAgentAsking: false,
  });
  return (
    <div data-dock-state="" className="flex min-w-0 flex-col gap-1">
      {isStoppedUnannounced ? (
        <DockStateLine state="stopped" tone={glance.tone} sentence={glance.sentence} />
      ) : null}
      {failure === null ? null : (
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title={failure.title}
          body={failure.message}
        />
      )}
    </div>
  );
};
