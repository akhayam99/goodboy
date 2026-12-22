import type { VoiceThreadRecord } from '@goodboy/types';
import { freshThread } from './freshThread';
import { isThreadLive } from './isThreadLive';
import { pushFocus } from './pushFocus';
import type { VoiceTurnInput } from './voiceTurnInput';

type Params = {
  readonly thread: VoiceThreadRecord | null;
  readonly workspaceId: string;
  readonly turn: VoiceTurnInput;
  readonly now: number;
};

export const nextThread = ({ thread, workspaceId, turn, now }: Params): VoiceThreadRecord => {
  const base =
    thread !== null && isThreadLive({ thread, workspaceId, now })
      ? thread
      : freshThread({ workspaceId, now });
  const at = new Date(now).toISOString();
  const { refs, isTainted = false, ...said } = turn;
  return {
    ...base,
    lastAt: at,
    focus: pushFocus({ focus: base.focus, refs }),
    turns: [
      ...base.turns.filter((candidate) => candidate.id !== turn.id),
      { ...said, headline: isTainted ? said.outcome : said.headline, at },
    ],
  };
};
