import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { GoneObject } from '../../../../../shared/components/GoneObject';
import { PaneShell } from '@goodboy/ui';
import { leaveRunLevel } from '../../../../workflows/leaveRunLevel';
import { useAttachedWorkflowRuns } from '../../../../workflows/useAttachedWorkflowRuns';
import { OrchestratedRunPage } from '../../OrchestratedRun';
import { RunsLanding } from './RunsLanding';

type Props = {
  readonly session: Session;
  readonly isShown: boolean;
};

export const WorkflowsPane = ({ session, isShown }: Props) => {
  const sessionId = session.id;
  const attachedRuns = useAttachedWorkflowRuns({ session });
  const focusedWorkflowRunId = useAppStore(
    (state) => state.focusedWorkflowRunId[sessionId] ?? null,
  );
  const focusedRun =
    attachedRuns.find(
      ({ run }) => run.id === focusedWorkflowRunId && run.executionMode === 'dynamic',
    ) ?? null;
  const isRunGone =
    focusedWorkflowRunId !== null &&
    !session.workflowRuns.some((run) => run.id === focusedWorkflowRunId);

  if (focusedRun != null) {
    return (
      <OrchestratedRunPage session={session} run={focusedRun.run} workflow={focusedRun.workflow} />
    );
  }

  if (isRunGone) {
    return (
      <PaneShell page="run" title="Run">
        <GoneObject
          noun="run"
          icon={CONCEPT_ICONS.workflows}
          onBack={() => leaveRunLevel({ sessionId })}
        />
      </PaneShell>
    );
  }

  return <RunsLanding session={session} isShown={isShown} />;
};
