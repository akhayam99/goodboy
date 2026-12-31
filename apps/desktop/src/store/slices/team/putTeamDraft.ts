import type { SliceDeps } from '../../slice-types';
import { putTeamReply } from './putTeamReply';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { PutTeamDraftParams } from './types';

export const putTeamDraft = ({ set, get }: SliceDeps) => {
  return async ({
    text,
    over,
    readBy,
    sources,
    readToTs,
    wayOffer,
    ...thread
  }: PutTeamDraftParams): Promise<boolean> => {
    const key = teamThreadKeyOf(thread);
    const known = get().teamReplies[key];
    const isHeld = known?.step === 'sending' || known?.step === 'unsure';
    if (isHeld || (known?.text ?? '') !== over) {
      return false;
    }
    const before = known === undefined || known.text === '' ? null : known;
    const kept = before ?? known?.draft?.before ?? null;
    const shown =
      kept?.draft == null ? kept : { ...kept, draft: { ...kept.draft, wayOffer: null } };
    putTeamReply({
      set,
      key,
      reply: {
        text,
        step: 'writing',
        refusal: null,
        sinceTs: null,
        draft: {
          readBy,
          sources,
          readToTs,
          wayOffer,
          before: shown,
        },
      },
    });
    return true;
  };
};
