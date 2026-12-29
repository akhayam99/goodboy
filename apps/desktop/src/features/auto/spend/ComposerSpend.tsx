import { ActionSlotSkeleton } from '@goodboy/ui';
import type { AgentId, Session } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { leadSpendRowsOf } from '../../session/glance/leadSpendRowsOf';
import type { AutoTreeOfAgent } from '../autoTreeOfAgent';
import { useAgentSpend } from '../hooks/useAgentSpend';
import { LeadSpendChip } from './LeadSpendChip';
import { SessionLimitSetting } from './SessionLimitSetting';

type Props = {
  readonly session: Session;
  readonly agentId: AgentId;
  readonly tree: AutoTreeOfAgent | null;
};

export const ComposerSpend = ({ session, agentId, tree }: Props) => {
  const spend = useAgentSpend({
    sessionId: session.id,
    agentId: tree === null ? agentId : tree.view.tree.rootAgentId,
    isLead: tree !== null,
  });
  const hasReadRuns = useAppStore((state) => state.autoTreeViews[session.id] !== undefined);
  const hasReadSpend = useAppStore((state) => state.sessionTelemetry[session.id] !== undefined);
  const figures = leadSpendRowsOf({ spend });
  const facts = tree === null ? null : tree.view.budget;
  if (tree !== null && facts !== null) {
    return (
      <LeadSpendChip
        session={session}
        treeId={tree.view.tree.id}
        rootAgentId={tree.view.tree.rootAgentId}
        facts={facts}
        figures={figures}
      />
    );
  }
  if (tree !== null || !hasReadRuns || !hasReadSpend) {
    return <ActionSlotSkeleton gateKey={`composer-spend:${agentId}`} size="xs" words="one" />;
  }
  return <SessionLimitSetting sessionId={session.id} chipText={figures.chip} />;
};
