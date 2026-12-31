import type { WorkspaceId } from '@goodboy/types';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { MessagesSquare } from '@goodboy/ui/icons';
import { useOpenSession } from '../../../../../../shared/hooks/useOpenSession';
import { requestOpenLink } from '../../../../../../shared/lib/requestOpenLink';
import { sessionTitle } from '../../../../../../shared/utils/sessionTitle';
import { useAppStore } from '../../../../../../store';
import { sessionById } from '../../../../../../store/slices/sessions/sessionIndex';
import type { BugLook } from '../../../../bug/bugLookTypes';
import { openLookPlace } from '../../../../work/openLookPlace';
import type { TeamSheet } from '../teamSheetTypes';

type SheetParams = { readonly sheet: TeamSheet };

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly look: Pick<BugLook, 'readTask' | 'task' | 'sessionId'>;
  readonly canDraft: boolean;
  readonly canOpenSheet: boolean;
  readonly onSheet: (params: SheetParams) => void;
  readonly onDraft: () => void;
};

export const LookNext = ({
  workspaceId,
  look: { readTask, task, sessionId },
  canDraft,
  canOpenSheet,
  onSheet,
  onDraft,
}: Props) => {
  const title = useAppStore((state) => {
    const session = sessionId === null ? undefined : sessionById(state.sessions, sessionId);
    return session === undefined ? null : sessionTitle({ session });
  });
  const openSession = useOpenSession();
  return (
    <div className="flex min-w-0 flex-wrap gap-tight">
      {readTask === null ? null : (
        <Button
          variant="secondary"
          size="xs"
          onClick={() =>
            void openLookPlace({
              workspaceId,
              place: { kind: 'task', recordKey: readTask.recordKey, url: readTask.url },
              label: readTask.key,
            })
          }
        >
          {`Open ${readTask.key}`}
        </Button>
      )}
      {task === null ? (
        <Button
          variant="secondary"
          size="xs"
          disabled={!canOpenSheet}
          onClick={() => onSheet({ sheet: 'task' })}
        >
          Create a task
        </Button>
      ) : (
        <Button variant="secondary" size="xs" onClick={() => requestOpenLink({ url: task.url })}>
          {`Open ${task.key}`}
        </Button>
      )}
      {sessionId === null || title === null ? (
        <Button
          variant="secondary"
          size="xs"
          disabled={!canOpenSheet}
          onClick={() => onSheet({ sheet: 'session' })}
        >
          Start a session
        </Button>
      ) : (
        <Button
          variant="secondary"
          size="xs"
          className="min-w-0 max-w-36"
          aria-label={`Open the session ${title}`}
          onClick={() => openSession({ sessionId })}
        >
          <MessagesSquare size={ICON_SIZE.row} aria-hidden className="shrink-0" />
          <span className="min-w-0 truncate">{title}</span>
        </Button>
      )}
      <Button variant="secondary" size="xs" disabled={!canDraft} onClick={onDraft}>
        Draft a reply
      </Button>
    </div>
  );
};
