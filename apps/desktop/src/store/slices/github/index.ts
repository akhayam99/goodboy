import { changePrTarget } from './changePrTarget';
import { clearGithubToken } from './clearGithubToken';
import { closePr } from './closePr';
import { convertPrToDraft } from './convertPrToDraft';
import { createPrForSession } from './createPrForSession';
import { editPr } from './editPr';
import { markPrReady } from './markPrReady';
import { mergePr } from './mergePr';
import { openBranchRequest } from './openBranchRequest';
import { reopenPr } from './reopenPr';
import { requestReview } from './requestReview';
import { refreshGithubConnection } from './refreshGithubConnection';
import { refreshGithubStatus } from './refreshGithubStatus';
import { refreshSessionPr } from './refreshSessionPr';
import { refreshSessionPrDetail } from './refreshSessionPrDetail';
import { selectSessionPr } from './selectSessionPr';
import { pushBranch } from './pushBranch';
import { setGithubToken } from './setGithubToken';
import { settleGithubSignIn } from './settleGithubSignIn';
import { refreshDormantPullRequests } from './refreshDormantPullRequests';
import type { SliceDeps } from '../../slice-types';

export const createGithubSlice = ({ set, get }: SliceDeps) => {
  return {
    refreshGithubStatus: refreshGithubStatus(set),
    refreshGithubConnection: refreshGithubConnection(set, get),
    setGithubToken: setGithubToken(set, get),
    settleGithubSignIn: settleGithubSignIn({ get }),
    clearGithubToken: clearGithubToken(set, get),
    refreshSessionPr: refreshSessionPr(set, get),
    refreshSessionPrDetail: refreshSessionPrDetail(set, get),
    selectSessionPr: selectSessionPr(set, get),
    pushBranch: pushBranch({ set, get }),
    createPrForSession: createPrForSession(set, get),
    openBranchRequest: openBranchRequest({ get }),
    markPrReady: markPrReady(set, get),
    convertPrToDraft: convertPrToDraft(set, get),
    mergePr: mergePr(set, get),
    closePr: closePr(set, get),
    reopenPr: reopenPr(set, get),
    editPr: editPr(set, get),
    requestReview: requestReview(set, get),
    changePrTarget: changePrTarget({ get }),
    refreshDormantPullRequests: refreshDormantPullRequests(get),
  };
};
