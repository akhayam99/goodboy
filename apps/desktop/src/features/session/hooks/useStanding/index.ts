import { useMemo } from 'react';
import { parseSummaryDocument, standingOf } from '@goodboy/core/context';
import type { IsoDateTime, SessionId } from '@goodboy/types';
import { useContextUpdatedAt, useSessionSlots } from '../../../../store';
import { slotValue } from '../../components/ContextDrawer/slotValue';
import { stateLineOf } from '../../components/ContextDrawer/stateLineOf';

type Params = {
  readonly sessionId: SessionId;
};

export type StandingView = {
  readonly text: string;
  readonly at: IsoDateTime | null;
  readonly isWritten: boolean;
};

export const useStanding = ({ sessionId }: Params): StandingView | null => {
  const slots = useSessionSlots(sessionId);
  const updatedAt = useContextUpdatedAt({ sessionId });
  return useMemo(() => {
    const written = standingOf({ slots });
    if (written !== null) {
      return { ...written, isWritten: true };
    }
    const text = stateLineOf({
      document: parseSummaryDocument({ text: slotValue({ slots, key: 'last_output_summary' }) }),
    });
    return text === null ? null : { text, at: updatedAt, isWritten: false };
  }, [slots, updatedAt]);
};
