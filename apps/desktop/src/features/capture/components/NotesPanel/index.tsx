import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PopoverPin } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useNow } from '../../../../shared/hooks/useNow';
import { captureDoneSinceOf } from '../../captureDoneSinceOf';
import { dueCapturesOf } from '../../dueCapturesOf';
import { NoteBox } from './NoteBox';
import { NoteElsewhere } from './NoteElsewhere';
import { NoteFound } from './NoteFound';
import { NoteLinks } from './NoteLinks';
import { NoteList } from './NoteList';
import { NoteUnderstood } from './NoteUnderstood';
import { NoteView } from './NoteView';
import { noteKeyStepOf } from './noteKeyStepOf';
import { useNoteBox } from './useNoteBox';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLDivElement>;
};

const CLOCK_MS = 15_000;

export const NotesPanel = ({ workspaceId }: Props) => {
  const now = useNow(CLOCK_MS);
  const rootRef = useRef<HTMLDivElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const all = useAppStore((state) => state.captureEntries);
  const entryId = useAppStore((state) => state.notesPanel.entryId);
  const opened = all.find((entry) => entry.id === entryId) ?? null;
  const hasEdit = useAppStore(
    (state) => entryId !== null && state.noteEdits[entryId] !== undefined,
  );
  const { closeNotes, openNotes } = useAppStore.getState();
  const box = useNoteBox({ workspaceId, onSaved: closeNotes });
  const mine = all.filter((entry) => entry.workspaceId === workspaceId);
  const lateElsewhere = dueCapturesOf({
    entries: all.filter((entry) => entry.workspaceId !== workspaceId),
    now,
  });

  useEffect(() => {
    let isLive = true;
    void useAppStore
      .getState()
      .loadCaptureEntries({ workspaceId, doneSince: captureDoneSinceOf({ now: Date.now() }) })
      .then(() => {
        if (isLive) {
          setIsLoaded(true);
        }
      });
    return () => {
      isLive = false;
    };
  }, [workspaceId]);

  const isView = entryId !== null && (opened !== null || hasEdit || !isLoaded);
  const isLost = entryId !== null && !isView;
  useEffect(() => {
    if (isLost) {
      openNotes({ entryId: null });
    }
  }, [isLost, openNotes]);

  const handleKey = ({ event }: KeyParams): void => {
    if (noteKeyStepOf({ event, root: rootRef.current })) {
      event.preventDefault();
    }
  };

  if (isView) {
    return opened === null && !hasEdit ? null : (
      <NoteView
        key={entryId}
        entryId={entryId}
        entry={opened}
        now={now}
        onBack={() => openNotes({ entryId: null })}
      />
    );
  }
  const hasText = box.text.trim() !== '';
  return (
    <>
      <PopoverPin
        edge="start"
        className="flex min-w-0 flex-col gap-tight pt-default pr-default pb-2 pl-inset"
      >
        <NoteBox
          box={box}
          onLeaveDown={() => {
            const first = rootRef.current?.querySelector<HTMLElement>('[data-note-row]');
            first?.focus();
            return first !== null && first !== undefined;
          }}
        />
        <NoteUnderstood box={box} />
        <NoteLinks links={box.links} onUnlinkCall={box.unlinkCall} />
      </PopoverPin>
      <div
        ref={rootRef}
        data-notes-list=""
        onKeyDown={(event) => handleKey({ event })}
        className="flex min-w-0 flex-col p-2"
      >
        {hasText ? (
          <NoteFound workspaceId={workspaceId} entries={all} query={box.text} now={now} />
        ) : (
          <NoteList
            workspaceId={workspaceId}
            entries={mine}
            now={now}
            isLoaded={isLoaded}
            elsewhere={<NoteElsewhere entries={lateElsewhere} now={now} />}
          />
        )}
      </div>
    </>
  );
};
