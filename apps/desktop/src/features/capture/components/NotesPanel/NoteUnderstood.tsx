import { ICON_SIZE } from '@goodboy/ui';
import { Bell } from '@goodboy/ui/icons';
import { captureWhenOf } from '../../captureWhenOf';
import type { NoteBoxModel } from './useNoteBox';

type Props = {
  readonly box: NoteBoxModel;
};

export const NoteUnderstood = ({ box }: Props) => {
  const { dueAt } = box.draft;
  if (dueAt === null || box.text.trim() === '') {
    return null;
  }
  return (
    <p id="note-understood" className="flex min-h-7 items-center gap-tight text-ui text-foreground">
      <Bell size={ICON_SIZE.control} aria-hidden className="shrink-0 text-info" />
      {`Reminds you ${captureWhenOf({ at: dueAt, now: box.now, isInSentence: true })}`}
    </p>
  );
};
