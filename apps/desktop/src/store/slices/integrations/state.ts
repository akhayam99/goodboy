import type {
  WorkspaceId,
  IntegrationBinding,
  IntegrationCredential,
  IntegrationCredentialId,
  IntegrationCredentialUsage,
} from '@goodboy/types';
import { toolNeedsInitialState, type ToolNeedsState } from '../tool-needs/state';
import type { ToolUseCounts } from './toolUses';

export type IntegrationKeyStatus = 'works' | 'missing' | 'refused' | 'unanswered';

export type IntegrationKeyCheck = {
  readonly status: IntegrationKeyStatus;
  readonly checkedAt: number;
  readonly failedAt?: number;
};

export type IntegrationsState = ToolNeedsState & {
  readonly workspaceIntegrations: Readonly<Record<WorkspaceId, ReadonlyArray<IntegrationBinding>>>;
  readonly integrationCredentials: ReadonlyArray<IntegrationCredential>;
  readonly integrationCredentialUsage: IntegrationCredentialUsage;
  readonly integrationKeyChecks: Readonly<Record<IntegrationCredentialId, IntegrationKeyCheck>>;
  readonly toolUseCounts: Readonly<Record<WorkspaceId, ToolUseCounts>>;
  readonly toolCheckErrors: Readonly<Record<WorkspaceId, string>>;
};

export const integrationsInitialState: IntegrationsState = {
  ...toolNeedsInitialState,
  workspaceIntegrations: {},
  integrationCredentials: [],
  integrationCredentialUsage: {},
  integrationKeyChecks: {},
  toolUseCounts: {},
  toolCheckErrors: {},
};
