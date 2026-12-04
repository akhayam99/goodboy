import type { ContextSlot, SessionId } from '@goodboy/types';
import type { SlotKey } from '@goodboy/core/context';
import type { GetFn } from '../types';
import { isLeadSession } from './isLeadSession';
import { userEditedSlotKeysOf } from './userEditedSlotKeysOf';

type Params = Readonly<{
  get: GetFn;
  sessionId: SessionId;
  slots: ReadonlyArray<ContextSlot>;
  leadSource: 'user' | 'agent' | undefined;
}>;

export type LeadRun = Readonly<{
  isLead: boolean;
  isUserTurn: boolean;
  lockedKeys: ReadonlyArray<SlotKey>;
  headings: ReadonlyArray<string>;
  input:
    | Record<string, never>
    | Readonly<{
        isLead: true;
        lockedKeys: ReadonlyArray<SlotKey>;
        lockedHeadings: ReadonlyArray<string>;
        turnSource: 'user' | 'agent';
      }>;
}>;

export const leadRunOf = async ({
  get,
  sessionId,
  slots,
  leadSource,
}: Params): Promise<LeadRun> => {
  if (!isLeadSession({ get, sessionId })) {
    return { isLead: false, isUserTurn: false, lockedKeys: [], headings: [], input: {} };
  }
  const locks = await userEditedSlotKeysOf({ sessionId, slots });
  const turnSource = leadSource === 'user' ? 'user' : 'agent';
  return {
    isLead: true,
    isUserTurn: turnSource === 'user',
    lockedKeys: locks.keys,
    headings: locks.headings,
    input: {
      isLead: true,
      lockedKeys: locks.keys,
      lockedHeadings: locks.headings,
      turnSource,
    },
  };
};
