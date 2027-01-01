import { addProject } from './addProject';
import { addProjects } from './addProjects';
import { adoptProject } from './adoptProject';
import { checkGoodboyIgnore } from './checkGoodboyIgnore';
import { describeProject } from './describeProject';
import { fastForwardProjectCheckout } from './fastForwardProjectCheckout';
import { loadProjectGitStatus } from './loadProjectGitStatus';
import { previewProjectAdoption } from './previewProjectAdoption';
import { removeProject } from './removeProject';
import { saveGoodboyIgnore } from './saveGoodboyIgnore';
import { setProjectStarred } from './setProjectStarred';
import { trackFolderWithGit } from './trackFolderWithGit';
import { updateProjectAfterMerge } from './updateProjectAfterMerge';
import { updateProjectBaseBranch } from './updateProjectBaseBranch';
import type { SliceDeps } from '../../slice-types';

export const createProjectsSlice = ({ set, get }: SliceDeps) => ({
  addProject: addProject(set, get),
  addProjects: addProjects(set, get),
  adoptProject: adoptProject(set, get),
  previewProjectAdoption: previewProjectAdoption(set, get),
  removeProject: removeProject(set, get),
  trackFolderWithGit: trackFolderWithGit({ set, get }),
  loadProjectGitStatus: loadProjectGitStatus(set, get),
  fastForwardProjectCheckout: fastForwardProjectCheckout(set, get),
  updateProjectBaseBranch: updateProjectBaseBranch(set, get),
  updateProjectAfterMerge: updateProjectAfterMerge(set, get),
  setProjectStarred: setProjectStarred(set, get),
  describeProject: describeProject(set, get),
  checkGoodboyIgnore: checkGoodboyIgnore(set, get),
  saveGoodboyIgnore: saveGoodboyIgnore(set, get),
});
