import type { ProviderId, ProviderRunId } from '@goodboy/types';

export type AuthRequiredItem = {
  kind: 'auth_required';
  key: string;
  runId: ProviderRunId;
  providerId: ProviderId;
  identity: string | null;
  detail: string | null;
};
