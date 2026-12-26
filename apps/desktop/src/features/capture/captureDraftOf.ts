import type { ReminderKind } from '@goodboy/types';
import type { ParsedCapture, TextSpan } from './parse/captureParseTypes';

export type CaptureDraft = Readonly<{
  kind: Extract<ReminderKind, 'todo' | 'reminder'>;
  text: string;
  dueAt: number | null;
  spans: ReadonlyArray<TextSpan>;
  meetingWord: string | null;
  repoWord: string | null;
}>;

type Params = {
  readonly parsed: ParsedCapture;
  readonly dueAt: number | null;
};

export const captureDraftOf = ({ parsed, dueAt }: Params): CaptureDraft => ({
  kind: dueAt === null ? 'todo' : 'reminder',
  text: dueAt === null ? parsed.fullText : parsed.text,
  dueAt,
  spans: dueAt === null ? [] : parsed.spans,
  meetingWord: parsed.links.meeting,
  repoWord: parsed.links.repo,
});
