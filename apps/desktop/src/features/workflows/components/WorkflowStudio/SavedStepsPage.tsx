import { PaneShell, PaneTitleRow } from '@goodboy/ui';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { StudioTrail } from '../../../../shared/components/StudioShell/StudioTrail';
import { SavedStepsList } from './SavedStepsList';
import { workflowsTrailHead } from './workflowsTrailHead';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly workspaceName: string;
  readonly connectedProviders: ReadonlyArray<ProviderId>;
  readonly onOpenWorkspace: () => void;
  readonly onOpenList: () => void;
};

export const SavedStepsPage = ({
  workspaceId,
  workspaceName,
  connectedProviders,
  onOpenWorkspace,
  onOpenList,
}: Props) => (
  <PaneShell
    page="workflows"
    lead={
      <StudioTrail
        segments={[
          ...workflowsTrailHead({ workspaceName, onOpenWorkspace, onOpenList }),
          {
            id: 'saved-steps',
            label: 'Saved steps',
            icon: CONCEPT_ICONS.workflows,
          },
        ]}
      />
    }
    header={<PaneTitleRow title="Saved steps" />}
  >
    <SavedStepsList workspaceId={workspaceId} connectedProviders={connectedProviders} />
  </PaneShell>
);
