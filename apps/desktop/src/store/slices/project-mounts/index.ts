import { attachMount } from './attachMount';
import { checkMountBranchGone } from './checkMountBranchGone';
import { detachProject } from './detachProject';
import { ensureProjectMounted } from './ensureProjectMounted';
import { forgetMount } from './forgetMount';
import { forkMount } from './forkMount';
import { inspectMount } from './inspectMount';
import { loadSessionMounts } from './loadSessionMounts';
import { loadSessionWorkRecord } from './workRecord/loadSessionWorkRecord';
import { moveMountToRemoteCommits } from './moveMountToRemoteCommits';
import { openMountRequest } from './openMountRequest';
import { removeGoneMount } from './removeGoneMount';
import { removeMountWorktree } from './removeMountWorktree';
import { renameMountBranch } from './renameMountBranch';
import { resolveMountBranchMismatch } from './resolveMountBranchMismatch';
import { restoreGoneBranch } from './restoreGoneBranch';
import { restoreMountRow } from './unmount/restoreMountRow';
import { setSessionActiveMount } from './setSessionActiveMount';
import { switchMount } from './switchMount';
import { unmountMount } from './unmount/unmountMount';
import type { SliceDeps } from '../../slice-types';

export const createProjectMountsSlice = ({ set, get }: SliceDeps) => {
  return {
    detachProject: detachProject(set, get),
    ensureProjectMounted: ensureProjectMounted(set, get),
    loadSessionMounts: loadSessionMounts(set, get),
    loadSessionWorkRecord: loadSessionWorkRecord({ set, get }),
    openMountRequest: openMountRequest(set, get),
    forkMount: forkMount(set, get),
    forgetMount: forgetMount(set, get),
    switchMount: switchMount(set, get),
    renameMountBranch: renameMountBranch({ set, get }),
    moveMountToRemoteCommits: moveMountToRemoteCommits(set, get),
    attachMount: attachMount(set, get),
    checkMountBranchGone: checkMountBranchGone({ set, get }),
    removeGoneMount: removeGoneMount({ set, get }),
    restoreGoneBranch: restoreGoneBranch({ set, get }),
    restoreMountRow: restoreMountRow({ set, get }),
    unmountMount: unmountMount(set, get),
    removeMountWorktree: removeMountWorktree({ set, get }),
    inspectMount: inspectMount(set, get),
    resolveMountBranchMismatch: resolveMountBranchMismatch(set, get),
    setSessionActiveMount: setSessionActiveMount(set, get),
  };
};
