import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { addWorkspace } from './addWorkspace';
import { checkReconnectCandidate } from './checkReconnectCandidate';
import { createWorkspace } from './createWorkspace';
import { disconnectWorkspace } from './disconnectWorkspace';
import { loadDisconnectedWorkspaces } from './loadDisconnectedWorkspaces';
import { loadWorkspacePermissionDefault } from './loadWorkspacePermissionDefault';
import { loadWorkspaceProfile } from './loadWorkspaceProfile';
import { mergeWorkspaces } from './mergeWorkspaces';
import { reconnectMovedProject } from './reconnectMovedProject';
import { reconnectWorkspaceById } from './reconnectWorkspaceById';
import { updateWorkspaceDetails } from './updateWorkspaceDetails';
import { reloadWorkspace } from './reloadWorkspace';
import { retryWorkspaceFacts } from './retryWorkspaceFacts';
import { setCurrentWorkspace } from './setCurrentWorkspace';
import { setWorkspacePermissionDefault } from './setWorkspacePermissionDefault';
import { updateWorkspaceProfile } from './updateWorkspaceProfile';
import { wipeLocalDatabase } from './wipeLocalDatabase';
import { writeWorkspaceSettings } from './writeWorkspaceSettings';
import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import type { AppState } from '../../types';

type WorkspacesDeps = SliceDeps & {
  readonly initialState: AppState;
};

export const createWorkspacesSlice = ({ set, get, initialState }: WorkspacesDeps) => {
  const permissionReads = createLatestOnly();
  const profileReads = createLatestOnly();
  const later = onDemandActions({
    get,
    title: "Couldn't create the workspace",
    load: async () =>
      (await import('./createWorkspaceWithFolders')).createWorkspaceWithFolders(set, get),
  });
  return {
    addWorkspace: addWorkspace(set, get),
    checkReconnectCandidate: checkReconnectCandidate(get),
    createWorkspace: createWorkspace(set, get),
    createWorkspaceWithFolders: later((create) => create),
    disconnectWorkspace: disconnectWorkspace(set, get),
    loadDisconnectedWorkspaces: loadDisconnectedWorkspaces(set),
    loadWorkspacePermissionDefault: loadWorkspacePermissionDefault({ set, reads: permissionReads }),
    reconnectMovedProject: reconnectMovedProject(set, get),
    reconnectWorkspaceById: reconnectWorkspaceById(set, get),
    mergeWorkspaces: mergeWorkspaces(set, get),
    updateWorkspaceDetails: updateWorkspaceDetails({ set, get }),
    loadWorkspaceProfile: loadWorkspaceProfile({ set, reads: profileReads }),
    updateWorkspaceProfile: updateWorkspaceProfile({ set, get, reads: profileReads }),
    reloadWorkspace: reloadWorkspace({ set, get }),
    retryWorkspaceFacts: retryWorkspaceFacts({ set, get }),
    setCurrentWorkspace: setCurrentWorkspace(set, get),
    setWorkspacePermissionDefault: setWorkspacePermissionDefault({
      set,
      get,
      reads: permissionReads,
    }),
    writeWorkspaceSettings: writeWorkspaceSettings({ set, get, permissionReads, profileReads }),
    wipeLocalDatabase: wipeLocalDatabase(set, get, initialState),
  };
};
