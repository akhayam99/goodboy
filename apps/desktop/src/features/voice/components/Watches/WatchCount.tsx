import { Button, ICON_SIZE } from '@goodboy/ui';
import { Eye } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Props = {
  readonly workspaceId: WorkspaceId | null;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

export const WatchCount = ({ workspaceId, isOpen, onToggle }: Props) => {
  const count = useAppStore(
    (state) =>
      Object.values(state.voiceWatches).filter(
        (watch) => watch.state === 'waiting' && watch.workspaceId === workspaceId,
      ).length,
  );
  if (count === 0) {
    return null;
  }
  return (
    <Button variant="quiet" size="sm" aria-expanded={isOpen} onClick={onToggle}>
      <Eye size={ICON_SIZE.control} aria-hidden />
      {count} watching
    </Button>
  );
};
