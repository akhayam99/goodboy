import type { SessionId } from '@goodboy/types';
import { startTalkItThrough } from '../../../auto/startTalkItThrough';
import type { ShownMove } from '../../../suggestions/shownMoves/shownMove';
import type { OverviewMoves } from './overviewMovesOf';
import type { ActionCardActions, CardVerb } from './useActionCardActions';

type Params = {
  readonly sessionId: SessionId;
  readonly moves: OverviewMoves;
  readonly actionsFor: ActionCardActions['actionsFor'];
};

type VerbParams = {
  readonly verb: CardVerb | null;
};

const NEEDS_THE_CARD = 'This step asks for a choice on its card. Open the session to pick it.';

const blockedReasonOf = ({ verb }: VerbParams): string | null => {
  if (verb === null) {
    return 'This step has nothing to run.';
  }
  if (verb.picker !== null || verb.confirm !== null) {
    return NEEDS_THE_CARD;
  }
  if (verb.isBusy) {
    return 'This step is already running.';
  }
  if (verb.isDisabled) {
    return verb.blockedReason ?? 'This step is not available right now.';
  }
  return null;
};

export const shownMovesOf = ({ sessionId, moves, actionsFor }: Params): ReadonlyArray<ShownMove> =>
  [...moves.needsYou, ...moves.next].flatMap((card): ReadonlyArray<ShownMove> => {
    const { source } = card;
    if (source.kind !== 'suggestion') {
      return [];
    }
    const actions = actionsFor({ card });
    const blockedReason = blockedReasonOf({ verb: actions.main });
    const target = actions.menu?.target ?? null;
    return [
      {
        id: card.id,
        title: card.title,
        run: blockedReason === null ? (actions.main?.run ?? null) : null,
        blockedReason,
        notNow: target?.onNotNow ?? null,
        discuss:
          target === null || target.startsRole === null
            ? null
            : () =>
                startTalkItThrough({
                  sessionId,
                  title: source.suggestion.title,
                  detail: source.suggestion.detail ?? null,
                }),
      },
    ];
  });
