import type { SliceDeps } from '../../slice-types';
import { putTeamReply } from './putTeamReply';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { WriteTeamReplyParams } from './types';

export const writeTeamReply = ({ set, get }: SliceDeps) => {
  return ({ text, ...thread }: WriteTeamReplyParams): void => {
    const key = teamThreadKeyOf(thread);
    if (get().teamReplies[key]?.step === 'sending') {
      return;
    }
    const reply = { text, step: 'writing', reason: null, sinceTs: null } as const;
    putTeamReply({ set, key, reply: text === '' ? null : reply });
  };
};
