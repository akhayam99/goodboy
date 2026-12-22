import {
  brandId,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type ProviderId,
} from '@goodboy/types';
import type { ProviderDisplayInfo } from '../../../../../features/providers/providers';
import type { WorldBuilder } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';
import { workDayAt } from './workDayAt';

const SEEDED: ReadonlySet<string> = new Set([
  'provider.disconnect',
  'provider.reauth',
  'integration.check',
  'integration.openTasks',
]);

type Params = {
  readonly id: ProviderId;
  readonly label: string;
};

const providerOf = ({ id, label }: Params): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: { models: [] },
  connection: 'connected',
  version: '1.0.0',
  identity: null,
  label,
  error: null,
  docsUrl: '',
});

export const workConnections: WorldBuilder = ({ fx, commandId }) => {
  if (!SEEDED.has(commandId)) {
    return null;
  }
  const at = workDayAt({ day: 15 });
  return workCaseWorld({
    state: {
      providers: [
        providerOf({ id: 'anthropic', label: 'Claude' }),
        providerOf({ id: 'codex', label: 'Codex' }),
      ],
      githubStatus: { mode: 'gh-cli', available: true, user: 'robin-hale' },
      workspaceIntegrations: {
        [fx.workspace.id]: [
          {
            id: brandId<IntegrationBindingId>({ value: 'binding-linear' }),
            workspaceId: fx.workspace.id,
            provider: 'linear',
            projectId: null,
            credentialId: brandId<IntegrationCredentialId>({ value: 'credential-linear' }),
            config: {
              workspaceUrlKey: 'northwind',
              viewerUserId: 'user-robin',
              viewerName: 'Robin Hale',
            },
            createdAt: at,
            updatedAt: at,
          },
        ],
      },
    },
  });
};
