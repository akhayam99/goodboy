import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { guidanceShownOf } from '../../startRun/guidanceShownOf';
import { workspaceInstructionsOf } from '../../../../shared/utils/workspaceInstructionsOf';
import { StartGuidanceChip } from './StartGuidanceChip';

type PickParams = {
  readonly next: string | null;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly picked: string | null;
  readonly isDisabled: boolean;
  readonly onPick: (params: PickParams) => void;
};

export const StartGuidanceSetting = ({ workspaceId, picked, isDisabled, onPick }: Props) => {
  const workspaceName = useAppStore(
    (state) =>
      state.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? 'the workspace',
  );
  const workspaceText = useAppStore((state) => workspaceInstructionsOf({ state, workspaceId }));
  return (
    <StartGuidanceChip
      workspaceId={workspaceId}
      value={guidanceShownOf({ picked, workspace: workspaceText })}
      workspaceText={workspaceText}
      workspaceName={workspaceName}
      isDisabled={isDisabled}
      onPick={onPick}
    />
  );
};
