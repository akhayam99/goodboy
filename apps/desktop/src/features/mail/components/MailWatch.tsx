import type { WorkspaceId } from '@goodboy/types';
import { useEffect } from 'react';
import { useAppStore } from '../../../store';
import { useMailInbox } from '../hooks/useMailInbox';
import { useMailSync } from '../hooks/useMailSync';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly shownKey: string;
};

export const MailWatch = ({ workspaceId, shownKey }: Props) => {
  useMailSync({ workspaceId, shownKey });
  const { view } = useMailInbox({ workspaceId });
  const waiting = view === null ? null : view.you.length;

  useEffect(() => {
    if (waiting !== null) {
      useAppStore.getState().setMailWaiting({ workspaceId, count: waiting });
    }
  }, [workspaceId, waiting]);

  return null;
};
