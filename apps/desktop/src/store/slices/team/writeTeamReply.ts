import type { SliceDeps } from '../../slice-types';
import { putTeamReply } from './putTeamReply';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { WriteTeamReplyParams } from './types';

export const writeTeamReply = ({ set, get }: SliceDeps) => {
  return ({ text, ...thread }: WriteTeamReplyParams): void => {
    const key = teamThreadKeyOf(thread);
    const known = get().teamReplies[key];
    if (known?.step === 'sending') {
      return;
    }
    if (known?.step === 'unsure' && text !== null) {
      putTeamReply({ set, key, reply: { ...known, text } });
      return;
    }
    const isEmpty = text === null || text === '';
    putTeamReply({
      set,
      key,
      reply: isEmpty ? null : { text, step: 'writing', reason: null, sinceTs: null },
    });
  };
};
