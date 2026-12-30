import { getCapabilities } from '@goodboy/core/providers';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { EMPTY_OVERRIDES } from '@goodboy/types/testing';
import type { ProviderDisplayInfo } from '../../../../features/providers/providers';
import { SETTING_HIDDEN_MODELS } from '../../../../features/settings/settings';
import type { AppStore } from '../../../../store/store';
import type { SavedOrder } from '../savedOrder';

const ACCOUNT = 'eval-account';

type Params = {
  readonly order: SavedOrder;
  readonly workspaceId: WorkspaceId;
  readonly settings?: AppStore['settings'];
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
  identity: ACCOUNT,
  label: id,
  error: null,
  docsUrl: '',
});

export const orderStateOf = ({ order, workspaceId, settings = {} }: Params): Partial<AppStore> => ({
  providers: order.policy.map(({ id }) => connectedOf({ id })),
  settings: { ...settings, [SETTING_HIDDEN_MODELS]: JSON.stringify(order.hiddenModels) },
  unavailableModels: order.refused.map((entry) => ({
    ...entry,
    accountId: ACCOUNT,
    plan: null,
    source: 'refused',
    checkedAt: 1,
  })),
  providerLimits: {},
  workspaceOverrides: {
    [workspaceId]: {
      ...EMPTY_OVERRIDES,
      providerPool: order.policy,
    },
  },
});
