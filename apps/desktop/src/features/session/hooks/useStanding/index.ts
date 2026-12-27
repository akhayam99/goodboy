import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { useContextUpdatedAt, useSessionSlots } from '../../../../store';
import { standingViewOf, type StandingView } from '../../standingViewOf';

type Params = {
  readonly sessionId: SessionId;
};

export const useStanding = ({ sessionId }: Params): StandingView | null => {
  const slots = useSessionSlots(sessionId);
  const updatedAt = useContextUpdatedAt({ sessionId });
  return useMemo(() => standingViewOf({ slots, updatedAt }), [slots, updatedAt]);
};
