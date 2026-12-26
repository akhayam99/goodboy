import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import { dismissHistoryRun } from './dismissHistoryRun';
import { readWhileThere } from './draftRead/readWhileThere';
import { settlePushFix } from './settlePushFix';
import { settleBranchPushFix } from './settleBranchPushFix';
import { claimPushFixOutcome } from './pushFix/claimPushFixOutcome';
import { dismissPushFixOutcome } from './pushFix/dismissPushFixOutcome';
import { completePushFixOutcome } from './pushFix/completePushFixOutcome';
import { releasePushFixClaim } from './pushFix/releasePushFixClaim';
import { settleHistoryRewriter } from './settleHistoryRewriter';
import { setHistoryLiveSession } from './setHistoryLiveSession';
import { clearLiveHistoryError } from './clearLiveHistoryError';
import { adoptRebaseStop } from './adoptRebaseStop';
import type { HistoryMountInput } from './types';

export { historyInitialState } from './state';

export const createHistorySlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't change this branch",
    load: async () => (await import('./historyActions')).createHistoryActions({ set, get }),
  });
  const loadDraft = later((actions) => actions.loadHistoryDraft);
  return {
    changeLiveHistory: later((actions) => actions.changeLiveHistory),
    setHistoryLiveSession: setHistoryLiveSession({ set, get }),
    clearLiveHistoryError: clearLiveHistoryError({ set, get }),
    rebaseBranch: later((actions) => actions.rebaseBranch),
    acceptHistoryChange: later((actions) => actions.acceptHistoryChange),
    discardHistoryChange: later((actions) => actions.discardHistoryChange),
    applyHistoryRewrite: later((actions) => actions.applyHistoryRewrite),
    pushHistoryRewrite: later((actions) => actions.pushHistoryRewrite),
    startHistoryRewriter: later((actions) => actions.startHistoryRewriter),
    settleHistoryRewriter: settleHistoryRewriter(set, get),
    fixPushWithAgent: later((actions) => actions.fixPushWithAgent),
    settlePushFix: settlePushFix({ set, get }),
    fixBranchPushWithAgent: later((actions) => actions.fixBranchPushWithAgent),
    settleBranchPushFix: settleBranchPushFix({ set, get }),
    claimPushFixOutcome: claimPushFixOutcome({ set, get }),
    dismissPushFixOutcome: dismissPushFixOutcome({ set, get }),
    completePushFixOutcome: completePushFixOutcome({ set, get }),
    releasePushFixClaim: releasePushFixClaim({ set, get }),
    prefillBranchPushTerminal: later((actions) => actions.prefillBranchPushTerminal),
    checkBranchOrigin: later((actions) => actions.checkBranchOrigin),
    forcePushCheckedBranch: later((actions) => actions.forcePushCheckedBranch),
    loadHistoryDraft: ({ ...input }: HistoryMountInput) =>
      readWhileThere({ get, ...input, read: () => loadDraft(input) }),
    editHistoryDraft: later((actions) => actions.editHistoryDraft),
    undoHistoryDraft: later((actions) => actions.undoHistoryDraft),
    dismissHistoryRun: dismissHistoryRun({ set, get }),
    keepRebaseStop: later((actions) => actions.keepRebaseStop),
    adoptRebaseStop: adoptRebaseStop({ set, get }),
    resolveRebaseMyself: later((actions) => actions.resolveRebaseMyself),
    bringOriginInAndPush: later((actions) => actions.bringOriginInAndPush),
    discardHistoryDraft: later((actions) => actions.discardHistoryDraft),
    applyHistoryDraft: later((actions) => actions.applyHistoryDraft),
    applyRewrittenHistory: later((actions) => actions.applyRewrittenHistory),
    rewriteDraftWithAgent: later((actions) => actions.rewriteDraftWithAgent),
    restoreHistory: later((actions) => actions.restoreHistory),
    resumeHistoryMove: later((actions) => actions.resumeHistoryMove),
    bringBackHistoryFiles: later((actions) => actions.bringBackHistoryFiles),
    forgetHistoryFiles: later((actions) => actions.forgetHistoryFiles),
    bringOriginIntoHistory: later((actions) => actions.bringOriginIntoHistory),
    syncBranchWithRemote: later((actions) => actions.syncBranchWithRemote),
  };
};
