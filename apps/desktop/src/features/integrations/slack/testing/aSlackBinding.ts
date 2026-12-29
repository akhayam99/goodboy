import {
  brandId,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type IsoDateTime,
  type SlackIntegrationBinding,
  type SlackIntegrationConfig,
  type WorkspaceId,
} from '@goodboy/types';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly config?: Partial<SlackIntegrationConfig>;
};

const AT = brandId<IsoDateTime>({ value: '2026-11-25T10:00:00.000Z' });

export const aSlackBinding = ({ workspaceId, config = {} }: Params): SlackIntegrationBinding => ({
  id: brandId<IntegrationBindingId>({ value: 'binding-slack' }),
  workspaceId,
  projectId: null,
  credentialId: brandId<IntegrationCredentialId>({ value: 'credential-slack' }),
  provider: 'slack',
  createdAt: AT,
  updatedAt: AT,
  config: {
    teamId: 'T-harborline',
    teamName: 'Harborline',
    userId: 'U-ME',
    followedChannels: [],
    hasSelectedChannels: true,
    includePrivate: false,
    agentPolicy: { readFollowed: 'allow', readOthers: 'off', reply: 'ask', react: 'ask' },
    signature: { agents: true, own: false, text: 'Written with Goodboy' },
    ...config,
  },
});
