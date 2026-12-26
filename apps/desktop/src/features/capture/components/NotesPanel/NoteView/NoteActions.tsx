import { useState } from 'react';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';
import type { ReminderEntry } from '@goodboy/types';
import { usePendingAction } from '../../../../../shared/hooks/usePendingAction';
import { useAppStore } from '../../../../../store';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import { captureAtOf } from '../../../captureAtOf';
import { isRepeatAhead } from '../../../repeat/isRepeatAhead';
import { repeatRuleOf } from '../../../repeat/repeatRuleOf';
import { startSessionFromCapture } from '../../../startSessionFromCapture';
import { NoteLater } from './NoteLater';

type Props = {
  readonly entry: ReminderEntry;
  readonly now: number;
  readonly onSave: () => Promise<void>;
  readonly onLeave: () => void;
};

const FAILED = "Couldn't change the note";

export const NoteActions = ({ entry, now, onSave, onLeave }: Props) => {
  const [isLaterOpen, setIsLaterOpen] = useState(false);
  const isHere = useAppStore((state) => state.currentWorkspaceId === entry.workspaceId);
  const isDone = entry.doneAt !== null;
  const isWaitingLine =
    entry.dueAt === null && entry.trigger !== 'none' && entry.trigger !== 'time';
  const { pendingKeys, run } = usePendingAction({ workspaceId: entry.workspaceId });
  const isSkip = !isDone && isRepeatAhead({ entry, now });
  const repeatedWord = isSkip ? 'Skip this time' : 'Done for this time';
  const openWord = repeatRuleOf({ value: entry.repeatRule }) === null ? 'Done' : repeatedWord;
  const finishWord = isDone ? 'Not done' : openWord;
  const target = { workspaceId: entry.workspaceId, entryId: entry.id };

  const finish = async (): Promise<void> => {
    await onSave();
    const state = useAppStore.getState();
    const result = await (isDone ? state.reopenCapture(target) : state.markCaptureDone(target));
    if (result.isOk && !isDone) {
      onLeave();
    }
  };
  const start = async (): Promise<void> => {
    await onSave();
    const state = useAppStore.getState();
    const saved = state.captureEntries.find((candidate) => candidate.id === entry.id) ?? entry;
    state.closeNotes();
    startSessionFromCapture({ entry: saved });
  };
  const remove = async (): Promise<void> => {
    await onSave();
    const result = await useAppStore.getState().deleteCapture(target);
    if (result.isOk) {
      onLeave();
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-default">
      <div className="flex min-w-0 items-center gap-tight">
        <Button
          variant={isDone || isSkip ? 'secondary' : 'primary'}
          isBusy={pendingKeys.has('finish')}
          onClick={() => void run({ key: 'finish', failureTitle: FAILED, task: finish })}
        >
          {finishWord}
        </Button>
        {isDone || isWaitingLine ? null : (
          <Button
            variant="secondary"
            aria-expanded={isLaterOpen}
            onClick={() => setIsLaterOpen((isOpen) => !isOpen)}
          >
            {captureAtOf({ entry, now }) === null ? 'Remind me' : 'Later'}
            <ChevronRight
              size={ICON_SIZE.mark}
              aria-hidden
              className={isLaterOpen ? 'rotate-90' : undefined}
            />
          </Button>
        )}
        {isHere ? (
          <Button
            variant="secondary"
            isBusy={pendingKeys.has('start')}
            onClick={() => void run({ key: 'start', failureTitle: FAILED, task: start })}
          >
            Start a session
          </Button>
        ) : null}
        <span className="min-w-0 flex-1" />
        <Button
          variant="ghost"
          intent={actionIntentOf({ verb: 'Delete' })}
          isBusy={pendingKeys.has('remove')}
          onClick={() => void run({ key: 'remove', failureTitle: FAILED, task: remove })}
        >
          Delete
        </Button>
      </div>
      {isLaterOpen && !isDone ? (
        <NoteLater entry={entry} now={now} onMoved={() => setIsLaterOpen(false)} />
      ) : null}
    </div>
  );
};
