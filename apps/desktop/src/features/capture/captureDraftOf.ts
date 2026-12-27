import type { ReminderKind } from '@goodboy/types';
import type { NoteDue } from './noteDueOf';
import type { ParsedCapture, TextSpan } from './parse/captureParseTypes';

export type CaptureDraft = Readonly<{
  kind: Extract<ReminderKind, 'todo' | 'reminder'>;
  text: string;
  dueAt: number | null;
  repeatRule: string | null;
  spans: ReadonlyArray<TextSpan>;
  meetingWord: string | null;
  repoWord: string | null;
}>;

type Params = {
  readonly parsed: ParsedCapture;
  readonly due: Pick<NoteDue, 'at' | 'repeatRule'> | null;
};

export const captureDraftOf = ({ parsed, due }: Params): CaptureDraft => ({
  kind: due === null ? 'todo' : 'reminder',
  text: due === null ? parsed.fullText : parsed.text,
  dueAt: due?.at ?? null,
  repeatRule: due?.repeatRule ?? null,
  spans: due === null ? [] : parsed.spans,
  meetingWord: parsed.links.meeting,
  repoWord: parsed.links.repo,
});
