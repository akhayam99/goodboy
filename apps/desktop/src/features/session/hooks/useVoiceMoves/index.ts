import { useEffect, useRef } from 'react';
import type { SessionId } from '@goodboy/types';
import { registerShownMoves } from '../../../suggestions/shownMoves/registerShownMoves';
import type { OverviewMoves } from '../../central/next/overviewMovesOf';
import { shownMovesOf } from '../../central/next/shownMovesOf';
import type { ActionCardActions } from '../../central/next/useActionCardActions';

type Params = {
  readonly sessionId: SessionId;
  readonly moves: OverviewMoves;
  readonly actionsFor: ActionCardActions['actionsFor'];
};

export const useVoiceMoves = ({ sessionId, moves, actionsFor }: Params): void => {
  const latest = useRef({ moves, actionsFor });
  latest.current = { moves, actionsFor };
  useEffect(
    () =>
      registerShownMoves({
        sessionId,
        read: () => shownMovesOf({ sessionId, ...latest.current }),
      }),
    [sessionId],
  );
};
