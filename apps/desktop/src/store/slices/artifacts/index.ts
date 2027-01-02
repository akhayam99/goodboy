import type { SessionId } from '@goodboy/types';
import { deleteArtifact } from './deleteArtifact';
import { deleteArtifactPermanently } from './deleteArtifactPermanently';
import { isStalledArtifactRun } from './isStalledArtifactRun';
import { loadDocumentsOfSessions } from './loadDocumentsOfSessions';
import { loadSessionArtifacts } from './loadSessionArtifacts';
import { markArtifactOpened } from './markArtifactOpened';
import { regenerateSessionReport, stopSessionReport } from './regenerateSessionReport';
import { restoreArtifact } from './restoreArtifact';
import { restoreArtifactRevision } from './restoreArtifactRevision';
import { importWireframe, replaceWireframeSpec } from './importWireframe';
import { settleWireframeDraft } from './settleWireframeDraft';
import { setArtifactStatus } from './setArtifactStatus';
import { updateArtifactSource } from './updateArtifactSource';
import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';

export { artifactsInitialState } from './state';

type RecoverParams = {
  readonly sessionId: SessionId;
};

export const createArtifactsSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't start the agent",
    load: async () =>
      (await import('./artifactAgentActions')).createArtifactAgentActions({ set, get }),
  });
  const changes = onDemandActions({
    get,
    title: "Couldn't change the wireframe",
    load: async () =>
      (await import('./wireframeChangeActions')).createWireframeChangeActions({ set, get }),
  });
  const scouts = onDemandActions({
    get,
    title: "Couldn't run the scouts of this artifact",
    load: async () =>
      (await import('./artifactScoutActions')).createArtifactScoutActions({ set, get }),
  });
  const recoverScouts = scouts((actions) => actions.recoverArtifactScouts);
  return {
    loadSessionArtifacts: loadSessionArtifacts(set, get),
    loadDocumentsOfSessions: loadDocumentsOfSessions({ set, get }),
    updateArtifactSource: updateArtifactSource(set),
    setArtifactStatus: setArtifactStatus(set),
    deleteArtifact: deleteArtifact(set, get),
    deleteArtifactPermanently: deleteArtifactPermanently(set, get),
    restoreArtifact: restoreArtifact(set, get),
    markArtifactOpened: markArtifactOpened(set),
    restoreArtifactRevision: restoreArtifactRevision(set),
    importWireframe: importWireframe(set, get),
    replaceWireframeSpec: replaceWireframeSpec(set),
    requestWireframeChange: changes((actions) => actions.requestWireframeChange),
    settleWireframeDraft: settleWireframeDraft({ set }),
    regenerateSessionReport: regenerateSessionReport({ set, get }),
    stopSessionReport: stopSessionReport({ set, get }),
    spawnReportAgent: later((actions) => actions.spawnReportAgent),
    spawnWireframeAgent: later((actions) => actions.spawnWireframeAgent),
    startWireframeScouts: scouts((actions) => actions.startWireframeScouts),
    startReportScouts: scouts((actions) => actions.startReportScouts),
    joinArtifactScouts: scouts((actions) => actions.joinArtifactScouts),
    expireArtifactScouts: scouts((actions) => actions.expireArtifactScouts),
    recoverArtifactScouts: async ({ sessionId }: RecoverParams): Promise<void> => {
      const agents = get().sessionPhaseRuns?.[sessionId] ?? [];
      if (agents.some((agent) => isStalledArtifactRun({ agent }))) {
        await recoverScouts({ sessionId });
      }
    },
    stopArtifactGeneration: scouts((actions) => actions.stopArtifactGeneration),
  };
};
