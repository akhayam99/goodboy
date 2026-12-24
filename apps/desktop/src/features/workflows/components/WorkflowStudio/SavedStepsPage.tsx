import { PaneShell } from '@goodboy/ui';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { useStudioBack } from '../../../../shared/hooks/useStudioBack';
import { NAMES } from '../../../../shared/utils/names';
import { SavedStepsList } from './SavedStepsList';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly connectedProviders: ReadonlyArray<ProviderId>;
  readonly onOpenList: () => void;
};

export const SavedStepsPage = ({ workspaceId, connectedProviders, onOpenList }: Props) => {
  const back = useStudioBack({ word: NAMES.workflows, onBack: onOpenList });
  return (
    <PaneShell page="workflows" back={back} title="Saved steps">
      <SavedStepsList workspaceId={workspaceId} connectedProviders={connectedProviders} />
    </PaneShell>
  );
};
