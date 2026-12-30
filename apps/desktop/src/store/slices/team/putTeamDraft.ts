import type { SliceDeps } from '../../slice-types';
import { putTeamReply } from './putTeamReply';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { PutTeamDraftParams } from './types';

export const putTeamDraft = ({ set, get }: SliceDeps) => {
  return ({ text, over, readBy, sources, readToTs, ...thread }: PutTeamDraftParams): boolean => {
    const key = teamThreadKeyOf(thread);
    const known = get().teamReplies[key];
    const isHeld = known?.step === 'sending' || known?.step === 'unsure';
    if (isHeld || (known?.text ?? '') !== over) {
      return false;
    }
    const before = known === undefined || known.text === '' ? null : known;
    putTeamReply({
      set,
      key,
      reply: {
        text,
        step: 'writing',
        refusal: null,
        sinceTs: null,
        draft: { readBy, sources, readToTs, before: before ?? known?.draft?.before ?? null },
      },
    });
    return true;
  };
};
