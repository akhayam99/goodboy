import { checkSentSlackDrafts } from './checkSentSlackDrafts';
import { discardSessionSlackDraft } from './discardSessionSlackDraft';
import { followSlackDrafts } from './followSlackDrafts';
import { loadSessionSlackDrafts } from './loadSessionSlackDrafts';
import { sendSessionSlackDraft } from './sendSessionSlackDraft';
import type { SliceDeps } from '../../slice-types';

export const createSlackDraftsSlice = ({ set, get }: SliceDeps) => {
  return {
    loadSessionSlackDrafts: loadSessionSlackDrafts(set),
    followSlackDrafts: followSlackDrafts({ set, get }),
    sendSessionSlackDraft: sendSessionSlackDraft({ get }),
    discardSessionSlackDraft: discardSessionSlackDraft({ get }),
    checkSentSlackDrafts: checkSentSlackDrafts({ get }),
  };
};
