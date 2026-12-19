import { useAppStore } from '../../../store';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { Copy, RotateCcw } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import type { SettingsFlow } from '../../../features/settings/settingsFocus';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onOpenFlow: (flow: SettingsFlow) => void;
};

export const WorkspaceActions = ({ workspaceId, onOpenFlow }: Props) => {
  const hasOtherWorkspace = useAppStore((state) =>
    state.workspaces.some((workspace) => workspace.id !== workspaceId),
  );
  return (
    <div className="flex items-center gap-tight">
      <Button variant="ghost" size="xs" onClick={() => onOpenFlow('restore')}>
        <RotateCcw size={ICON_SIZE.row} aria-hidden className="shrink-0 text-faint-foreground" />
        Restore all pages
      </Button>
      <Button
        variant="ghost"
        size="xs"
        disabled={!hasOtherWorkspace}
        onClick={() => onOpenFlow('copy')}
      >
        <Copy size={ICON_SIZE.row} aria-hidden className="shrink-0 text-faint-foreground" />
        Copy all pages…
      </Button>
    </div>
  );
};
