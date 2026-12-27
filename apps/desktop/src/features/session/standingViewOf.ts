import { parseSummaryDocument, standingOf } from '@goodboy/core/context';
import type { ContextSlot, IsoDateTime } from '@goodboy/types';
import { slotValue } from './components/ContextDrawer/slotValue';
import { stateLineOf } from './components/ContextDrawer/stateLineOf';

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
  readonly updatedAt: IsoDateTime | null;
};

export type StandingView = {
  readonly text: string;
  readonly at: IsoDateTime | null;
  readonly isWritten: boolean;
};

export const standingViewOf = ({ slots, updatedAt }: Params): StandingView | null => {
  const written = standingOf({ slots });
  if (written !== null) {
    return { ...written, isWritten: true };
  }
  const text = stateLineOf({
    document: parseSummaryDocument({ text: slotValue({ slots, key: 'last_output_summary' }) }),
  });
  return text === null ? null : { text, at: updatedAt, isWritten: false };
};
