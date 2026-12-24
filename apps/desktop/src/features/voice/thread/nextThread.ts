import { cutText, VOICE_MEMORY_LIMITS } from '@goodboy/core/voice';
import type { VoiceThreadRecord } from '@goodboy/types';
import { freshThread } from './freshThread';
import { isThreadLive } from './isThreadLive';
import { pushFocus } from './pushFocus';
import { rowsShownOf } from './rowsShownOf';
import type { VoiceTurnInput } from './voiceTurnInput';

type Params = {
  readonly thread: VoiceThreadRecord | null;
  readonly workspaceId: string;
  readonly turn: VoiceTurnInput;
  readonly now: number;
};

export const nextThread = ({ thread, workspaceId, turn, now }: Params): VoiceThreadRecord => {
  const base =
    thread !== null && isThreadLive({ thread, workspaceId })
      ? thread
      : freshThread({ workspaceId, now });
  const at = new Date(now).toISOString();
  const { refs, rows, isTainted = false, answer, steps, reads, ...said } = turn;
  const listed = rowsShownOf({ refs, rows });
  return {
    ...base,
    lastAt: at,
    focus: pushFocus({ focus: base.focus, refs }),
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
