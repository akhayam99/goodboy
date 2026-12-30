import type { SliceDeps } from '../../slice-types';
import { putTeamReply } from './putTeamReply';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { TeamThreadParams } from './types';

export const undoTeamDraft = ({ set, get }: SliceDeps) => {
  return async (thread: TeamThreadParams): Promise<void> => {
    const key = teamThreadKeyOf(thread);
    const known = get().teamReplies[key];
    const before = known?.draft?.before ?? null;
    if (before === null || known?.step === 'sending' || known?.step === 'unsure') {
      return;
    }
    putTeamReply({ set, key, reply: before });
  };
};
