import { useMemo, useState } from 'react';
import { Button, EmptyLine, ICON_SIZE } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';
import type { ReminderEntry, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { snoozeTimesOf } from '../../../calendar/reminders/snoozeTimesOf';
import { noteSectionsOf } from '../../noteSectionsOf';
import type { DueNotes } from '../../dueNotesOf';
import { NoteElsewhere } from './NoteElsewhere';
import { NoteMore } from './NoteMore';
import { NoteRows } from './NoteRows';
import { NoteSection } from './NoteSection';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly now: number;
  readonly isLoaded: boolean;
  readonly elsewhere: DueNotes;
};

type Opened = Readonly<{
  isLate: boolean;
  isNotes: boolean;
  isDone: boolean;
}>;

const LATE_SHOWN = 3;
const NOTES_SHOWN = 12;
const CLOSED: Opened = { isLate: false, isNotes: false, isDone: false };

export const NoteList = ({ workspaceId, entries, now, isLoaded, elsewhere }: Props) => {
  const [opened, setOpened] = useState(CLOSED);
  const sections = useMemo(() => noteSectionsOf({ entries, now }), [entries, now]);
  const { late, today, later, notes, done } = sections;
  const lateShown = opened.isLate ? late : late.slice(0, LATE_SHOWN);
  const notesShown = opened.isNotes ? notes : notes.slice(0, NOTES_SHOWN);

  const lateElsewhere = <NoteElsewhere when="late" entries={elsewhere.late} now={now} />;
  const todayElsewhere = <NoteElsewhere when="today" entries={elsewhere.today} now={now} />;

  if (entries.length === 0) {
    return isLoaded ? (
      <div className="flex min-w-0 flex-col gap-tight">
        <EmptyLine className="px-default">
          Write anything. A date in it becomes a reminder.
        </EmptyLine>
        {lateElsewhere}
        {todayElsewhere}
      </div>
    ) : null;
  }
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {late.length === 0 ? null : (
        <NoteSection
          id="late"
          label="Late"
          isLate
          action={
            late.length === 1 ? null : (
              <Button
                variant="quiet"
                size="xs"
                isFlush
                onClick={() =>
                  void useAppStore.getState().snoozeCaptures({
                    workspaceId,
                    entryIds: late.map((entry) => entry.id),
                    snoozedUntil: snoozeTimesOf({ now: Date.now() }).tomorrowMorning,
                  })
                }
              >
                All to tomorrow
              </Button>
            )
          }
        >
          <NoteRows entries={lateShown} now={now} label="Late" />
          {lateShown.length === late.length ? null : (
            <NoteMore
              count={late.length - lateShown.length}
              what="late"
              onShow={() => setOpened((current) => ({ ...current, isLate: true }))}
            />
          )}
        </NoteSection>
      )}
      {lateElsewhere}
      {today.length === 0 ? null : (
        <NoteSection id="today" label="Today">
          <NoteRows entries={today} now={now} label="Today" />
        </NoteSection>
      )}
      {todayElsewhere}
      {later.length === 0 ? null : (
        <NoteSection id="later" label="Later">
          <NoteRows entries={later} now={now} label="Later" />
        </NoteSection>
      )}
      {notes.length === 0 ? null : (
        <NoteSection id="notes" label="Notes">
          <NoteRows entries={notesShown} now={now} label="Notes" />
          {notesShown.length === notes.length ? null : (
            <NoteMore
              count={notes.length - notesShown.length}
              what="notes"
              onShow={() => setOpened((current) => ({ ...current, isNotes: true }))}
            />
          )}
        </NoteSection>
      )}
      {done.length === 0 ? null : (
        <section aria-label="Done" data-note-section="done" className="flex min-w-0 flex-col">
          <div className="flex h-8 items-center pl-4">
            <Button
              variant="quiet"
              size="xs"
              isFlush
              aria-expanded={opened.isDone}
              onClick={() => setOpened((current) => ({ ...current, isDone: !current.isDone }))}
            >
              {done.length} done
              <ChevronRight
                size={ICON_SIZE.mark}
                aria-hidden
                className={opened.isDone ? 'rotate-90' : undefined}
              />
            </Button>
          </div>
          {opened.isDone ? <NoteRows entries={done} now={now} label="Done" /> : null}
        </section>
      )}
    </div>
  );
};
