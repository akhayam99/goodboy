import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { Button, ICON_SIZE, Listbox } from '@goodboy/ui';
import { MessagesSquare } from '@goodboy/ui/icons';
import { useShallow } from 'zustand/react/shallow';
import { useOpenSession } from '../../../../shared/hooks/useOpenSession';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { useAppStore } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { useThreadSessions } from '../../hooks/useThreadSessions';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
};

export const TeamLinkedSessions = ({ workspaceId, thread }: Props) => {
  const sessionIds = useThreadSessions({ workspaceId, thread });
  const openSession = useOpenSession();
  const titles = useAppStore(
    useShallow((state) =>
      sessionIds.map((sessionId) => {
        const session = sessionById(state.sessions, sessionId);
        return session === undefined ? 'Open session' : sessionTitle({ session });
      }),
    ),
  );
  const [first, ...others] = sessionIds;
  if (first === undefined) {
    return null;
  }
  if (others.length === 0) {
    const title = titles[0] ?? 'Open session';
    return (
      <Button
        variant="secondary"
        size="xs"
        className="min-w-20 shrink-[9]"
        aria-label={`Open the session ${title}`}
        onClick={() => openSession({ sessionId: first })}
      >
        <MessagesSquare size={ICON_SIZE.row} aria-hidden className="shrink-0" />
        <span className="min-w-0 truncate">{title}</span>
      </Button>
    );
  }
  return (
    <Listbox
      trigger="chip"
      ariaLabel={`Open one of ${sessionIds.length} sessions`}
      noun="session"
      value={null}
      options={sessionIds.map((sessionId, index) => ({
        value: sessionId,
        label: titles[index] ?? 'Open session',
      }))}
      valueLabel={
        <>
          <MessagesSquare size={ICON_SIZE.row} aria-hidden className="shrink-0" />
          <span className="truncate">{`${sessionIds.length} sessions`}</span>
        </>
      }
      onChange={(sessionId) => openSession({ sessionId })}
    />
  );
};
