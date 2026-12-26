import { applyHistoryRewrite, pushHistoryRewrite } from './applyHistoryRewrite';
import {
  applyHistoryDraft,
  applyRewrittenHistory,
  rewriteDraftWithAgent,
} from './applyHistoryDraft';
import {
  discardHistoryDraft,
  editHistoryDraft,
  loadHistoryDraft,
  undoHistoryDraft,
} from './historyDrafts';
import { rebaseBranch } from './rebaseBranch';
import { bringOriginIntoHistory } from './bringOriginIntoHistory';
import { restoreHistory } from './restoreHistory';
import { resumeHistoryMove } from './resumeHistoryMove';
import { bringBackHistoryFiles } from './bringBackHistoryFiles';
import { forgetHistoryFiles } from './forgetHistoryFiles';
import { acceptHistoryChange } from './acceptHistoryChange';
import { discardHistoryChange } from './discardHistoryChange';
import { fixPushWithAgent } from './fixPushWithAgent';
import { fixBranchPushWithAgent } from './fixBranchPushWithAgent';
import { prefillBranchPushTerminal } from './prefillBranchPushTerminal';
import { checkBranchOrigin } from './pushFix/checkBranchOrigin';
import { forcePushCheckedBranch } from './pushFix/forcePushCheckedBranch';
import { startHistoryRewriter } from './startHistoryRewriter';
import { syncBranchWithRemote } from './syncBranchWithRemote';
import { changeLiveHistory } from './changeLiveHistory';
import { keepRebaseStop } from './keepRebaseStop';
import { resolveRebaseMyself } from './resolveRebaseMyself';
import { bringOriginInAndPush } from './bringOriginInAndPush';
import type { SliceDeps } from '../../slice-types';

export const createHistoryActions = ({ set, get }: SliceDeps) => ({
  changeLiveHistory: changeLiveHistory({ set, get }),
  rebaseBranch: rebaseBranch(set, get),
  acceptHistoryChange: acceptHistoryChange({ set, get }),
  discardHistoryChange: discardHistoryChange({ set, get }),
  applyHistoryRewrite: applyHistoryRewrite(set, get),
  pushHistoryRewrite: pushHistoryRewrite(set, get),
  startHistoryRewriter: startHistoryRewriter(set, get),
  fixPushWithAgent: fixPushWithAgent({ set, get }),
  fixBranchPushWithAgent: fixBranchPushWithAgent({ set, get }),
  prefillBranchPushTerminal: prefillBranchPushTerminal({ get }),
  checkBranchOrigin: checkBranchOrigin({ get }),
  forcePushCheckedBranch: forcePushCheckedBranch({ get }),
  loadHistoryDraft: loadHistoryDraft(set, get),
  editHistoryDraft: editHistoryDraft(set, get),
  undoHistoryDraft: undoHistoryDraft(set, get),
  keepRebaseStop: keepRebaseStop({ set, get }),
  resolveRebaseMyself: resolveRebaseMyself({ set, get }),
  bringOriginInAndPush: bringOriginInAndPush({ set, get }),
  discardHistoryDraft: discardHistoryDraft(set, get),
  applyHistoryDraft: applyHistoryDraft(set, get),
  applyRewrittenHistory: applyRewrittenHistory(set, get),
  rewriteDraftWithAgent: rewriteDraftWithAgent(set, get),
  restoreHistory: restoreHistory(set, get),
  resumeHistoryMove: resumeHistoryMove({ set, get }),
  bringBackHistoryFiles: bringBackHistoryFiles({ set, get }),
  forgetHistoryFiles: forgetHistoryFiles({ set, get }),
  bringOriginIntoHistory: bringOriginIntoHistory(set, get),
  syncBranchWithRemote: syncBranchWithRemote(set, get),
});
