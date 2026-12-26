import { useMemo, useState } from 'react';
import type { Agent, SessionId, SessionProjectMount } from '@goodboy/types';
import { FoldLine, StatusDot } from '@goodboy/ui';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useConversationAsks } from '../../../../../store/hooks/useConversationAsks';
import { classifyAgent } from '../../../agent-kind';
import { isReadOnlyAgent } from '../../../isReadOnlyAgent';
import { useWorktreeStatuses } from '../../../hooks/useWorktreeStatuses';
import { dockBranchesOf } from '../dockBranchesOf';
import { dockChangesSummaryOf } from '../dockChangesSummaryOf';
import { AgentDockBranch } from './AgentDockBranch';

type Props = {
  readonly sessionId: SessionId;
  readonly agent: Agent;
};

export const AgentDockChanges = ({ sessionId, agent }: Props) => {
  const mounts = useAppStore((state) => state.sessionProjectMounts[sessionId] ?? EMPTY_ARRAY);
  const [isOpen, setIsOpen] = useState(false);
  const isLead = classifyAgent({ agent, override: null }) === 'auto';
  const isReadOnly = isReadOnlyAgent({ agent });
  const worked = useMemo((): ReadonlyArray<SessionProjectMount> => {
    if (isReadOnly) {
      return [];
    }
    const present = mounts.filter(
      (candidate) =>
        candidate.isAttached &&
        candidate.diskState !== 'missing' &&
        candidate.diskState !== 'removed',
    );
    if (isLead) {
      return present;
    }
    return present.filter((candidate) => candidate.mountId === agent.mountId);
  }, [agent.mountId, isLead, isReadOnly, mounts]);
  const targets = useMemo(
    () =>
      worked.map((mount) => ({
        worktreePath: mount.worktreePath,
        baseBranch: mount.baseBranch ?? undefined,
      })),
    [worked],
  );
  const statuses = useWorktreeStatuses({ targets });
  const { permissions, questions } = useConversationAsks({ sessionId, agentId: agent.id });
  const hasAsk = permissions.length > 0 || questions.length > 0;
  const branches = useMemo(() => dockBranchesOf({ mounts: worked, statuses }), [worked, statuses]);
  if (hasAsk || branches.length === 0) {
    return null;
  }
  const rows = branches.map((branch) => (
    <AgentDockBranch key={branch.mountId} sessionId={sessionId} branch={branch} />
  ));
  if (branches.length === 1) {
    return rows;
  }
  const hasConflicts = branches.some((branch) => branch.kind === 'conflicts');
  return (
    <FoldLine
      glyph={<StatusDot tone={hasConflicts ? 'warning' : 'success'} size="sm" />}
      isOpen={isOpen}
      onSelect={() => setIsOpen((wasOpen) => !wasOpen)}
      body={<div className="flex min-w-0 flex-col items-start gap-1">{rows}</div>}
      dataAttributes={{ 'data-dock-line': 'changes-summary' }}
    >
      {dockChangesSummaryOf({ branches })}
    </FoldLine>
  );
};
