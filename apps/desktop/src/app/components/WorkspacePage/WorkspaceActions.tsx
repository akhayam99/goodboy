import type { WorkspaceId } from '@goodboy/types';
import { ObjectOverflowMenu } from '../../../features/actions/ObjectOverflowMenu';
import type { SettingsFlow } from '../../../features/settings/settingsFocus';
import { useAppStore } from '../../../store';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onOpenFlow: (flow: SettingsFlow) => void;
};

export const WorkspaceActions = ({ workspaceId, onOpenFlow }: Props) => {
  const hasOtherWorkspace = useAppStore((state) =>
    state.workspaces.some((workspace) => workspace.id !== workspaceId),
  );
  return (
    <ObjectOverflowMenu
      label="More for this workspace"
      size="control"
      isVerbWhenLone
      target={{
        kind: 'workspacePage',
        facts: {
          onCopy: hasOtherWorkspace ? () => onOpenFlow('copy') : null,
          onRestore: () => onOpenFlow('restore'),
        },
      }}
    />
  );
};
