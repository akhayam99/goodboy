import { useCallback, useEffect, useRef, useState } from 'react';
import { EmptyLine, Skeleton } from '@goodboy/ui';
import type { Project, ProviderId, WorkspaceId } from '@goodboy/types';
import { PickRows } from '../../../shared/components/PickRows';
import { useAppStore } from '../../../store';
import { selectSessionDraft } from '../../../store/slices/sessionDraft/selectSessionDraft';
import { ToolConnectPanel } from '../../connections/ToolConnectPanel';
import { useToolConnections } from '../../integrations/useToolConnections';
import { issueGoalOf } from '../../session/issueGoalOf';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { EXPLAIN_ID } from './explainId';
import { explainTaskOf } from './explainTaskOf';
import { TaskBox } from '../../session/startRun/TaskBox';
import { taskItemsOf } from './taskItemsOf';
import type { TaskTool } from './taskToolList';
import { TaskTools } from './TaskTools';
import { useFirstIssues } from './useFirstIssues';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly folder: Project;
  readonly agentId: ProviderId | null;
  readonly isLocked?: boolean;
  readonly label: string;
  readonly onStarted?: () => void;
};

type PickParams = {
  readonly id: string;
};

export const FirstTask = ({
  workspaceId,
  folder,
  agentId,
  isLocked = false,
  label,
  onStarted,
}: Props) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const { connected } = useToolConnections({ workspaceId });
  const [openTool, setOpenTool] = useState<TaskTool | null>(null);
  const closeTool = useCallback(() => setOpenTool(null), []);
  const issues = useFirstIssues({ workspaceId });
  const patchSessionDraft = useAppStore((state) => state.patchSessionDraft);
  const picked = useAppStore(
    (state) => selectSessionDraft({ state, workspaceId }).pickedIssues[0] ?? null,
  );
  const goal = useAppStore((state) => selectSessionDraft({ state, workspaceId }).workflowGoal);
  const explainText = explainTaskOf({ folderName: folder.name });
  const markedId =
    picked !== null
      ? `${picked.provider}:${picked.externalId}`
      : goal.trim() === explainText
        ? EXPLAIN_ID
        : null;

  useEffect(() => {
    patchSessionDraft({ workspaceId, patch: { projectIds: [folder.id] } });
  }, [folder.id, patchSessionDraft, workspaceId]);

  const pick = ({ id }: PickParams): void => {
    const issue = issues.rows.find((row) => `${row.provider}:${row.externalId}` === id) ?? null;
    patchSessionDraft({
      workspaceId,
      patch:
        issue === null
          ? { pickedIssues: [], workflowGoal: explainText }
          : { pickedIssues: [issue], workflowGoal: issueGoalOf({ candidate: issue }) },
    });
    window.requestAnimationFrame(() => boxRef.current?.scrollIntoView({ block: 'nearest' }));
  };

  if (openTool !== null) {
    return (
      <ToolConnectPanel
        workspaceId={workspaceId}
        tool={openTool}
        why="To start from your issues"
        isConnected={connected[openTool]}
        onClose={closeTool}
      />
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-default text-left">
      <div className="flex min-w-0 flex-col gap-0.5">
        {issues.hasSources && !issues.isLoaded ? (
          <Skeleton className="h-36 w-full rounded-lg" />
        ) : null}
        <PickRows
          label={label}
          items={taskItemsOf({
            issues: issues.isLoaded ? issues.rows : [],
            folderName: folder.name,
          })}
          markedId={markedId}
          isDisabled={isLocked}
          onMark={pick}
        />
      </div>
      {issues.isLoaded && issues.failure !== null ? (
        <EmptyLine>{`Couldn't load your issues. ${issues.failure}`}</EmptyLine>
      ) : null}
      <div ref={boxRef} className="min-w-0 scroll-my-section">
        <TaskBox
          workspaceId={workspaceId}
          explainText={explainText}
          agentName={agentId === null ? 'An agent' : PROVIDER_LABEL[agentId]}
          isInPlace={folder.kind !== 'repo'}
          onStarted={onStarted}
        />
      </div>
      <TaskTools
        connected={connected}
        isLocked={isLocked}
        onPick={({ tool }) => setOpenTool(tool)}
      />
    </div>
  );
};
