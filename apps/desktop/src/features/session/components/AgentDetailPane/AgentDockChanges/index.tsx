import { useMemo, useState } from 'react';
import type { Agent, SessionId, SessionProjectMount } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useConversationAsks } from '../../../../../store/hooks/useConversationAsks';
import { glanceOf } from '../../../glance/glanceOf';
import { classifyAgent } from '../../../agent-kind';
import { isReadOnlyAgent } from '../../../isReadOnlyAgent';
import { useWorktreeStatuses } from '../../../hooks/useWorktreeStatuses';
import { dockBranchesOf } from '../dockBranchesOf';
import { AgentDockBranch } from './AgentDockBranch';

type Props = {
  readonly sessionId: SessionId;
  readonly agent: Agent;
};

const DONE_TONE = glanceOf({ state: 'done', sentence: '' }).tone;
const VISIBLE_BRANCHES = 3;

export const AgentDockChanges = ({ sessionId, agent }: Props) => {
  const mounts = useAppStore((state) => state.sessionProjectMounts[sessionId] ?? EMPTY_ARRAY);
  const [isExpanded, setIsExpanded] = useState(false);
  const isLead = classifyAgent({ agent, override: null }) === 'auto';
  const isReadOnly = isReadOnlyAgent({ agent });
  const worked = useMemo((): ReadonlyArray<SessionProjectMount> => {
    if (isReadOnly) {
      return [];
    }
    if (isLead) {
      return mounts;
    }
    return mounts.filter((candidate) => candidate.mountId === agent.mountId);
  }, [agent.mountId, isLead, isReadOnly, mounts]);
  const targets = useMemo(
    () =>
      worked.flatMap((mount) =>
        mount.worktreePath === null
          ? []
          : [{ worktreePath: mount.worktreePath, baseBranch: mount.baseBranch ?? undefined }],
      ),
    [worked],
  );
  const statuses = useWorktreeStatuses({ targets });
  const { permissions, questions } = useConversationAsks({ sessionId, agentId: agent.id });
  const hasAsk = permissions.length > 0 || questions.length > 0;
  const branches = useMemo(() => dockBranchesOf({ mounts: worked, statuses }), [worked, statuses]);
  if (hasAsk || branches.length === 0) {
    return null;
  }
  const shown = isExpanded ? branches : branches.slice(0, VISIBLE_BRANCHES);
  const hiddenCount = branches.length - shown.length;
  const filledMountId = branches.find((branch) => branch.isBlocked)?.mountId;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {shown.map((branch) => (
        <AgentDockBranch
          key={branch.mountId}
          sessionId={sessionId}
          branch={branch}
          tone={DONE_TONE}
          isFilled={branch.mountId === filledMountId}
        />
      ))}
      {hiddenCount > 0 ? (
        <Button
          variant="quiet"
          size="sm"
          className="justify-start"
          onClick={() => setIsExpanded(true)}
        >
          {`+${hiddenCount} more`}
        </Button>
      ) : null}
    </div>
  );
};
