import type { ReminderKind } from '@goodboy/types';
import { captureDefaultDueOf } from './captureDefaultDueOf';
import type { ParsedCapture } from './parse/captureParseTypes';

export type CaptureDraft = Readonly<{
  kind: ReminderKind;
  text: string;
  dueAt: number | null;
  struck: ReadonlyArray<string>;
  isDueMoved: boolean;
  isDueDefaulted: boolean;
  clockAmbiguity: ParsedCapture['clockAmbiguity'];
  meetingWord: string | null;
  repoWord: string | null;
}>;

type Params = {
  readonly parsed: ParsedCapture;
  readonly kindOverride: ReminderKind | null;
  readonly now: number;
};

export const captureDraftOf = ({ parsed, kindOverride, now }: Params): CaptureDraft => {
  const kind = kindOverride ?? parsed.kind;
  const isTimed = kind === 'reminder';
  const dueAt = isTimed ? (parsed.dueAt ?? captureDefaultDueOf({ now })) : null;
  return {
    kind,
    text: isTimed ? parsed.text : parsed.fullText,
    dueAt,
    struck: isTimed ? parsed.struck : [],
    isDueMoved: isTimed && parsed.isDueMoved,
    isDueDefaulted: isTimed && (parsed.isDueDefaulted || parsed.dueAt === null),
    clockAmbiguity: isTimed ? parsed.clockAmbiguity : null,
    meetingWord: parsed.links.meeting,
    repoWord: parsed.links.repo,
  };
};
