import { useState, type ComponentProps } from 'react';
import type { SessionExternalTask, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import type { DistinctTask } from '../../../../shared/utils/distinctTasks';
import { taskIdentityKey } from '../../../../shared/utils/taskIdentityKey';
import type { InboxRecord } from '../../../inbox/types';
import { LinkedTaskRow } from './LinkedTaskRow';
import { unlinkedAmong, type UnlinkedTask } from './unlinkedAmong';
import { UnlinkedLine } from './UnlinkedLine';

type RecordParams = {
  readonly task: SessionExternalTask;
};

type Props = {
  readonly id?: string;
  readonly label: string;
  readonly sessionId: SessionId;
  readonly tasks: ReadonlyArray<DistinctTask>;
  readonly recordOf: (params: RecordParams) => InboxRecord | null;
  readonly onOpened: () => void;
  readonly onPress: ComponentProps<typeof LinkedTaskRow>['onPress'];
};

type UnlinkParams = RecordParams & {
  readonly index: number;
};

type UndoParams = {
  readonly task: UnlinkedTask;
};

export const LinkedTaskList = ({
  id,
  label,
  sessionId,
  tasks,
  recordOf,
  onOpened,
  onPress,
}: Props) => {
  const unlinkSessionExternalTask = useAppStore((state) => state.unlinkSessionExternalTask);
  const reportError = useAppStore((state) => state.reportError);
  const undoLastOperation = useAppStore((state) => state.undoLastOperation);
  const [unlinked, setUnlinked] = useState<ReadonlyArray<UnlinkedTask>>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const unlink = async ({ task, index }: UnlinkParams): Promise<void> => {
    const key = taskIdentityKey({ task });
    setBusyKey(key);
    try {
      const operationId = await unlinkSessionExternalTask(
        sessionId,
        task.provider,
        task.externalId,
        task.projectId,
      );
      if (operationId !== null) {
        setUnlinked((current) => [
          ...current.filter((candidate) => candidate.key !== key),
          { key, identifier: task.identifier, operationId, index },
        ]);
      }
    } catch (failure: unknown) {
      void reportError({
        recovery: CHECK_STATE,
        title: `Couldn't unlink ${task.identifier}`,
        error: failure,
        sessionId,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const undo = async ({ task }: UndoParams): Promise<void> => {
    setBusyKey(task.key);
    await undoLastOperation({ id: task.operationId });
    setBusyKey(null);
    if (useAppStore.getState().undoStack.some((operation) => operation.id === task.operationId)) {
      return;
    }
    setUnlinked((current) => current.filter((candidate) => candidate.key !== task.key));
  };

  const entries = unlinkedAmong({ tasks, unlinked });
  if (entries.length === 0) {
    return null;
  }
  return (
    <ul id={id} aria-label={label} className="flex min-w-0 flex-col">
      {entries.map((entry, index) => (
        <li key={`${entry.kind}:${entry.key}`}>
          {entry.kind === 'linked' ? (
            <LinkedTaskRow
              sessionId={sessionId}
              task={entry.item.task}
              branches={entry.item.branches}
              record={recordOf({ task: entry.item.task })}
              isUnlinking={busyKey === entry.key}
              onOpened={onOpened}
              onUnlink={() => void unlink({ task: entry.item.task, index })}
              onPress={onPress}
            />
          ) : (
            <UnlinkedLine
              identifier={entry.task.identifier}
              isBusy={busyKey === entry.key}
              onUndo={() => void undo({ task: entry.task })}
            />
          )}
        </li>
      ))}
    </ul>
  );
};
