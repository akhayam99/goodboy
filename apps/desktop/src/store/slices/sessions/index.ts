import { relinkSessionTaskOperation } from './relinkSessionTaskOperation';
import { archiveTask } from './archiveTask';
import { bulkArchiveTask } from './bulkArchiveTask';
import { bulkDeleteTask } from './bulkDeleteTask';
import { bulkUnarchiveTask } from './bulkUnarchiveTask';
import { createSession } from './createSession';
import { deleteTask } from './deleteTask';
import { evictSession } from './evictSession';
import { assignSessionExternalTask } from './assignSessionExternalTask';
import { findImportedSession } from './sessionImport/findImportedSession';
import { importSession } from './sessionImport/importSession';
import { linkSessionExternalTask } from './linkSessionExternalTask';
import { moveSessionExternalTask } from './moveSessionExternalTask';
import { openSessionAgents } from './openSessionAgents';
import { renameTask } from './renameTask';
import { settleAttention } from './settleAttention';
import { setAgentConfig } from './setAgentConfig';
import { setAgentVerbosity } from './setAgentVerbosity';
import { setCurrentSession } from './setCurrentSession';
import { setSessionAutoRun } from './setSessionAutoRun';
import { setSessionConfig } from './setSessionConfig';
import { setSessionPermissionMode } from './setSessionPermissionMode';
import { unarchiveTask } from './unarchiveTask';
import { reloadSessionWorkflows } from './reloadSessionWorkflows';
import { takeOffSessionExternalTask } from './takeOffSessionExternalTask';
import { unlinkSessionExternalTask } from './unlinkSessionExternalTask';
import type { SliceDeps } from '../../slice-types';

export const createSessionsSlice = ({ set, get }: SliceDeps) => {
  return {
    relinkSessionTaskOperation: relinkSessionTaskOperation({ set, get }),
    evictSession: evictSession({ set, get }),
    renameTask: renameTask(set, get),
    setSessionAutoRun: setSessionAutoRun(set),
    setSessionConfig: setSessionConfig(set, get),
    setAgentConfig: setAgentConfig(set, get),
    setSessionPermissionMode: setSessionPermissionMode(set),
    setAgentVerbosity: setAgentVerbosity(set),
    deleteTask: deleteTask(set, get),
    bulkDeleteTask: bulkDeleteTask(set, get),
    archiveTask: archiveTask(set, get),
    settleAttention: settleAttention({ set, get }),
    bulkArchiveTask: bulkArchiveTask(set, get),
    unarchiveTask: unarchiveTask(set, get),
    reloadSessionWorkflows: reloadSessionWorkflows({ set }),
    bulkUnarchiveTask: bulkUnarchiveTask(set, get),
    createSession: createSession(set, get),
    importSession: importSession({ set, get }),
    findImportedSession,
    linkSessionExternalTask: linkSessionExternalTask({ set, get }),
    unlinkSessionExternalTask: unlinkSessionExternalTask({ set, get }),
    assignSessionExternalTask: assignSessionExternalTask({ set, get }),
    moveSessionExternalTask: moveSessionExternalTask({ set, get }),
    takeOffSessionExternalTask: takeOffSessionExternalTask({ set, get }),
    setCurrentSession: setCurrentSession(set, get),
    openSessionAgents: openSessionAgents({ set, get }),
  };
};
