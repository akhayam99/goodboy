import { getCapabilities } from '@goodboy/core/providers';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { EMPTY_OVERRIDES } from '@goodboy/types/testing';
import type { ProviderDisplayInfo } from '../../../../features/providers/providers';
import type { AppStore } from '../../../../store/store';

type Params = {
  readonly order: ReadonlyArray<ProviderId>;
  readonly workspaceId: WorkspaceId;
};

type ProviderParams = {
  readonly id: ProviderId;
};

const connectedOf = ({ id }: ProviderParams): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: getCapabilities({ id }),
  connection: 'connected',
  version: null,
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

export const orderStateOf = ({ order, workspaceId }: Params): Partial<AppStore> => ({
  providers: order.map((id) => connectedOf({ id })),
  providerLimits: {},
  workspaceOverrides: {
    [workspaceId]: {
      ...EMPTY_OVERRIDES,
      providerPool: order.map((id) => ({ id, state: 'on' as const })),
    },
  },
});
