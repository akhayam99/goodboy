import type { CalendarEvent, Project } from '@goodboy/types';
import { captureDraftOf, type CaptureDraft } from './captureDraftOf';
import { captureLinksOf, type ResolvedLinks } from './captureLinksOf';
import type { NoteChoice } from './noteChoice';
import { noteDueOf, type NoteDue } from './noteDueOf';
import type { NoteWords } from './noteWords';
import { noteWordsOf } from './noteWordsOf';
import { parseCapture } from './parse/parseCapture';

type Params = {
  readonly full: string;
  readonly choice: NoteChoice;
  readonly now: number;
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly projects: ReadonlyArray<Project>;
  readonly call: CalendarEvent | null;
  readonly isCallLinked: boolean;
};

export type NoteReading = Readonly<{
  words: NoteWords;
  due: NoteDue | null;
  draft: CaptureDraft;
  links: ResolvedLinks;
}>;

export const noteReadingOf = ({
  full,
  choice,
  now,
  events,
  projects,
  call,
  isCallLinked,
}: Params): NoteReading => {
  const words = noteWordsOf({ full });
  const parsed = parseCapture({ text: words.text, now });
  const due = noteDueOf({ parsed, choice, now });
  const draft = captureDraftOf({ parsed, due });
  const links = captureLinksOf({
    meetingWord: draft.meetingWord,
    repoWord: draft.repoWord,
    events,
    projects,
    call,
    isCallLinked,
  });
  return { words, due, draft, links };
};
