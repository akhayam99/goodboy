import { deleteArtifact } from './deleteArtifact';
import { deleteArtifactPermanently } from './deleteArtifactPermanently';
import { loadSessionArtifacts } from './loadSessionArtifacts';
import { markArtifactOpened } from './markArtifactOpened';
import { regenerateSessionReport, stopSessionReport } from './regenerateSessionReport';
import { restoreArtifact } from './restoreArtifact';
import { restoreArtifactRevision } from './restoreArtifactRevision';
import { importWireframe, replaceWireframeSpec } from './importWireframe';
import { requestWireframeChange, settleWireframeDraft } from './requestWireframeChange';
import { setArtifactStatus } from './setArtifactStatus';
import { updateArtifactSource } from './updateArtifactSource';
import {
  expireArtifactScouts,
  joinArtifactScouts,
  recoverArtifactScouts,
  startReportScouts,
  startWireframeScouts,
  stopArtifactGeneration,
} from './artifactScoutRun';
import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';

export { artifactsInitialState } from './state';

export const createArtifactsSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't start the agent",
    load: async () =>
      (await import('./artifactAgentActions')).createArtifactAgentActions({ set, get }),
  });
  return {
    loadSessionArtifacts: loadSessionArtifacts(set, get),
    updateArtifactSource: updateArtifactSource(set),
    setArtifactStatus: setArtifactStatus(set),
    deleteArtifact: deleteArtifact(set, get),
    deleteArtifactPermanently: deleteArtifactPermanently(set, get),
    restoreArtifact: restoreArtifact(set, get),
    markArtifactOpened: markArtifactOpened(set),
    restoreArtifactRevision: restoreArtifactRevision(set),
    importWireframe: importWireframe(set, get),
    replaceWireframeSpec: replaceWireframeSpec(set),
    requestWireframeChange: requestWireframeChange(set, get),
    settleWireframeDraft: settleWireframeDraft(set),
    regenerateSessionReport: regenerateSessionReport({ set, get }),
    stopSessionReport: stopSessionReport({ set, get }),
    spawnReportAgent: later((actions) => actions.spawnReportAgent),
    spawnWireframeAgent: later((actions) => actions.spawnWireframeAgent),
    startWireframeScouts: startWireframeScouts(set, get),
    startReportScouts: startReportScouts(set, get),
    joinArtifactScouts: joinArtifactScouts(set, get),
    expireArtifactScouts: expireArtifactScouts(set, get),
    recoverArtifactScouts: recoverArtifactScouts(set, get),
    stopArtifactGeneration: stopArtifactGeneration(set, get),
  };
};
