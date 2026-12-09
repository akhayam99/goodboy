import type { ProviderId, TaskModelPreference, WorkspaceId } from '@goodboy/types';
import { OrchestratorModelPickRow, TaskModelRow } from '../../../providers/defaultsPanelSurfaces';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly preference: TaskModelPreference | null;
  readonly connectedProviderIds: ReadonlyArray<ProviderId>;
  readonly isDisabled: boolean;
  readonly onChange: (preference: TaskModelPreference | null) => void;
};

export const OlderPlanRunsBand = ({
  workspaceId,
  preference,
  connectedProviderIds,
  isDisabled,
  onChange,
}: Props) => (
  <>
    <TaskModelRow
      workspaceId={workspaceId}
      task="workflow_orchestrator"
      label="Orchestrator"
      help="Only used by plan runs from an earlier version."
      preference={preference}
      connectedProviderIds={connectedProviderIds}
      disabled={isDisabled}
      onChange={onChange}
    />
    <OrchestratorModelPickRow workspaceId={workspaceId} />
  </>
);
