import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, EmptyLine, Skeleton, appScrollIntoView } from '@goodboy/ui';
import type { Project, ProviderId, WorkspaceId } from '@goodboy/types';
import { PickRows } from '../../../shared/components/PickRows';
import { useAppStore } from '../../../store';
import { projectById } from '../../../store/slices/projects/projectIndex';
import { selectSessionDraft } from '../../../store/slices/sessionDraft/selectSessionDraft';
import { ToolDoor } from '../../connect/ToolDoor';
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
  const hydrateSessionDraft = useAppStore((state) => state.hydrateSessionDraft);
  const held = useAppStore((state) => selectSessionDraft({ state, workspaceId }).heldGoal);
  const picked = useAppStore(
    (state) => selectSessionDraft({ state, workspaceId }).pickedIssues[0] ?? null,
  );
  const goal = useAppStore((state) => selectSessionDraft({ state, workspaceId }).workflowGoal);
  const place = useAppStore((state) => {
    const [firstId] = selectSessionDraft({ state, workspaceId }).projectIds;
    const first = firstId === undefined ? undefined : projectById(state.projects, firstId);
    return first?.workspaceId === workspaceId ? first : folder;
  });
  const explainText = explainTaskOf({ folderName: place.name });
  const markedId =
    picked !== null
      ? `${picked.provider}:${picked.externalId}`
      : goal.trim() === explainText
        ? EXPLAIN_ID
        : null;

  useEffect(() => {
    hydrateSessionDraft({ workspaceId });
    const state = useAppStore.getState();
    const { projectIds } = selectSessionDraft({ state, workspaceId });
    const hasPickedFolder = projectIds.some(
      (id) => projectById(state.projects, id)?.workspaceId === workspaceId,
    );
    if (hasPickedFolder) {
      return;
    }
    patchSessionDraft({ workspaceId, patch: { projectIds: [folder.id] } });
  }, [folder.id, hydrateSessionDraft, patchSessionDraft, workspaceId]);

  const own =
    goal.trim() === explainText || (picked !== null && goal === issueGoalOf({ candidate: picked }))
      ? ''
      : goal.trim();

  const putBack = (): void =>
    patchSessionDraft({
      workspaceId,
      patch: { pickedIssues: [], workflowGoal: held, heldGoal: own },
    });

  const pick = ({ id }: PickParams): void => {
    const issue = issues.rows.find((row) => `${row.provider}:${row.externalId}` === id) ?? null;
    patchSessionDraft({
      workspaceId,
      patch:
        issue === null
          ? {
              pickedIssues: [],
              workflowGoal: explainText,
              heldGoal: [held, own].filter((text) => text !== '').join('\n\n'),
            }
          : {
              pickedIssues: [issue],
              ...(own === '' && { workflowGoal: issueGoalOf({ candidate: issue }) }),
            },
    });
    window.requestAnimationFrame(() =>
      appScrollIntoView({ element: boxRef.current, block: 'nearest' }),
    );
  };

  if (openTool !== null) {
    return (
      <ToolDoor workspaceId={workspaceId} tool={openTool} onDone={closeTool} onClose={closeTool} />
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
            folderName: place.name,
          })}
          markedId={markedId}
          isDisabled={isLocked}
          onMark={pick}
        />
      </div>
      {issues.isLoaded && issues.failure !== null ? (
        <EmptyLine>{`Couldn't load your issues. ${issues.failure}`}</EmptyLine>
      ) : null}
      <div ref={boxRef} className="flex min-w-0 scroll-my-section flex-col gap-tight">
        <TaskBox
          workspaceId={workspaceId}
          explainText={explainText}
          agentName={agentId === null ? 'An agent' : PROVIDER_LABEL[agentId]}
          isInPlace={place.kind !== 'repo'}
          onStarted={onStarted}
        />
        {held === '' ? null : (
          <Button
            size="xs"
            variant="quiet"
            isFlush
            className="self-start"
            disabled={isLocked}
            onClick={putBack}
          >
            Put your text back
          </Button>
        )}
      </div>
      <TaskTools
        connected={connected}
        isLocked={isLocked}
        onPick={({ tool }) => setOpenTool(tool)}
      />
    </div>
  );
};
