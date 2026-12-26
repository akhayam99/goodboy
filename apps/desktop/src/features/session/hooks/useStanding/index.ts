import { useMemo } from 'react';
import { parseSummaryDocument, standingOf } from '@goodboy/core/context';
import { inlineMarkdownText } from '@goodboy/ui';
import type { IsoDateTime, SessionId } from '@goodboy/types';
import { useContextUpdatedAt, useSessionSlots } from '../../../../store';
import { slotValue } from '../../components/ContextDrawer/slotValue';
import { summaryStatusOf } from '../../components/ContextDrawer/summaryStatusOf';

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
    const status = summaryStatusOf({
      document: parseSummaryDocument({ text: slotValue({ slots, key: 'last_output_summary' }) }),
    });
    const line = status?.line ?? status?.blockers[0] ?? null;
    return line === null
      ? null
      : { text: inlineMarkdownText({ text: line }), at: updatedAt, isWritten: false };
  }, [slots, updatedAt]);
};
