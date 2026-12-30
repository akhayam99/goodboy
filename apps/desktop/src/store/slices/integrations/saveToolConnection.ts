import {
  brandId,
  type IntegrationBindingConfig,
  type IntegrationCredentialId,
  type WorkspaceId,
  type WorkspaceIntegrationProvider,
} from '@goodboy/types';
import { integrationBindingReplaceSecret } from '../../../features/integrations/credentials';
import type { SliceDeps } from '../../slice-types';
import { withNewSlackKey } from '../team/withNewSlackKey';
import { withoutTeamDrafts } from '../team/withoutTeamDrafts';
import { commitIntegrationConnection } from './commitIntegrationConnection';
import { INTEGRATION_KEY_READS } from './integrationKeyReads';
import { markIntegrationKey } from './markIntegrationKey';
import { slackPersonOf } from './slackPersonOf';
import { storeToolSecret } from './storeToolSecret';
import { toolBindingOf } from './toolBindingOf';

export type ToolKey =
  | {
      readonly kind: 'new';
      readonly secret: string;
      readonly label: string;
      readonly account: string;
      readonly replacesId: IntegrationCredentialId | null;
    }
  | {
      readonly kind: 'renew';
      readonly secret: string;
      readonly credentialId: IntegrationCredentialId;
    }
  | {
      readonly kind: 'saved';
      readonly credentialId: IntegrationCredentialId;
      readonly replacesId: IntegrationCredentialId | null;
    };

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly provider: WorkspaceIntegrationProvider;
  readonly config: IntegrationBindingConfig;
  readonly key: ToolKey;
};

export const saveToolConnection = ({ set, get }: SliceDeps) => {
  const save = async ({ workspaceId, provider, config, key }: Params): Promise<void> => {
    const base = { set, workspaceId, provider };
    if (key.kind === 'renew') {
      const { credentialId } = key;
      const known = toolBindingOf({ state: get(), workspaceId, provider });
      const before = known?.credentialId === credentialId ? known.config : {};
      INTEGRATION_KEY_READS.cancel({ key: credentialId });
      await commitIntegrationConnection({
        ...base,
        credentialId,
        expectedId: credentialId,
        config: { ...before, ...config },
        newCredential: null,
        storeSecret: () =>
          integrationBindingReplaceSecret({
            workspaceId,
            provider,
            credentialId,
            secret: key.secret,
          }),
      });
      INTEGRATION_KEY_READS.cancel({ key: credentialId });
      markIntegrationKey({ set, credentialId, status: 'works' });
      return;
    }
    if (key.kind === 'saved') {
      const { credentialId } = key;
      INTEGRATION_KEY_READS.cancel({ key: credentialId });
      await commitIntegrationConnection({
        ...base,
        credentialId,
        expectedId: key.replacesId,
        config,
        newCredential: null,
        storeSecret: async () => undefined,
      });
      markIntegrationKey({ set, credentialId, status: 'works' });
      return;
    }
    const credentialId = brandId<IntegrationCredentialId>({ value: crypto.randomUUID() });
    await commitIntegrationConnection({
      ...base,
      credentialId,
      expectedId: key.replacesId,
      config,
      newCredential: { label: key.label, account: key.account },
      storeSecret: () => storeToolSecret({ provider, credentialId, secret: key.secret }),
    });
    markIntegrationKey({ set, credentialId, status: 'works' });
  };
  return async (params: Params): Promise<void> => {
    const { workspaceId, provider: tool } = params;
    const before = slackPersonOf({ state: get(), workspaceId });
    await save(params);
    if (tool === 'slack') {
      if (slackPersonOf({ state: get(), workspaceId }) !== before) {
        set((state) => withoutTeamDrafts({ state, workspaceId }));
        void get().forgetTeamWays();
      }
      set((state) => withNewSlackKey({ state, workspaceId }));
      get().lookAtTeamAgain({ workspaceId });
    }
    void get().meetToolNeeds({ workspaceId, tool });
  };
};
