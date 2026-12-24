import { cutText, VOICE_MEMORY_LIMITS } from '@goodboy/core/voice';
import type { VoiceThreadRecord } from '@goodboy/types';
import { GUIDE_REF_KIND } from '../guide/guideRefKind';
import { freshThread } from './freshThread';
import { isThreadLive } from './isThreadLive';
import { pushFocus } from './pushFocus';
import { rowsShownOf } from './rowsShownOf';
import type { VoiceTurnInput } from './voiceTurnInput';

type Params = {
  readonly thread: VoiceThreadRecord | null;
  readonly threadId?: string;
  readonly workspaceId: string;
  readonly turn: VoiceTurnInput;
  readonly now: number;
  readonly isFront?: boolean;
};

export const nextThread = ({
  thread,
  threadId,
  workspaceId,
  turn,
  now,
  isFront = true,
}: Params): VoiceThreadRecord => {
  const base =
    thread !== null && isThreadLive({ thread, workspaceId })
      ? thread
      : {
          ...freshThread({ workspaceId, now }),
          ...(threadId === undefined ? {} : { id: threadId }),
        };
  const at = new Date(now).toISOString();
  const { refs, rows, isTainted = false, answer, steps, reads, ...said } = turn;
  const listed = rowsShownOf({ refs, rows });
  return {
    ...base,
    lastAt: isFront ? at : base.lastAt,
    focus: pushFocus({
      focus: base.focus,
      refs: refs.filter((ref) => ref.kind !== GUIDE_REF_KIND),
    }),
    turns: [
      ...base.turns.filter((candidate) => candidate.id !== turn.id),
      {
        ...said,
        at,
        ...(steps === undefined || steps.length === 0
          ? {}
          : { steps: steps.slice(0, VOICE_MEMORY_LIMITS.steps) }),
        ...(reads === undefined || reads.length === 0
          ? {}
          : { reads: reads.slice(0, VOICE_MEMORY_LIMITS.reads) }),
        ...(answer === undefined
          ? {}
          : { answer: cutText({ text: answer, max: VOICE_MEMORY_LIMITS.answerChars }) }),
        ...(isTainted ? { isTainted: true } : {}),
        ...(listed.length === 0 ? {} : { rows: listed }),
      },
    ],
  };
};
