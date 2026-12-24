import type { AppStore } from '../../store/store';
import { openChoiceOf } from './openChoiceOf';
import { openChoiceTurnIdOf } from './openChoiceTurnIdOf';
import { replyOptionOf } from './replyOptionOf';

type Params = {
  readonly state: AppStore;
  readonly text: string;
  readonly now: number;
};

export type OpenReply = {
  readonly turnId: string;
  readonly optionIndex: number;
};

const REPLY_WINDOW_MS = 10 * 60_000;

export const openReplyOf = ({ state, text, now }: Params): OpenReply | null => {
  const turnId = openChoiceTurnIdOf({ state });
  const turn = turnId === null ? undefined : state.voiceTurns[turnId];
  if (turn === undefined || now - Date.parse(turn.createdAt) > REPLY_WINDOW_MS) {
    return null;
  }
  const optionIndex = replyOptionOf({
    text,
    options: openChoiceOf({ items: turn.items })?.choice.options ?? [],
  });
  return optionIndex === null ? null : { turnId: turn.id, optionIndex };
};
