import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';

export type ProviderStatusSlot = 'providerStatus' | 'cursorStatus' | 'codexStatus' | 'geminiStatus';

export type WarmTransport = 'streamJson' | 'acp' | 'codexAppServer';

export type ProviderFlags = {
  readonly binary: string;
  readonly statusSlot: ProviderStatusSlot | null;
  readonly shouldReplayHistoryAsText: boolean;
  readonly hasAccountTest: boolean;
  readonly hasAccountModelList: boolean;
  readonly canFollowRules: boolean;
  readonly hasCustomEndpoint: boolean;
  readonly hasAcpAgent: boolean;
  readonly hasMcpSignIn: boolean;
  readonly isMcpPerRepo: boolean;
  readonly hasMcpPluginServers: boolean;
  readonly mcpCliName: string | null;
  readonly hasReadToolCallLines: boolean;
  readonly canDraftWorkBrief: boolean;
  readonly hasBrandLogo: boolean;
  readonly warmTransport: WarmTransport | null;
};

export const PROVIDER_FLAGS: Readonly<Record<ProviderId, ProviderFlags>> = {
  anthropic: {
    binary: 'claude',
    statusSlot: 'providerStatus',
    shouldReplayHistoryAsText: false,
    hasAccountTest: true,
    hasAccountModelList: false,
    canFollowRules: true,
    hasCustomEndpoint: false,
    hasAcpAgent: false,
    hasMcpSignIn: false,
    isMcpPerRepo: false,
    hasMcpPluginServers: false,
    mcpCliName: null,
    hasReadToolCallLines: false,
    canDraftWorkBrief: true,
    hasBrandLogo: true,
    warmTransport: 'streamJson',
  },
  cursor: {
    binary: 'cursor-agent',
    statusSlot: 'cursorStatus',
    shouldReplayHistoryAsText: true,
    hasAccountTest: true,
    hasAccountModelList: true,
    canFollowRules: false,
    hasCustomEndpoint: false,
    hasAcpAgent: false,
    hasMcpSignIn: true,
    isMcpPerRepo: true,
    hasMcpPluginServers: true,
    mcpCliName: 'Cursor',
    hasReadToolCallLines: true,
    canDraftWorkBrief: false,
    hasBrandLogo: true,
    warmTransport: 'acp',
  },
  codex: {
    binary: 'codex',
    statusSlot: 'codexStatus',
    shouldReplayHistoryAsText: true,
    hasAccountTest: true,
    hasAccountModelList: false,
    canFollowRules: false,
    hasCustomEndpoint: false,
    hasAcpAgent: false,
    hasMcpSignIn: true,
    isMcpPerRepo: false,
    hasMcpPluginServers: false,
    mcpCliName: 'Codex',
    hasReadToolCallLines: false,
    canDraftWorkBrief: true,
    hasBrandLogo: true,
    warmTransport: null,
  },
  gemini: {
    binary: 'agy',
    statusSlot: 'geminiStatus',
    shouldReplayHistoryAsText: true,
    hasAccountTest: true,
    hasAccountModelList: true,
    canFollowRules: false,
    hasCustomEndpoint: false,
    hasAcpAgent: false,
    hasMcpSignIn: false,
    isMcpPerRepo: false,
    hasMcpPluginServers: false,
    mcpCliName: null,
    hasReadToolCallLines: false,
    canDraftWorkBrief: false,
    hasBrandLogo: true,
    warmTransport: null,
  },
  copilot: {
    binary: 'copilot',
    statusSlot: null,
    shouldReplayHistoryAsText: false,
    hasAccountTest: true,
    hasAccountModelList: false,
    canFollowRules: false,
    hasCustomEndpoint: false,
    hasAcpAgent: false,
    hasMcpSignIn: false,
    isMcpPerRepo: false,
    hasMcpPluginServers: false,
    mcpCliName: null,
    hasReadToolCallLines: false,
    canDraftWorkBrief: false,
    hasBrandLogo: true,
    warmTransport: 'acp',
  },
  opencode: {
    binary: 'opencode',
    statusSlot: null,
    shouldReplayHistoryAsText: false,
    hasAccountTest: true,
    hasAccountModelList: true,
    canFollowRules: false,
    hasCustomEndpoint: false,
    hasAcpAgent: false,
    hasMcpSignIn: false,
    isMcpPerRepo: false,
    hasMcpPluginServers: false,
    mcpCliName: null,
    hasReadToolCallLines: false,
    canDraftWorkBrief: false,
    hasBrandLogo: true,
    warmTransport: 'acp',
  },
  openrouter: {
    binary: 'opencode',
    statusSlot: null,
    shouldReplayHistoryAsText: false,
    hasAccountTest: false,
    hasAccountModelList: false,
    canFollowRules: false,
    hasCustomEndpoint: false,
    hasAcpAgent: false,
    hasMcpSignIn: false,
    isMcpPerRepo: false,
    hasMcpPluginServers: false,
    mcpCliName: null,
    hasReadToolCallLines: false,
    canDraftWorkBrief: false,
    hasBrandLogo: true,
    warmTransport: 'acp',
  },
  moonshot: {
    binary: 'opencode',
    statusSlot: null,
    shouldReplayHistoryAsText: false,
    hasAccountTest: false,
    hasAccountModelList: false,
    canFollowRules: false,
    hasCustomEndpoint: false,
    hasAcpAgent: false,
    hasMcpSignIn: false,
    isMcpPerRepo: false,
    hasMcpPluginServers: false,
    mcpCliName: null,
    hasReadToolCallLines: false,
    canDraftWorkBrief: false,
    hasBrandLogo: true,
    warmTransport: 'acp',
  },
  custom: {
    binary: 'opencode',
    statusSlot: null,
    shouldReplayHistoryAsText: false,
    hasAccountTest: false,
    hasAccountModelList: false,
    canFollowRules: false,
    hasCustomEndpoint: true,
    hasAcpAgent: false,
    hasMcpSignIn: false,
    isMcpPerRepo: false,
    hasMcpPluginServers: false,
    mcpCliName: null,
    hasReadToolCallLines: false,
    canDraftWorkBrief: false,
    hasBrandLogo: false,
    warmTransport: null,
  },
  acp: {
    binary: 'goodboy-acp',
    statusSlot: null,
    shouldReplayHistoryAsText: true,
    hasAccountTest: false,
    hasAccountModelList: false,
    canFollowRules: false,
    hasCustomEndpoint: false,
    hasAcpAgent: true,
    hasMcpSignIn: false,
    isMcpPerRepo: false,
    hasMcpPluginServers: false,
    mcpCliName: null,
    hasReadToolCallLines: false,
    canDraftWorkBrief: false,
    hasBrandLogo: false,
    warmTransport: null,
  },
};

type Params = {
  readonly id: ProviderId;
};

export const providerFlags = ({ id }: Params): ProviderFlags => PROVIDER_FLAGS[id];

export const providersOnSameBinary = ({ id }: Params): ReadonlyArray<ProviderId> => {
  const { binary } = PROVIDER_FLAGS[id];
  return PROVIDER_IDS.filter((candidate) => PROVIDER_FLAGS[candidate].binary === binary);
};
