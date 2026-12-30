import { onDemandActions } from '../../onDemandActions';
import { checkIntegrationKey } from './checkIntegrationKey';
import { checkTools } from './checkTools';
import { forgetIntegrationCredential } from './forgetIntegrationCredential';
import { loadIntegrationCredentials } from './loadIntegrationCredentials';
import { loadIntegrations } from './loadIntegrations';
import { noteToolUseCounts } from './noteToolUseCounts';
import { refreshViewerIdentity } from './refreshViewerIdentity';
import { createToolNeedsSlice } from '../tool-needs';
import { updateSlackConfig } from './updateSlackConfig';
import type { SliceDeps } from '../../slice-types';

export const createIntegrationsSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't change the account",
    load: async () => (await import('./integrationActions')).createIntegrationActions({ set, get }),
  });
  return {
    ...createToolNeedsSlice({ set, get }),
    loadIntegrations: loadIntegrations(set, get),
    refreshViewerIdentity: refreshViewerIdentity({ set, get }),
    checkTools: checkTools({ set, get }),
    loadIntegrationCredentials: loadIntegrationCredentials(set),
    forgetIntegrationCredential: forgetIntegrationCredential(set, get),
    disconnectIntegration: later((actions) => actions.disconnectIntegration),
    updateSlackConfig: updateSlackConfig({ set, get }),
    checkIntegrationKey: checkIntegrationKey({ set, get }),
    saveToolConnection: later((actions) => actions.saveToolConnection),
    noteToolUseCounts: noteToolUseCounts({ set, get }),
  };
};
