import type { WorkspaceId } from '@goodboy/types';
import { Button, Notice } from '@goodboy/ui';
import { useState } from 'react';
import { STORAGE_KEYS, persistedPref } from '../../../../../shared/lib/storage-keys';
import { useAppStore } from '../../../../../store';
import { useHadSlackBeforeTeam } from './useHadSlackBeforeTeam';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const HIDDEN = persistedPref<boolean>({
  key: STORAGE_KEYS.isTasksMovedNoteHidden,
  parse: () => true,
  fallback: false,
});

export const TasksMovedNote = ({ workspaceId }: Props) => {
  const hasOldSlack = useHadSlackBeforeTeam({ workspaceId });
  const navigate = useAppStore((state) => state.navigate);
  const [isHidden, setIsHidden] = useState(() => HIDDEN.read());
  if (!hasOldSlack || isHidden) {
    return null;
  }
  const hide = (): void => {
    HIDDEN.write(true);
    setIsHidden(true);
  };
  return (
    <Notice
      tone="info"
      placement="inline"
      title="Slack threads moved to Team"
      actions={
        <>
          <Button variant="ghost" size="sm" onClick={hide}>
            Hide
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate({ studio: { kind: 'team' } })}
          >
            Open Team
          </Button>
        </>
      }
    />
  );
};
