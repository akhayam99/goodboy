import type { SessionId } from '@goodboy/types';
import type { ShownMove } from '../../suggestions/shownMoves/shownMove';
import { SHOWN_MOVES } from '../../suggestions/shownMoves/shownMoveMap';
import type { Blocked } from '../blocked';
import { wordsOf } from '../resolve/wordsOf';

type Params = {
  readonly sessionId: SessionId;
  readonly spoken: string | undefined;
};

const MIN_WORD = 4;

const NOT_SHOWN = 'Open the session to see its next step.';

export const shownMoveOf = ({ sessionId, spoken }: Params): ShownMove | Blocked => {
  const moves = SHOWN_MOVES.get(sessionId)?.() ?? [];
  const first = moves[0];
  if (first === undefined) {
    return { reason: NOT_SHOWN };
  }
  const said = new Set(wordsOf({ text: spoken ?? '' }).filter((word) => word.length >= MIN_WORD));
  if (said.size === 0) {
    return first;
  }
  const matched = moves.filter((move) =>
    wordsOf({ text: move.title }).some((word) => said.has(word)),
  );
  const only = matched.length === 1 ? matched[0] : undefined;
  if (only !== undefined) {
    return only;
  }
  const titles = (matched.length === 0 ? moves : matched).slice(0, 2).map((move) => move.title);
  return { reason: `Say which step: ${titles.join(' or ')}.` };
};
