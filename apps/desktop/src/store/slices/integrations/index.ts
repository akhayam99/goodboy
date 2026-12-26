import { checkIntegrationKey } from './checkIntegrationKey';
import { checkTools } from './checkTools';
import { connectBitbucket } from './connectBitbucket';
import { connectJira } from './connectJira';
import { connectLinear } from './connectLinear';
import { connectSentry } from './connectSentry';
import { connectSlack } from './connectSlack';
import { disconnectIntegration } from './disconnectIntegration';
import { forgetIntegrationCredential } from './forgetIntegrationCredential';
import { loadIntegrationCredentials } from './loadIntegrationCredentials';
import { loadIntegrations } from './loadIntegrations';
import { noteToolUseCounts } from './noteToolUseCounts';
import { refreshViewerIdentity } from './refreshViewerIdentity';
import { replaceIntegrationKey } from './replaceIntegrationKey';
import { saveToolConnection } from './saveToolConnection';
import { updateSlackConfig } from './updateSlackConfig';
import type { SliceDeps } from '../../slice-types';

export const createIntegrationsSlice = ({ set, get }: SliceDeps) => {
  return {
    loadIntegrations: loadIntegrations(set, get),
    refreshViewerIdentity: refreshViewerIdentity({ set, get }),
    checkTools: checkTools({ set, get }),
    loadIntegrationCredentials: loadIntegrationCredentials(set),
    forgetIntegrationCredential: forgetIntegrationCredential(set, get),
    disconnectIntegration: disconnectIntegration(set),
    connectLinear: connectLinear(set),
    connectSentry: connectSentry(set),
    connectJira: connectJira(set, get),
    connectBitbucket: connectBitbucket(set, get),
    connectSlack: connectSlack(set),
    updateSlackConfig: updateSlackConfig({ set, get }),
    checkIntegrationKey: checkIntegrationKey({ set, get }),
    replaceIntegrationKey: replaceIntegrationKey({ set, get }),
    saveToolConnection: saveToolConnection({ set, get }),
    noteToolUseCounts: noteToolUseCounts({ set, get }),
  };
};
