import type { NoteVoices } from '@goodboy/core/context';
import { listSessionDecisions } from '@goodboy/db';
import type { AgentId, ContextSlot, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { userEditedSlotKeysOf } from '../../slices/turn/leadNotes/userEditedSlotKeysOf';
import type { GetFn } from '../../slices/turn/types';
import { noteVoicesOf } from './noteVoicesOf';
import { readOwnGoal } from './readOwnGoal';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly slots: ReadonlyArray<ContextSlot>;
};

export const loadNoteVoices = async ({
  get,
  sessionId,
  agentId,
  slots,
}: Params): Promise<NoteVoices> => {
  const events = get().transcripts[agentId] ?? [];
  try {
    const [decisions, edited, ownGoal] = await Promise.all([
      listSessionDecisions({ db: tauriDatabase, sessionId }),
      userEditedSlotKeysOf({ sessionId, slots }),
      readOwnGoal({ db: tauriDatabase, sessionId }),
    ]);
    return noteVoicesOf({ slots, decisions, edited, events, ownGoal });
  } catch (error) {
    console.warn('reading who wrote the notes failed', error);
    return noteVoicesOf({ slots, decisions: [], events });
  }
};
