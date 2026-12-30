import type { SliceDeps } from '../../slice-types';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { cancelPlan } from './cancelPlan';
import { cancelVoiceLoop } from './cancelVoiceLoop';
import { clearVoiceTurns } from './clearVoiceTurns';
import { coordinateLoop } from './coordinateLoop';
import { createLoopRuns } from './loopRuns';
import { confirmStep } from './confirmStep';
import { createCardActions } from './card/cardActions';
import { createDictationActions } from './dictationActions';
import { expireConfirm } from './expireConfirm';
import { createHeardActions } from './heardActions';
import { createVoiceWordsSlice } from '../voice-words';
import { createLanguageActions } from './languageActions';
import { createListenActions } from './listenActions';
import { loadVoiceTurns } from './loadVoiceTurns';
import { pickCandidate } from './pickCandidate';
import { pickTurnChoice } from './pickTurnChoice';
import { answerAfterConsent } from './privateReads/answerAfterConsent';
import { changePrivateRead } from './privateReads/changePrivateRead';
import { createPlanPorts } from './planPorts';
import { retryHistoryEntry } from './retryHistoryEntry';
import { renewConfirmWait } from './renewConfirmWait';
import { refuseChoice } from './card/refuseChoice';
import { retryStep } from './retryStep';
import { createReplyActions } from './reply/replyActions';
import { createReplyNotes } from './reply/replyNotes';
import { runControl } from './runControl';
import { runNearest } from './runNearest';
import { startPlan } from './startPlan';
import { submitUtterance } from './submitUtterance';
import { createThreadActions } from './threadActions';
import { undoHistoryEntry } from './undoHistoryEntry';
import { createWatchActions } from './watchActions';

export const createVoiceSlice = ({ set, get }: SliceDeps) => {
  const latest = createLatestOnly();
  const planPorts = createPlanPorts();
  const runs = createLoopRuns();
  const thread = createThreadActions({ set, get, latest });
  const start = startPlan({ set, get, latest, planPorts, runs });
  const watches = createWatchActions({ set, get });
  return {
    startPlan: start,
    ...watches,
    submitUtterance: submitUtterance({
      set,
      get,
      coordinate: coordinateLoop({ set, get, latest, planPorts, runs }),
    }),
    confirmStep: confirmStep({ set, get, planPorts }),
    cancelPlan: cancelPlan({ set, get, latest }),
    cancelVoiceLoop: cancelVoiceLoop({ set, get, latest, runs }),
    pickCandidate: pickCandidate({ set, get, planPorts }),
    pickTurnChoice: pickTurnChoice({ set, get }),
    changePrivateRead: changePrivateRead({ get }),
    answerAfterConsent: answerAfterConsent({ get }),
    refuseChoice: refuseChoice({ set, get }),
    retryStep: retryStep({ set, get, planPorts }),
    undoHistoryEntry: undoHistoryEntry({ set, get }),
    runControl: runControl({ set, get }),
    expireConfirm: expireConfirm({ get }),
    renewConfirmWait: renewConfirmWait({ set }),
    runNearest: runNearest({ set, get }),
    retryHistoryEntry: retryHistoryEntry({ get }),
    loadVoiceTurns: loadVoiceTurns({ set, get }),
    clearVoiceTurns: clearVoiceTurns({ set, get }),
    ...createVoiceWordsSlice({ set, get }),
    ...createHeardActions({ set }),
    ...createDictationActions({ set }),
    ...createLanguageActions({ set, get }),
    ...createListenActions({ set }),
    ...createCardActions({ set }),
    ...createReplyActions({ set, get }),
    ...createReplyNotes({ set }),
    loadVoiceThread: thread.loadVoiceThread,
    ensureVoiceTopic: thread.ensureVoiceTopic,
    recordVoiceTurn: thread.recordVoiceTurn,
    startVoiceTopic: thread.startVoiceTopic,
    foldVoiceThread: thread.foldVoiceThread,
    noteVoicePick: thread.noteVoicePick,
  };
};
export { voiceInitialState } from './state';
