import { CHECK_STATE } from '../../store/slices/notifications/errorRecovery';
import { useMemo, useState } from 'react';
import { Link2 } from '@goodboy/ui/icons';
import { useShallow } from 'zustand/react/shallow';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { isoNow } from '@goodboy/types/helpers';
import { ICON_SIZE, Listbox, type ListboxOption } from '@goodboy/ui';

import { useAppStore } from '../../store';
import { sessionTitle } from '../../shared/utils/sessionTitle';
import type { LaunchExternalTask } from './launchSpecFor';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly task: LaunchExternalTask;
  readonly openEvent?: string;
  readonly label?: string;
};

type LinkParams = {
  readonly sessionId: SessionId;
};

export const LinkToSessionPicker = ({
  workspaceId,
  task,
  openEvent,
  label = 'Link to a session',
}: Props) => {
  const sessions = useAppStore(
    useShallow((state) => state.sessions.filter((session) => session.workspaceId === workspaceId)),
  );
  const linkSessionExternalTask = useAppStore((state) => state.linkSessionExternalTask);
  const reportError = useAppStore((state) => state.reportError);
  const [isLinking, setIsLinking] = useState(false);
  const options = useMemo(
    (): ReadonlyArray<ListboxOption<SessionId>> =>
      [...sessions]
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .map((session) => ({ value: session.id, label: sessionTitle({ session }) })),
    [sessions],
  );

  if (options.length === 0) {
    return null;
  }

  const link = async ({ sessionId }: LinkParams): Promise<void> => {
    setIsLinking(true);
    try {
      await linkSessionExternalTask(sessionId, {
        ...task,
        createdAt: isoNow(),
      });
    } catch (error: unknown) {
      void reportError({ recovery: CHECK_STATE, title: "Couldn't link the session", error });
    } finally {
      setIsLinking(false);
    }
  };

  return (
    <Listbox
      trigger="field"
      size="sm"
      openEvent={openEvent}
      searchable
      ariaLabel="Link to a session"
      searchLabel="Search sessions"
      searchPlaceholder="Search sessions"
      noun="session"
      isBusy={isLinking}
      value={null}
      options={options}
      valueLabel={
        <>
          <Link2 size={ICON_SIZE.row} aria-hidden className="shrink-0 text-muted-foreground" />
          <span className="truncate">{label}</span>
        </>
      }
      onChange={(sessionId) => void link({ sessionId })}
    />
  );
};
