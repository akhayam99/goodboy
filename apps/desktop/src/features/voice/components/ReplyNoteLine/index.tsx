import { Button } from '@goodboy/ui';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { useAppStore } from '../../../../store';
import { REPLY_IN_CALLS_ROW } from '../../../settings/replyInCallsRow';
import { readInCalls } from '../../reply/readInCalls';
import { replyNoteLineOf } from '../../reply/replyNoteLineOf';
import { replyNoteOf } from '../../reply/replyNoteOf';

const KEY = 'voice-read-in-calls';

export const ReplyNoteLine = () => {
  const note = useAppStore((state) => replyNoteOf({ state }));
  const { pendingKeys, run } = usePendingAction();
  if (note === null) {
    return null;
  }
  const isUnread = note.kind === 'silent' || note.kind === 'cut';
  const canRead = isUnread && !note.isRecording && !note.isQuestion;
  return (
    <div data-reply-note={note.kind} className="flex min-w-0 flex-col items-start">
      <p role="status" className="max-w-full text-meta break-words text-muted-foreground">
        {replyNoteLineOf({ note })}
      </p>
      {canRead ? (
        <Button
          variant="quiet"
          size="sm"
          isFlush
          isBusy={pendingKeys.has(KEY)}
          onClick={() => {
            void run({
              key: KEY,
              failureTitle: REPLY_IN_CALLS_ROW.label,
              task: () => readInCalls({ getState: useAppStore.getState }),
            });
          }}
        >
          {REPLY_IN_CALLS_ROW.label}
        </Button>
      ) : null}
    </div>
  );
};
