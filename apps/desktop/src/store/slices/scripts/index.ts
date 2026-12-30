import { cancelScript } from './cancelScript';
import { deleteScript } from './deleteScript';
import { loadDiscoveredScripts } from './loadDiscoveredScripts';
import { loadProjectRootScripts } from './loadProjectRootScripts';
import { loadScriptPins } from './loadScriptPins';
import { loadScripts } from './loadScripts';
import { markScriptRunSeen } from './markScriptRunSeen';
import { recordTerminalScriptRun } from './recordTerminalScriptRun';
import { reattachScriptRuns } from './reattachScriptRuns';
import { refreshDiscoveredScripts } from './refreshDiscoveredScripts';
import { reinstallWorktreeDeps } from './reinstallWorktreeDeps';
import { restoreScript } from './restoreScript';
import { runDiscoveredScript } from './runDiscoveredScript';
import { runScript } from './runScript';
import { saveScript } from './saveScript';
import { toggleAutoCheck } from './toggleAutoCheck';
import { toggleScriptPin } from './toggleScriptPin';
import type { SliceDeps } from '../../slice-types';

export const createScriptsSlice = ({ set, get }: SliceDeps) => {
  return {
    loadScripts: loadScripts(set, get),
    saveScript: saveScript(get),
    deleteScript: deleteScript(set),
    restoreScript: restoreScript({ get }),
    loadDiscoveredScripts: loadDiscoveredScripts(set, get),
    refreshDiscoveredScripts: refreshDiscoveredScripts(set, get),
    runScript: runScript(set, get),
    runDiscoveredScript: runDiscoveredScript(set, get),
    recordTerminalScriptRun: recordTerminalScriptRun({ set }),
    reinstallWorktreeDeps: reinstallWorktreeDeps({ get }),
    reattachScriptRuns: reattachScriptRuns(set, get),
    cancelScript: cancelScript(set, get),
    markScriptRunSeen: markScriptRunSeen({ set }),
    loadScriptPins: loadScriptPins(set),
    toggleScriptPin: toggleScriptPin(get),
    toggleAutoCheck: toggleAutoCheck(get),
    loadProjectRootScripts: loadProjectRootScripts(set, get),
  };
};

export { scriptsInitialState } from './state';
