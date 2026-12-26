import { useMemo } from 'react';
import type { ContextSlot, SessionId } from '@goodboy/types';
import { useSessionLoading, useSessionSlots, useSessionSlotsLoad } from '../../../../../store';
import { slotValue } from '../slotValue';
import { summaryItems } from '../summaryItems';

type Params = {
  readonly sessionId: SessionId;
};

export type ContextParts = {
  readonly slots: ReadonlyArray<ContextSlot>;
  readonly goal: string;
  readonly decisions: string;
  readonly summary: string;
  readonly files: ReadonlyArray<string>;
  readonly questions: ReadonlyArray<string>;
  readonly isLoading: boolean;
  readonly hasFailed: boolean;
};

export const useContextParts = ({ sessionId }: Params): ContextParts => {
  const slots = useSessionSlots(sessionId);
  const loading = useSessionLoading(sessionId);
  const slotsLoad = useSessionSlotsLoad(sessionId);
  return useMemo(() => {
    const isLoading = slots.length === 0 && (loading.slots || slotsLoad === null);
    return {
      slots,
      goal: slotValue({ slots, key: 'goal' }),
      decisions: slotValue({ slots, key: 'decisions' }),
      summary: slotValue({ slots, key: 'last_output_summary' }),
      files: [...summaryItems({ body: slotValue({ slots, key: 'files_touched' }) })].reverse(),
      questions: summaryItems({ body: slotValue({ slots, key: 'open_questions' }) }),
      isLoading,
      hasFailed: slots.length === 0 && !isLoading && slotsLoad === 'failed',
    };
  }, [loading.slots, slots, slotsLoad]);
};
