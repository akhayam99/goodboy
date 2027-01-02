import { changePrTarget } from './changePrTarget';
import { clearGithubToken } from './clearGithubToken';
import { closePr } from './closePr';
import { convertPrToDraft } from './convertPrToDraft';
import type { CreatePrInput } from './createPrForSession';
import { editPr } from './editPr';
import { markPrReady } from './markPrReady';
import { mergePr } from './mergePr';
import { reopenPr } from './reopenPr';
import { requestReview } from './requestReview';
import { refreshGithubConnection } from './refreshGithubConnection';
import { refreshGithubStatus } from './refreshGithubStatus';
import { refreshSessionPr } from './refreshSessionPr';
import { refreshSessionPrDetail } from './refreshSessionPrDetail';
import { resolveSessionPrFetch } from './resolveSessionPrFetch';
import { selectSessionPr } from './selectSessionPr';
import { pushBranch } from './pushBranch';
import { setGithubToken } from './setGithubToken';
import { settleGithubSignIn } from './settleGithubSignIn';
import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';

export const createGithubSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't open the pull request",
    load: async () => (await import('./openRequestActions')).createOpenRequestActions({ set, get }),
  });
  const dormant = onDemandActions({
    get,
    title: "Couldn't refresh the requests of older sessions",
    load: async () => ({
      refresh: (await import('./refreshDormantPullRequests')).refreshDormantPullRequests(get),
    }),
  });
  const createPr = later((actions) => actions.createPrForSession);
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
    createPrForSession: ({ mountId, ...input }: CreatePrInput) => {
      const { sessionId } = input;
      const named = mountId ?? resolveSessionPrFetch({ state: get(), sessionId })?.mount.id;
      return createPr({ ...input, ...(named === undefined ? {} : { mountId: named }) });
    },
    openBranchRequest: later((actions) => actions.openBranchRequest),
    markPrReady: markPrReady(set, get),
    convertPrToDraft: convertPrToDraft(set, get),
    mergePr: mergePr(set, get),
    closePr: closePr(set, get),
    reopenPr: reopenPr(set, get),
    editPr: editPr(set, get),
    requestReview: requestReview(set, get),
    changePrTarget: changePrTarget({ get }),
    refreshDormantPullRequests: dormant((actions) => actions.refresh),
  };
};
