import { Button, Notice, ScrollFade } from '@goodboy/ui';
import type { ReminderEntry, ReminderId } from '@goodboy/types';
import { usePendingAction } from '../../../../../shared/hooks/usePendingAction';
import { useAppStore } from '../../../../../store';
import type { NoteEditStatus } from '../../../../../store/slices/notes/state';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import { noteFullOf } from '../../../noteFullOf';

type Props = {
  readonly entryId: ReminderId;
  readonly status: NoteEditStatus;
  readonly other: ReminderEntry | null;
};

type ChoiceParams = {
  readonly choice: 'keepMine' | 'keepBoth' | 'keepOther';
};

const FAILED = "Couldn't save the note";
const RETRY = 'retry';

export const NoteChanged = ({ entryId, status, other }: Props) => {
  const { pendingKeys, run } = usePendingAction({ workspaceId: other?.workspaceId ?? null });
  const settleTo = async ({ choice }: ChoiceParams): Promise<void> => {
    const added = await useAppStore.getState().settleNoteEdit({ entryId, choice });
    if (choice !== 'keepMine' && (added !== null || choice === 'keepOther')) {
      useAppStore.getState().openNotes({ entryId: added ?? (other === null ? null : entryId) });
    }
  };
  const settle = ({ choice }: ChoiceParams): Promise<boolean> =>
    run({ key: choice, failureTitle: FAILED, task: () => settleTo({ choice }) });
  if (status === 'typing') {
    return null;
  }
  if (status === 'failed') {
    return (
      <Notice
        tone="danger"
        placement="inline"
        role="alert"
        title="Couldn't save the note. Your text is still here."
        actions={
          <Button
            size="sm"
            variant="secondary"
            isBusy={pendingKeys.has(RETRY)}
            onClick={() =>
              void run({
                key: RETRY,
                failureTitle: FAILED,
                task: () => useAppStore.getState().saveNoteEdit({ entryId }),
              })
            }
          >
            Retry
          </Button>
        }
      />
    );
  }
  const isGone = status === 'gone' || other === null;
  const otherVerb = isGone ? 'Discard my text' : 'Keep the other';
  return (
    <Notice
      tone="warning"
      placement="inline"
      role="alert"
      title={isGone ? 'Deleted in another window' : 'Changed in another window'}
      body={
        isGone ? (
          'Your text is still here.'
        ) : (
          <ScrollFade className="max-h-32 min-h-0" fadeSize={12} isPageScroller={false}>
            <p dir="auto" data-note-other="" className="whitespace-pre-wrap wrap-anywhere">
              {noteFullOf({ words: other })}
            </p>
          </ScrollFade>
        )
      }
      actions={
        <>
          <Button
            size="sm"
            variant="secondary"
            isBusy={pendingKeys.has('keepBoth')}
            onClick={() => void settle({ choice: 'keepBoth' })}
          >
            {isGone ? 'Save as a new note' : 'Keep both'}
          </Button>
          {isGone ? null : (
            <Button
              size="sm"
              variant="ghost"
              isBusy={pendingKeys.has('keepMine')}
              onClick={() => void settle({ choice: 'keepMine' })}
            >
              Keep mine
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            intent={actionIntentOf({ verb: otherVerb })}
            isBusy={pendingKeys.has('keepOther')}
            onClick={() => void settle({ choice: 'keepOther' })}
          >
            {otherVerb}
          </Button>
        </>
      }
    />
  );
};
