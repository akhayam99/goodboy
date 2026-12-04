import {
  LEAD_LOCKS_SLOT,
  lockedHeadingsOf,
  lockedHeadingsOfSlot,
  type SlotKey,
} from '@goodboy/core/context';
import { listContextSlotHistory } from '@goodboy/db';
import type { ContextSlot, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';

const WHOLE_SLOT_KEYS: ReadonlyArray<SlotKey> = ['goal', 'open_questions'];
const SUMMARY_HISTORY = 12;

type Params = Readonly<{
  sessionId: SessionId;
  slots: ReadonlyArray<ContextSlot>;
}>;

export type UserEditedSlots = Readonly<{
  keys: ReadonlyArray<SlotKey>;
  headings: ReadonlyArray<string>;
}>;

export const userEditedSlotKeysOf = async ({
  sessionId,
  slots,
}: Params): Promise<UserEditedSlots> => {
  const latest = await Promise.all(
    WHOLE_SLOT_KEYS.map(async (key) => ({
      key,
      history: await listContextSlotHistory(tauriDatabase, sessionId, key, 1),
    })),
  );
  const summary = await listContextSlotHistory(
    tauriDatabase,
    sessionId,
    'last_output_summary',
    SUMMARY_HISTORY,
  );
  const current = slots.find((slot) => slot.key === 'last_output_summary')?.value ?? '';
  return {
    keys: latest.filter(({ history }) => history[0]?.author === 'user').map(({ key }) => key),
    headings: [
      ...new Set([
        ...lockedHeadingsOfSlot({
          value: slots.find((slot) => slot.key === LEAD_LOCKS_SLOT)?.value ?? '',
        }),
        ...lockedHeadingsOf({ current, history: summary }),
      ]),
    ],
  };
};
