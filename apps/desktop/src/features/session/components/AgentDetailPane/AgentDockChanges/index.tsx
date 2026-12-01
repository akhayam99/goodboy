import { useMemo, useState } from 'react';
import type { Agent, SessionId, SessionProjectMount } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useConversationAsks } from '../../../../../store/hooks/useConversationAsks';
import { classifyAgent } from '../../../agent-kind';
import { isReadOnlyAgent } from '../../../isReadOnlyAgent';
import { useWorktreeStatuses } from '../../../hooks/useWorktreeStatuses';
import { dockBranchesOf } from '../dockBranchesOf';
import { AgentDockBranch } from './AgentDockBranch';

type Props = {
  readonly sessionId: SessionId;
  readonly agent: Agent;
};

const VISIBLE_BRANCHES = 3;

export const AgentDockChanges = ({ sessionId, agent }: Props) => {
  const mounts = useAppStore((state) => state.sessionProjectMounts[sessionId] ?? EMPTY_ARRAY);
  const [expandedFor, setExpandedFor] = useState('');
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
  const branchKey = branches.map((branch) => branch.mountId).join('|');
  const shown = expandedFor === branchKey ? branches : branches.slice(0, VISIBLE_BRANCHES);
  const hiddenCount = branches.length - shown.length;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {shown.map((branch) => (
        <AgentDockBranch key={branch.mountId} sessionId={sessionId} branch={branch} />
      ))}
      {hiddenCount > 0 ? (
        <Button
          variant="quiet"
          size="sm"
          className="justify-start"
          onClick={() => setExpandedFor(branchKey)}
        >
          {`+${hiddenCount} more`}
        </Button>
      ) : null}
    </div>
  );
};
