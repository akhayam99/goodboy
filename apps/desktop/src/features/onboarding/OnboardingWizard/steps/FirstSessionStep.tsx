import { useEffect, useState } from 'react';
import { Button, Skeleton } from '@goodboy/ui';
import type { Project, ProjectId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectSessionDraft } from '../../../../store/slices/sessionDraft/selectSessionDraft';
import type { IssueCandidate } from '../../../integrations/fetchIssueCandidates';
import type { RunAs } from '../../../session/startRun/runAsOf';
import { StartRun } from '../../../session/startRun/StartRun';
import { useFirstIssues } from '../useFirstIssues';
import { wizardCta } from '../wizardCta';
import type { WizardMode } from '../wizardSteps';
import { HandOff } from './HandOff';
import { IssuesFailure } from './IssuesFailure';
import { NoIssueSource } from './NoIssueSource';
import { pickedIssuePatchOf } from './pickedIssuePatchOf';
import { StepHeading } from './StepHeading';

const LEAD_RUN_AS: RunAs = { kind: 'autoAgent' };

type Target = {
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId | null;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly folder: Project | null;
  readonly mode: WizardMode;
  readonly isLocked: boolean;
  readonly onBack: (() => void) | null;
  readonly onSkip: () => void;
  readonly onStarted: () => void;
  readonly onOpenTools: (() => void) | null;
};

export const FirstSessionStep = ({
  workspaceId,
  folder,
  mode,
  isLocked,
  onBack,
  onSkip,
  onStarted,
  onOpenTools,
}: Props) => {
  const [target] = useState<Target>(() => ({ workspaceId, projectId: folder?.id ?? null }));
  const issues = useFirstIssues({ workspaceId: target.workspaceId });
  const folderName = folder?.name ?? 'this workspace';
  const picked = useAppStore(
    (state) =>
      selectSessionDraft({ state, workspaceId: target.workspaceId }).pickedIssues[0] ?? null,
  );
  const goal = useAppStore(
    (state) => selectSessionDraft({ state, workspaceId: target.workspaceId }).workflowGoal,
  );
  const patchSessionDraft = useAppStore((state) => state.patchSessionDraft);
  const cta = wizardCta({ step: 'first-session', mode, readyCount: 0, hasFailed: false });
  const hasRows = issues.isLoaded && issues.rows.length > 0;

  useEffect(() => {
    patchSessionDraft({
      workspaceId: target.workspaceId,
      patch: { projectIds: target.projectId === null ? [] : [target.projectId] },
    });
  }, [patchSessionDraft, target.projectId, target.workspaceId]);

  const pickIssue = (issue: IssueCandidate) => {
    patchSessionDraft({
      workspaceId: target.workspaceId,
      patch: pickedIssuePatchOf({ goal, picked, issue }),
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <StepHeading
        title="Write your first task"
        line="The Lead plans it in its own branch, and nothing is pushed."
      />
      {issues.hasSources && !issues.isLoaded ? (
        <Skeleton className="h-36 w-full rounded-lg" />
      ) : null}
      {hasRows ? (
        <HandOff
          rows={issues.rows}
          folderName={folderName}
          pickedId={picked?.externalId ?? null}
          onPick={pickIssue}
        />
      ) : null}
      {issues.isLoaded && issues.failure !== null ? (
        <IssuesFailure failure={issues.failure} onOpenTools={onOpenTools} />
      ) : null}
      <div className="flex flex-col gap-3">
        <StartRun
          workspaceId={target.workspaceId}
          sessionId={null}
          hint={null}
          isQuiet
          startRunAs={LEAD_RUN_AS}
          demoAnchor="setup-first-start"
          placeholder={`What should get done in ${folderName}?`}
          onStarted={onStarted}
          actions={({ isStarting }) => (
            <>
              {onBack === null ? null : (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-muted-foreground"
                  disabled={isLocked || isStarting}
                  onClick={onBack}
                >
                  Back
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                disabled={isLocked || isStarting}
                onClick={onSkip}
              >
                {cta.skip}
              </Button>
            </>
          )}
        />
        {issues.hasSources ? null : <NoIssueSource onConnect={onOpenTools} />}
      </div>
    </div>
  );
};
