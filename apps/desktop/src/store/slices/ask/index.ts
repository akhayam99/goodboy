import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import { clearAskDraft } from './clearAskDraft';
import { closeAsk } from './closeAsk';
import { loadAskThreads } from './loadAskThreads';
import { newAskThread } from './newAskThread';
import { openAsk } from './openAsk';
import { setAskDraft } from './setAskDraft';
import { setAskRouting } from './setAskRouting';
import { showAskThread } from './showAskThread';
import { askInitialState } from './state';
import { stopAskReply } from './stopAskReply';
import type { AskSlice } from './types';

export const createAskSlice = ({ set, get }: SliceDeps): AskSlice => {
  const later = onDemandActions({
    get,
    title: "Couldn't send your question",
    load: async () => (await import('./askActions')).createAskActions({ set, get }),
  });
  const askOnThread = later((actions) => actions.sendAskQuestion);
  return {
    ...askInitialState,
    loadAskThreads: loadAskThreads(set, get),
    showAskThread: showAskThread(set, get),
    newAskThread: newAskThread(set, get),
    sendAskQuestion: ({ ...params }) =>
      askOnThread({ ...params, threadId: get().askThreadId[params.sessionId] ?? null }),
    stopAskReply: stopAskReply(set, get),
    setAskRouting: setAskRouting(set, get),
    setAskDraft: setAskDraft(set),
    clearAskDraft: clearAskDraft(set),
    openAsk: openAsk(get),
    closeAsk: closeAsk({ get }),
  };
};
